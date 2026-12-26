/* The pictures of the Home: data-cover="id" draws the cities of a moment on a map with the sea around and the names of the
   places; data-cover-brazil draws Brazil with its colours. The same light map is the ground of the Leaflet map. */
const Cover = (() => {
  let shapes = null, request = null;
  const tints = {};
  function unpack(ring) {
    const points = []; let x = 0, y = 0, west = Infinity, east = -Infinity, south = Infinity, north = -Infinity;
    for (let i = 0; i < ring.length; i += 2) {
      x += ring[i]; y += ring[i + 1]; points.push(x / 250, y / 250);
      west = Math.min(west, x / 250); east = Math.max(east, x / 250); south = Math.min(south, y / 250); north = Math.max(north, y / 250);
    }
    return { points, west, east, south, north };
  }
  function load() {
    request ??= fetch(withCacheBust('assets/geo/cover.json')).then(response => { if (!response.ok) throw new Error('offline'); return response.json(); })
      .then(data => { shapes = data.map(([place, rings, name]) => ({ place, name: name || (/^[A-Z]{2}$/.test(place) && countryDisplayNamesPt?.of(place)) || '', rings: rings.map(unpack) })); paint(); return shapes; }).catch(() => { request = null; return []; });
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
    const near = [];
    (shapes || []).forEach(shape => {
      const rings = shape.rings.filter(seen), d = rings.map(path).join('');
      if (!d) return;
      near.push({ shape, rings }); coast += d; land += `<path ${colour(shape.place)} d="${d}"/>`;
    });
    // Shallow water, a lighter band that follows the coast; then one piece of ground under all the borders.
    return { x, y, near, svg: `<path class="shore" d="${coast}"/><path class="shore near" d="${coast}"/><path class="base" d="${coast}"/>${land}` };
  }
  /* The names of the places, written on the ground where the whole name fits, away from what is over it.
     The place of the moment always has its name: when it is too small, the name stands as near as possible, even over the sea. */
  const pen = document.createElement('canvas').getContext('2d');
  function placeNamesOnLand({ near, x, y }, width, height, here, points, blocked) {
    const inside = (rings, px, py) => rings.some(ring => { let odd = false; for (let i = 0, j = ring.length - 2; i < ring.length; j = i, i += 2) if (ring[i + 1] > py !== ring[j + 1] > py && px < (ring[j] - ring[i]) * (py - ring[i + 1]) / (ring[j + 1] - ring[i + 1]) + ring[i]) odd = !odd; return odd; });
    const list = near.filter(({ shape }) => shape.name && shape.name !== 'Brasil').map(({ shape, rings }) => ({ shape, mine: here.has(shape.place), rings: rings.map(ring => { const line = new Float32Array(ring.points.length); for (let i = 0; i < line.length; i += 2) { line[i] = x(ring.points[i]); line[i + 1] = y(ring.points[i + 1]); } return line; }) }));
    return list.sort((a, b) => b.mine - a.mine).map(({ shape, mine, rings }) => {
      const words = shape.name.split(' '), half = Math.ceil(words.length / 2);
      const ways = [[shape.name], ...(words.length > 1 ? [[words.slice(0, half).join(' '), words.slice(half).join(' ')]] : [])].flatMap(lines => (mine ? [14, 12.5] : [11]).map(size => ({ lines, size })));
      const corners = (w, h) => [[0, 0], [-w, -h], [w, -h], [-w, h], [w, h], [0, -h], [0, h]], [pin] = points, sea = () => [];
      for (const fits of mine ? [corners, sea, () => [[0, 0]], () => []] : [corners]) for (const { lines, size } of ways) {
        pen.font = `${mine ? 600 : 400} ${size}px 'DM Sans', sans-serif`;
        const w = Math.max(...lines.map(line => pen.measureText(line).width)) / 2 + 4, h = lines.length * size * .6 + 2, spots = [];
        for (let cy = h + 6; cy <= height - h - 6; cy += 8) for (let cx = w + 8; cx <= width - w - 8; cx += 10) {
          if (blocked.some(([a, b, c, d]) => cx - w < c && cx + w > a && cy - h < d && cy + h > b)) continue;
          if (fits === sea && (Math.hypot(cx - pin.x, cy - pin.y) > 100 || corners(w, h).some(([a, b]) => list.some(other => other.shape !== shape && inside(other.rings, cx + a, cy + b))))) continue;
          if (fits(w, h).every(([a, b]) => inside(rings, cx + a, cy + b))) spots.push([cx, cy]);
        }
        if (!spots.length) continue;
        const middle = fits === corners ? [0, 1].map(axis => spots.reduce((sum, spot) => sum + spot[axis], 0) / spots.length) : [pin.x, pin.y], far = ([a, b]) => Math.hypot(a - middle[0], b - middle[1]);
        const [cx, cy] = spots.reduce((best, spot) => far(spot) < far(best) ? spot : best);
        blocked.push([cx - w - 6, cy - h - 4, cx + w + 6, cy + h + 4]);
        return `<text class="${mine ? 'mine' : ''}" font-size="${size}">${lines.map((line, index) => `<tspan x="${cx}" y="${(cy + (index - (lines.length - 1) / 2) * size * 1.15 + size * .35).toFixed(1)}">${escapeHtml(line)}</tspan>`).join('')}</text>`;
      }
      return '';
    }).join('');
  }
  function draw(node, journey) {
    const width = node.clientWidth, height = node.clientHeight, stops = journey.locations.filter(stop => stop.lat !== null && stop.lng !== null);
    if (!width || !height || !stops.length) { node.innerHTML = ''; return; }
    const lats = stops.map(stop => stop.lat), lngs = stops.map(stop => stop.lng), box = { south: Math.min(...lats), north: Math.max(...lats), west: Math.min(...lngs), east: Math.max(...lngs) };
    const here = new Set(stops.map(stop => isBrazilCountry(stop.country) ? `BR-${stop.region}` : getPlaceCountryCode(stop.country)));
    const land = ground(width, height, { x: 26, y: 34, w: width - 52, h: height - 58 }, box, [6, 3.6], place => here.has(place) ? 'class="here"' : '');
    const points = stops.map(stop => ({ x: land.x(stop.lng), y: land.y(stop.lat), r: stop.connection ? 3 : 6 }));
    const route = points.length > 1 ? `<polyline points="${points.map(point => `${point.x.toFixed(1)},${point.y.toFixed(1)}`).join(' ')}"/>` : '';
    // The label with the days and the icon stand on the two corners at the top.
    const names = placeNamesOnLand(land, width, height, here, points, [[0, 0, 116, 40], [width - 50, 0, width, 50], ...points.map(point => [point.x - 11, point.y - 11, point.x + 11, point.y + 11])]);
    node.innerHTML = `<svg viewBox="0 0 ${width} ${height}" width="${width}" height="${height}">${land.svg}${names}${route}${points.map(point => `<circle cx="${point.x.toFixed(1)}" cy="${point.y.toFixed(1)}" r="${point.r}"/>`).join('')}</svg>`;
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
