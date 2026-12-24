#!/usr/bin/env node
/* Lightens the map shapes. Vertices that share a small cell become one, so neighbours keep the same border. */
const fs = require('node:fs'), path = require('node:path');
/* A visit to France does not paint Guiana, Martinique or the other overseas territories. */
const OVERSEAS = [['French Guiana', 'GUF', 'GF', -55, 2], ['Martinique', 'MTQ', 'MQ', -61.3, 14.3], ['Guadeloupe', 'GLP', 'GP', -61.9, 15.8], ['Reunion', 'REU', 'RE', 55, -21.5], ['Mayotte', 'MYT', 'YT', 45, -13.1]];
function splitOverseas(features) {
  return features.flatMap(feature => {
    if (feature.properties.name !== 'France') return [feature];
    const apart = OVERSEAS.map(([name, iso3, iso2, west, south]) => ({ type: 'Feature', properties: { name, iso3, iso2 },
      geometry: { type: 'MultiPolygon', coordinates: feature.geometry.coordinates.filter(([ring]) => ring.every(([x, y]) => x > west && x < west + 4 && y > south && y < south + 4)) } }));
    const taken = new Set(apart.flatMap(item => item.geometry.coordinates));
    return [{ ...feature, geometry: { ...feature.geometry, coordinates: feature.geometry.coordinates.filter(polygon => !taken.has(polygon)) } }, ...apart.filter(item => item.geometry.coordinates.length)];
  });
}
if (require.main !== module) { module.exports = { splitOverseas }; return; }
const [source, target, cellText] = process.argv.slice(2);
if (!cellText) throw new Error('Use: simplify-geo.cjs origem.geojson destino.geojson tamanho-em-graus');
const cell = Number(cellText), points = new Map();
const snap = ([lng, lat]) => {
  const id = `${Math.round(lng / cell)}|${Math.round(lat / cell)}`;
  if (!points.has(id)) points.set(id, [Math.round(lng * 1e3) / 1e3, Math.round(lat * 1e3) / 1e3]);
  return points.get(id);
};
const area = ring => Math.abs(ring.reduce((sum, [x, y], i) => { const [a, b] = ring[(i + 1) % ring.length]; return sum + x * b - a * y; }, 0) / 2);
const simplify = ring => {
  const result = [];
  ring.map(snap).forEach(point => { if (point !== result.at(-1)) result.push(point); });
  if (result[0] !== result.at(-1)) result.push(result[0]);
  return result;
};
const data = JSON.parse(fs.readFileSync(source, 'utf8'));
const { name: _, ...rest } = data;
const features = data.features.map(({ type, properties, geometry }) => {
  const polygons = geometry.type === 'Polygon' ? [geometry.coordinates] : geometry.coordinates;
  let kept = polygons.map(rings => rings.map(simplify).filter(ring => ring.length > 3)).filter(rings => rings.length);
  const visible = kept.filter(rings => area(rings[0]) > 3 * cell * cell);
  // Tiny countries keep their original outline instead of disappearing.
  if (visible.length) kept = visible; else kept = polygons.slice(0, 3).map(rings => rings.map(ring => ring.map(([x, y]) => [Math.round(x * 1e3) / 1e3, Math.round(y * 1e3) / 1e3])));
  return { type, properties, geometry: { type: 'MultiPolygon', coordinates: kept } };
});
fs.writeFileSync(target, JSON.stringify({ ...rest, features: splitOverseas(features) }));
console.log(`${path.basename(source)}: ${(fs.statSync(source).size / 1e6).toFixed(1)} MB → ${(fs.statSync(target).size / 1e6).toFixed(2)} MB`);
