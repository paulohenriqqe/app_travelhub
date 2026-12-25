/* The light map drawn on the cover of each moment: countries, and Brazil by state. Run after changing assets/geo:
   node tools/build-cover-map.cjs */
const fs = require('node:fs'), path = require('node:path');
const geo = path.resolve(__dirname, '../assets/geo');
const read = file => JSON.parse(fs.readFileSync(path.join(geo, file), 'utf8')).features;
const TOLERANCE = 0.06, SMALLEST = 0.03;
function simplify(points) {
  const keep = new Uint8Array(points.length); keep[0] = keep[points.length - 1] = 1;
  const stack = [[0, points.length - 1]];
  while (stack.length) {
    const [a, b] = stack.pop(), [ax, ay] = points[a], [bx, by] = points[b], dx = bx - ax, dy = by - ay, size = dx * dx + dy * dy;
    let far = 0, at = 0;
    for (let i = a + 1; i < b; i++) {
      const [x, y] = points[i], t = size ? Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / size)) : 0, d = Math.hypot(x - ax - t * dx, y - ay - t * dy);
      if (d > far) { far = d; at = i; }
    }
    if (far > TOLERANCE) { keep[at] = 1; stack.push([a, at], [at, b]); }
  }
  return points.filter((_, i) => keep[i]);
}
const area = ring => Math.abs(ring.reduce((sum, [x, y], i) => { const [u, v] = ring[(i + 1) % ring.length]; return sum + x * v - u * y; }, 0) / 2);
/* Each ring is one list of hundredths of a degree: the first point, then the steps to the next ones. */
function pack(feature) {
  const { type, coordinates } = feature.geometry, polygons = type === 'Polygon' ? [coordinates] : coordinates;
  return polygons.map(polygon => polygon[0]).filter((ring, _, all) => area(ring) > SMALLEST || all.length === 1).map(ring => {
    let x = 0, y = 0;
    return simplify(ring).flatMap(([lng, lat]) => { const u = Math.round(lng * 100), v = Math.round(lat * 100), step = [u - x, v - y]; x = u; y = v; return step; });
  }).filter(ring => ring.length >= 8);
}
const shapes = [...read('world-countries.geojson').filter(item => item.properties.iso2 !== 'BR').map(item => [item.properties.iso2 || '', pack(item)]),
  ...read('brazil-states.geojson').map(item => [`BR-${item.properties.sigla}`, pack(item)])].filter(([, rings]) => rings.length);
fs.writeFileSync(path.join(geo, 'cover.json'), JSON.stringify(shapes));
console.log(`${shapes.length} lugares, ${Math.round(fs.statSync(path.join(geo, 'cover.json')).size / 1024)} KB`);
