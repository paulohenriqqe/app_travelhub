/* The light map drawn on the cover of each moment: countries, and Brazil by state. Run after changing assets/geo:
   node tools/build-cover-map.cjs */
const fs = require('node:fs'), path = require('node:path');
const geo = path.resolve(__dirname, '../assets/geo');
const read = file => JSON.parse(fs.readFileSync(path.join(geo, file), 'utf8')).features;
const STEP = 250;
/* Two neighbours share a border: it is simplified once, from corner to corner, so the lines of both stay together. */
function simplify(points, tolerance) {
  const keep = new Uint8Array(points.length); keep[0] = keep[points.length - 1] = 1;
  const stack = [[0, points.length - 1]];
  while (stack.length) {
    const [a, b] = stack.pop(), [ax, ay] = points[a], [bx, by] = points[b], dx = bx - ax, dy = by - ay, size = dx * dx + dy * dy;
    let far = 0, at = 0;
    for (let i = a + 1; i < b; i++) {
      const [x, y] = points[i], t = size ? Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / size)) : 0, d = Math.hypot(x - ax - t * dx, y - ay - t * dy);
      if (d > far) { far = d; at = i; }
    }
    if (far > tolerance) { keep[at] = 1; stack.push([a, at], [at, b]); }
  }
  return points.filter((_, i) => keep[i]);
}
const area = ring => Math.abs(ring.reduce((sum, [x, y], i) => { const [u, v] = ring[(i + 1) % ring.length]; return sum + x * v - u * y; }, 0) / 2);
const outer = ({ geometry: { type, coordinates } }) => (type === 'Polygon' ? [coordinates] : coordinates).map(polygon => polygon[0].slice(0, -1));
function pack(features, smallest, tolerance) {
  const rings = features.map(outer), around = new Map(), corners = new Set(), arcs = new Map();
  rings.flat().forEach(ring => ring.forEach((point, i) => {
    const pair = [ring.at(i - 1).join(), ring[(i + 1) % ring.length].join()].sort().join('|'), key = point.join();
    if ((around.get(key) ?? pair) !== pair) corners.add(key);
    around.set(key, pair);
  }));
  const arc = points => {
    const [first, last] = [points[0].join(), points.at(-1).join()], turned = first === last ? points[1].join() > points.at(-2).join() : first > last, line = turned ? [...points].reverse() : points;
    const key = `${line[0]}|${line[1]}|${line.at(-1)}`;
    if (!arcs.has(key)) {
      // A closed line needs a second fixed point: the farthest one.
      const [x, y] = line[0], far = line.reduce((best, point, i) => Math.hypot(point[0] - x, point[1] - y) > Math.hypot(line[best][0] - x, line[best][1] - y) ? i : best, 0);
      arcs.set(key, first === last ? [...simplify(line.slice(0, far + 1), tolerance), ...simplify(line.slice(far), tolerance).slice(1)] : simplify(line, tolerance));
    }
    return turned ? [...arcs.get(key)].reverse() : arcs.get(key);
  };
  // Small islands go, but a country made only of them (Malta) keeps its biggest one.
  return rings.map(list => list.filter(ring => area(ring) > smallest || ring === list.reduce((best, other) => area(other) > area(best) ? other : best)).map(ring => {
    const start = Math.max(0, ring.findIndex(point => corners.has(point.join()))), loop = [...ring.slice(start), ...ring.slice(0, start), ring[start]], cuts = loop.flatMap((point, i) => i === 0 || i === loop.length - 1 || corners.has(point.join()) ? [i] : []);
    const line = cuts.slice(1).flatMap((end, i) => arc(loop.slice(cuts[i], end + 1)).slice(1));
    // Steps in fractions of a degree: the first point, then the way to each next one.
    let x = 0, y = 0;
    return line.flatMap(([lng, lat]) => { const u = Math.round(lng * STEP), v = Math.round(lat * STEP), step = [u - x, v - y]; x = u; y = v; return step; });
  }).filter(ring => ring.length >= 6));
}
const world = read('world-countries.geojson').filter(item => item.properties.iso2 !== 'BR'), brazil = read('brazil-states.geojson');
const lands = pack(world, 0.03, 0.02), states = pack(brazil, 0.004, 0.012);
const shapes = [...world.map((item, i) => [item.properties.iso2 || '', lands[i]]), ...brazil.map((item, i) => [`BR-${item.properties.sigla}`, states[i], item.properties.name])].filter(([, rings]) => rings.length);
fs.writeFileSync(path.join(geo, 'cover.json'), JSON.stringify(shapes));
console.log(`${shapes.length} lugares, ${Math.round(fs.statSync(path.join(geo, 'cover.json')).size / 1024)} KB`);
