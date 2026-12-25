/* The cover of a moment: its own route drawn on a map. Any element with data-cover="id" receives it. */
const Cover = (() => {
  let shapes = null, request = null;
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
      .then(data => { shapes = data.map(([place, rings]) => ({ place, rings: rings.map(unpack) })); paint(); }).catch(() => { request = null; });
  }
  /* The route sits where the text leaves room: on the right of a wide cover, on the top of a tall one. */
  function draw(node, journey) {
    const width = node.clientWidth, height = node.clientHeight, stops = journey.locations.filter(stop => stop.lat !== null && stop.lng !== null);
    if (!width || !height || !stops.length) { node.innerHTML = ''; return; }
    const part = name => node.parentElement.querySelector(name), wide = innerWidth > 768, text = part('.cover-text').offsetHeight, number = part('.cover-count')?.offsetWidth || 0;
    const room = wide ? { x: width * .5, y: 34, w: width * .5 - number - 60, h: height - 68 } : { x: 30, y: 20, w: width - 60, h: Math.max(80, height - text - 40) };
    const lats = stops.map(stop => stop.lat), lngs = stops.map(stop => stop.lng), middle = (Math.min(...lats) + Math.max(...lats)) / 2, center = (Math.min(...lngs) + Math.max(...lngs)) / 2, squeeze = Math.cos(middle * Math.PI / 180);
    const scale = Math.min(room.w / Math.max((Math.max(...lngs) - Math.min(...lngs)) * squeeze, 7), room.h / Math.max(Math.max(...lats) - Math.min(...lats), 4.5));
    const x = lng => room.x + room.w / 2 + (lng - center) * squeeze * scale, y = lat => room.y + room.h / 2 - (lat - middle) * scale;
    const seen = ring => x(ring.east) > 0 && x(ring.west) < width && y(ring.south) > 0 && y(ring.north) < height;
    const here = new Set(stops.map(stop => isBrazilCountry(stop.country) ? `BR-${stop.region}` : getPlaceCountryCode(stop.country)));
    const path = ring => { let d = ''; for (let i = 0; i < ring.points.length; i += 2) d += `${i ? 'L' : 'M'}${x(ring.points[i]).toFixed(1)} ${y(ring.points[i + 1]).toFixed(1)}`; return `${d}Z`; };
    const land = (shapes || []).map(shape => { const d = shape.rings.filter(seen).map(path).join(''); return d ? `<path${here.has(shape.place) ? ' class="here"' : ''} d="${d}"/>` : ''; }).join('');
    const route = stops.length > 1 ? `<polyline points="${stops.map(stop => `${x(stop.lng).toFixed(1)},${y(stop.lat).toFixed(1)}`).join(' ')}"/>` : '';
    node.innerHTML = `<svg viewBox="0 0 ${width} ${height}" width="${width}" height="${height}">${land}${route}${stops.map(stop => `<circle cx="${x(stop.lng).toFixed(1)}" cy="${y(stop.lat).toFixed(1)}" r="${stop.connection ? 4 : 8}"/>`).join('')}</svg>`;
  }
  const sizes = new ResizeObserver(entries => entries.forEach(({ target }) => { const journey = target.isConnected && Journeys.find(target.dataset.cover); if (journey) draw(target, journey); }));
  function paint() {
    const nodes = document.querySelectorAll('[data-cover]');
    if (nodes.length) load();
    sizes.disconnect(); nodes.forEach(node => sizes.observe(node));
  }
  return { paint };
})();
