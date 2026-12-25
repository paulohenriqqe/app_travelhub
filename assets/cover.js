/* The picture of a moment: its own cities on a map with the sea around. Any element with data-cover="id" receives it;
   data-cover-brazil draws Brazil with the colours of the Home. The same light map is the ground of the Leaflet map. */
const Cover = (() => {
  let shapes = null, request = null;
  const tints = {};
  function unpack(ring) {
    const points = []; let x = 0, y = 0, west = Infinity, east = -Infinity, south = Infinity, north = -Infinity;
    for (let i = 0; i < ring.length; i += 2) {
      x += ring[i]; y += ring[i + 1]; points.push(x / 100, y / 100);
      west = Math.min(west, x / 100); east = Math.max(east, x / 100); south = Math.min(south, y / 100); north = Math.max(north, y / 100);
    }
    return { points, west, east, south, north };
  }
  function load() {
    request ??= fetch(withCacheBust('assets/geo/cover.json')).then(response => { if (!response.ok) throw new Error('offline'); return response.json(); })
      .then(data => { shapes = data.map(([place, rings]) => ({ place, rings: rings.map(unpack) })); paint(); return shapes; }).catch(() => { request = null; return []; });
    return request;
  }
  /* Finds a side of each point where its name fits without covering another point or name. The first ones choose first. */
  function placeNames(items, width, height, edge = 6, blocked = []) {
    const taken = [...items.map(({ x, y, r }) => [x - r, y - r, x + r, y + r]), ...blocked];
    return items.map(({ x, y, r, w, h }, own) => {
      if (!w) return null;
      // On the place itself first, when it has no dot.
      const gap = r + 4, spots = [...(r ? [] : [[x - w / 2, y - h / 2]]), [x - w / 2, y - gap - h], [x + gap, y - h / 2], [x - gap - w, y - h / 2], [x - w / 2, y + gap]];
      const spot = spots.find(([left, top]) => left > edge && top > edge && left + w < width - edge && top + h < height - edge
        && !taken.some(([a, b, c, d], index) => index !== own && left < c + 2 && left + w > a - 2 && top < d + 2 && top + h > b - 2));
      if (!spot) return null;
      taken.push([spot[0], spot[1], spot[0] + w, spot[1] + h]);
      return { left: spot[0], top: spot[1] };
    });
  }
  function ground(width, height, room, box, least, colour) {
    const middle = (box.south + box.north) / 2, center = (box.west + box.east) / 2, squeeze = Math.cos(middle * Math.PI / 180);
    const scale = Math.min(room.w / Math.max((box.east - box.west) * squeeze, least[0]), room.h / Math.max(box.north - box.south, least[1]));
    const x = lng => room.x + room.w / 2 + (lng - center) * squeeze * scale, y = lat => room.y + room.h / 2 - (lat - middle) * scale;
    const seen = ring => x(ring.east) > -20 && x(ring.west) < width + 20 && y(ring.south) > -20 && y(ring.north) < height + 20;
    const path = ring => { let d = ''; for (let i = 0; i < ring.points.length; i += 2) d += `${i ? 'L' : 'M'}${x(ring.points[i]).toFixed(1)} ${y(ring.points[i + 1]).toFixed(1)}`; return `${d}Z`; };
    let coast = '', land = '';
    (shapes || []).forEach(shape => {
      const d = shape.rings.filter(seen).map(path).join('');
      if (!d) return;
      coast += d; land += `<path ${colour(shape.place)} d="${d}"/>`;
    });
    // Shallow water: a lighter band that follows the coast.
    return { x, y, svg: `<path class="shore" d="${coast}"/><path class="shore near" d="${coast}"/>${land}` };
  }
  function draw(node, journey) {
    const width = node.clientWidth, height = node.clientHeight, stops = journey.locations.filter(stop => stop.lat !== null && stop.lng !== null);
    if (!width || !height || !stops.length) { node.innerHTML = ''; return; }
    const big = 'coverNames' in node.dataset, below = Number(node.dataset.coverBelow && innerWidth <= 768 ? node.dataset.coverBelow : 0);
    const room = big ? { x: 56, y: 56, w: width - 112, h: height - 112 - below } : { x: 26, y: 34, w: width - 52, h: height - 58 };
    const lats = stops.map(stop => stop.lat), lngs = stops.map(stop => stop.lng), box = { south: Math.min(...lats), north: Math.max(...lats), west: Math.min(...lngs), east: Math.max(...lngs) };
    const here = new Set(stops.map(stop => isBrazilCountry(stop.country) ? `BR-${stop.region}` : getPlaceCountryCode(stop.country)));
    const { x, y, svg } = ground(width, height, room, box, [6, 3.6], place => here.has(place) ? 'class="here"' : '');
    const points = stops.map(stop => ({ stop, x: x(stop.lng), y: y(stop.lat), r: stop.connection ? 5 : big ? 10 : 8 }));
    const route = points.length > 1 ? `<polyline points="${points.map(point => `${point.x.toFixed(1)},${point.y.toFixed(1)}`).join(' ')}"/>` : '';
    node.innerHTML = `<svg viewBox="0 0 ${width} ${height}" width="${width}" height="${height}">${svg}${route}${points.map(point => `<circle cx="${point.x.toFixed(1)}" cy="${point.y.toFixed(1)}" r="${point.r - 2}"/>`).join('')}</svg>${big ? points.map(({ stop }) => `<span class="pin-name">${escapeHtml(stop.city)}</span>`).join('') : ''}`;
    if (!big) return;
    const names = [...node.querySelectorAll('.pin-name')], seen = new Set();
    const items = points.map((point, index) => { const again = seen.has(point.stop.city); seen.add(point.stop.city); return { ...point, w: again ? 0 : names[index].offsetWidth, h: names[index].offsetHeight }; });
    placeNames(items, width, height - below).forEach((spot, index) => spot ? Object.assign(names[index].style, { left: `${spot.left}px`, top: `${spot.top}px` }) : names[index].remove());
  }
  /* Brazil by UF, with its neighbours and the sea. */
  function drawBrazil(node) {
    const width = node.clientWidth, height = node.clientHeight;
    if (!width || !height || !shapes) return;
    const { svg } = ground(width, height, { x: 12, y: 12, w: width - 24, h: height - (width < 360 ? 58 : 24) }, { south: -33.8, north: 5.3, west: -74, east: -34.8 }, [1, 1], place => place.startsWith('BR-') ? `class="uf" style="fill:${tints[place.slice(3)] || MAP_COLORS.land}"` : 'class="around"');
    node.innerHTML = `<svg viewBox="0 0 ${width} ${height}" width="${width}" height="${height}">${svg}</svg>`;
  }
  const fill = target => { if (!target.isConnected) return; if ('coverBrazil' in target.dataset) { drawBrazil(target); return; } const journey = Journeys.find(target.dataset.cover); if (journey) draw(target, journey); };
  // Only what is near the screen is drawn, and again when its size changes.
  const sizes = new ResizeObserver(entries => entries.forEach(({ target }) => fill(target)));
  const near = new IntersectionObserver(entries => entries.forEach(({ target, isIntersecting }) => { if (isIntersecting) { near.unobserve(target); sizes.observe(target); } }), { rootMargin: '400px' });
  function paint() {
    const nodes = document.querySelectorAll('[data-cover], [data-cover-brazil]');
    if (nodes.length) load();
    sizes.disconnect(); near.disconnect(); nodes.forEach(node => near.observe(node));
  }
  return { paint, load, placeNames, tint(colours) { Object.keys(tints).forEach(key => delete tints[key]); Object.assign(tints, colours); } };
})();
