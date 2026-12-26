/* What the big map shares with the pictures of the moments: the sea, the coast, the names on white labels,
   and, on the phone, the drawer with the list over the map. */
const MapLook = (() => {
  const phone = matchMedia('(max-width: 768px)'), content = () => document.querySelector('.content'), side = () => document.querySelector('.map-side');
  const OCEANS = [['Oceano Atlântico', 30, -42], ['Oceano Atlântico', -20, -27], ['Oceano Pacífico', 8, -140], ['Oceano Pacífico', -18, -112], ['Oceano Pacífico', 22, 160], ['Oceano Índico', -22, 80]];
  let labels = [], layer = null, land = null, sides = null;

  /* Leaflet moves every point to a whole pixel, and a coast turns into little steps. Tenths of a pixel keep the curve. */
  window.L?.Polyline.include({
    _projectLatlngs(list, result, bounds) {
      if (!(list[0] instanceof L.LatLng)) { list.forEach(part => this._projectLatlngs(part, result, bounds)); return; }
      const origin = this._map.getPixelOrigin();
      result.push(list.map(latlng => { const point = this._map.project(latlng); point.x = Math.round((point.x - origin.x) * 10) / 10; point.y = Math.round((point.y - origin.y) * 10) / 10; bounds.extend(point); return point; }));
    }
  });

  /* ---- Ground: it stays under every level, so it is built only once ---- */
  function ground(map) {
    map.createPane('groundPane').style.zIndex = 405;
    const renderer = L.svg({ pane: 'groundPane', padding: 1 }), still = { renderer, pane: 'groundPane', interactive: false, smoothFactor: .8 };
    const names = L.layerGroup(OCEANS.flatMap(([name, lat, lng]) => [-360, 0, 360].map(turn => L.marker([lat, lng + turn], { pane: 'groundPane', interactive: false, keyboard: false, icon: L.divIcon({ className: 'ocean', html: name.replace(' ', '<br>'), iconSize: [90, 34] }) })))).addTo(map);
    const visible = () => names.eachLayer(marker => { const node = marker.getElement(); if (node) node.hidden = map.getZoom() < 2.4; });
    map.on('zoomend', visible); visible();
    Cover.load().then(shapes => {
      // The coast is only a soft band: a point at each tenth of a degree is enough.
      const ring = (points, turn, fine) => { const list = []; let x = Infinity, y = Infinity; for (let i = 0; i < points.length; i += 2) if (fine || Math.abs(points[i] - x) + Math.abs(points[i + 1] - y) > .12) { x = points[i]; y = points[i + 1]; list.push([y, x + turn]); } return [list]; };
      const rings = (list, turn, fine) => list.flatMap(shape => shape.rings.filter(({ points }) => fine || points.length > 8).map(({ points }) => ring(points, turn, fine)));
      const shallow = turn => [[16, MAP_COLORS.shore], [7, MAP_COLORS.shoreNear]].map(([weight, color]) => L.polygon(rings(shapes, turn), { ...still, fill: false, weight, color, lineJoin: 'round' }));
      shallow(0).forEach(band => band.addTo(map));
      sides = L.layerGroup([-360, 360].flatMap(shallow));
      // In UFs the neighbours of Brazil are only ground.
      land = L.polygon(rings(shapes.filter(shape => !shape.place.startsWith('BR-')), 0, true), { ...still, fillColor: MAP_COLORS.around, fillOpacity: 1, color: MAP_COLORS.border, weight: 1 });
      level(map);
    });
  }
  function level(map) {
    if (!land) return;
    const brazil = state.mapDetail === 'states';
    if (brazil) { land.addTo(map); sides.remove(); return; }
    land.remove();
    // The coasts of the same world on each side come after the map is on the screen.
    setTimeout(() => { if (state.mapDetail !== 'states') sides.addTo(map); }, 600);
  }

  /* ---- Names over the map. Each one: { key, kind, lat, lng, r, name, count, soon }; r = 0 puts the name on the place itself ---- */
  function names(map, list) {
    layer?.remove();
    layer = L.layerGroup().addTo(map);
    labels = list.map(item => {
      const html = `<span class="pin-name${item.soon || item.going ? ' going' : ''}${item.chosen ? ' chosen' : ''}">${item.soon ? STAR : ''}${escapeHtml(item.name)}${item.count ? `<small>${item.count}</small>` : ''}</span>`;
      const marker = L.marker([item.lat, item.lng], { pane: 'labelPane', keyboard: false, icon: L.divIcon({ className: 'pin-label', html, iconSize: [0, 0] }) }).on('click', () => item.open()).on('mouseover', () => light(item.key)).on('mouseout', () => light()).addTo(layer);
      return { ...item, marker, node: marker.getElement().firstChild };
    });
    arrange(map);
  }
  function arrange(map) {
    if (!labels.length) return;
    const size = map.getSize(), center = map.getCenter().lng;
    labels.forEach(item => { item.at = item.lng + Math.round((center - item.lng) / 360) * 360; item.marker.setLatLng([item.lat, item.at]); });
    const items = labels.map(item => { const point = map.latLngToContainerPoint([item.lat, item.at]); return { x: point.x, y: point.y, r: item.r, w: item.node.offsetWidth, h: item.node.offsetHeight }; });
    // Nothing goes under what floats over the map.
    const frame = map.getContainer().getBoundingClientRect(), over = [...document.querySelectorAll('.map-stage .segmented, #map-legend, #map-scale, .map-stage .leaflet-control-zoom')].filter(node => node.offsetWidth).map(node => { const box = node.getBoundingClientRect(); return [box.left - frame.left, box.top - frame.top, box.right - frame.left, box.bottom - frame.top]; });
    Cover.placeNames(items, size.x, size.y, 6, over).forEach((spot, index) => {
      const { node } = labels[index];
      node.classList.toggle('out', !spot);
      if (spot) node.style.transform = `translate(${Math.round(spot.left - items[index].x)}px, ${Math.round(spot.top - items[index].y)}px)`;
    });
  }
  /* The place under the pointer, in the list, on the map or on its own label, takes colour everywhere at once. The chosen one is navy. */
  function light(key) {
    labels.forEach(item => {
      const on = item.key === key;
      if (on !== Boolean(item.lit)) { item.lit = on; item.paint?.(on); }
      item.node.classList.toggle('on', on);
      item.marker.setZIndexOffset(on || item.chosen ? 1000 : 0);
      item.dot?.getElement()?.classList.toggle('on', on || Boolean(item.chosen));
    });
  }

  /* ---- Drawer of the phone: the list slides over the map with the page's own scroll ---- */
  const PEEK = 74, inset = () => document.querySelector('.map-stage .segmented').offsetTop - 12;
  const half = () => Math.round(content().clientHeight * .44) - PEEK, full = () => content().clientHeight - PEEK - 70;
  /* The part of the map left free by what floats over it. */
  function framing() { return phone.matches ? { top: 82 + inset(), bottom: half() + PEEK + (state.mapDetail === 'cities' ? 52 : 10), left: state.mapDetail === 'countries' ? 84 : 14, right: 14 } : { top: 74, bottom: 24, left: 24, right: 24 }; }
  const slide = (top, soft = true) => content().scrollTo({ top, behavior: soft && !matchMedia('(prefers-reduced-motion: reduce)').matches ? 'smooth' : 'instant' });
  const open = () => { if (phone.matches && state.activeView === 'map') slide(half(), false); };
  /* After choosing: the list on sight and the place inside the free part of the map. */
  function chosen() {
    if (phone.matches) slide(half()); else side().scrollTop = 0;
    const map = state.map, item = labels.find(label => label.chosen);
    if (!map || !item) return;
    const room = framing(), size = map.getSize(), at = map.latLngToContainerPoint([item.lat, item.at]);
    const by = [at.x < room.left + 40 || at.x > size.x - room.right - 40 ? at.x - size.x / 2 : 0, at.y < room.top + 20 || at.y > size.y - room.bottom - 20 ? at.y - (room.top + size.y - room.bottom) / 2 : 0];
    if (by[0] || by[1]) map.panBy(by);
  }
  function watch() {
    const back = document.getElementById('map-back'), grip = document.getElementById('map-grip');
    content().addEventListener('scroll', () => { if (state.activeView === 'map') back.hidden = !phone.matches || content().scrollTop < full() - 40; }, { passive: true });
    back.addEventListener('click', () => slide(half()));
    grip.addEventListener('click', () => { const at = content().scrollTop; slide(at < half() - 20 ? half() : at < full() - 20 ? full() : 0); });
    const point = event => { const row = event.target.closest?.('[data-place]'); light(row?.dataset.place); };
    side().addEventListener('mouseover', point); side().addEventListener('mouseleave', () => light());
    side().addEventListener('focusin', point); side().addEventListener('focusout', () => light());
  }
  return { ground, level, names, arrange, light, framing, open, watch, chosen };
})();
MapLook.watch();
