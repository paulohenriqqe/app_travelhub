/* Worldwide city search in Portuguese. Pure functions are shared with the build and tests. */
const CITY_LETTERS = { 'ł': 'l', 'ø': 'o', 'đ': 'd', 'ð': 'd', 'ı': 'i', 'ħ': 'h', 'ß': 'ss', 'æ': 'ae', 'œ': 'oe', 'þ': 'th' };
function cityKey(value) {
  return String(value ?? '').toLowerCase().replace(/[łøđðıħßæœþ]/g, letter => CITY_LETTERS[letter])
    .normalize('NFD').replace(/[^a-z0-9]/g, '');
}
/* Country names used by the sheet, including the ones that differ from the official Portuguese name. */
const COUNTRY_ISO = { holanda: 'NL', eua: 'US', usa: 'US', republicatcheca: 'CZ', tchequia: 'CZ', coreiadosul: 'KR', catar: 'QA', vaticano: 'VA', africadosul: 'ZA', republicasulafricana: 'ZA', inglaterra: 'GB', escocia: 'GB', reinounido: 'GB', turquia: 'TR', vietna: 'VN', hongkong: 'HK', macau: 'MO', singapura: 'SG', emiradosarabesunidos: 'AE' };
const isoByCountry = new Map(Object.entries(COUNTRY_ISO));
function countryIso(country) {
  if (isoByCountry.size === Object.keys(COUNTRY_ISO).length) {
    const names = new Intl.DisplayNames(['pt-BR'], { type: 'region' }), rows = typeof CITIES_PT !== 'undefined' ? CITIES_PT : require('./cities-pt.js');
    new Set(rows.map(row => row[0])).forEach(iso => { const key = cityKey(names.of(iso)); if (!isoByCountry.has(key)) isoByCountry.set(key, iso); });
  }
  return isoByCountry.get(cityKey(country)) || '';
}
/* Turns names saved in English ("Florence") into the ones the app now offers ("Florença"). */
function createCityNames(rows) {
  const names = new Map();
  const add = (iso, key, row) => { const id = `${iso}|${key}`; if (key && !names.has(id)) names.set(id, row); };
  rows.forEach(row => { if (row[0] !== 'BR') add(row[0], cityKey(row[6]), row); });
  rows.forEach(row => { if (row[0] !== 'BR') [row[1], ...row[5]].forEach(name => add(row[0], cityKey(name), row)); });
  return {
    localize(iso, stop) {
      const row = names.get(`${iso}|${cityKey(stop.city)}`);
      if (!row) return stop;
      // A namesake far away keeps its own name.
      if (stop.lat != null && Math.abs(stop.lat - row[3]) + Math.abs(stop.lng - row[4]) > 1.5) return stop;
      const sameRegion = cityKey(stop.region) === cityKey(stop.city);
      return { ...stop, city: row[1], region: sameRegion ? row[1] : stop.region };
    }
  };
}
/* Rows: {iso, city, region, lat, lng, via, rank}. Lower score comes first. */
function rankCities(query, { curated = [], shard = {}, country = '', countryRows = null, visited = new Set(), limit = 30 }) {
  const wanted = cityKey(query), found = new Map();
  const put = (row, score) => {
    const id = `${row.iso}|${cityKey(row.city)}|${row.iso === 'BR' ? row.region : Math.round(row.lat ?? 0) + ',' + Math.round(row.lng ?? 0)}`;
    if (visited.has(`${row.iso}|${cityKey(row.city)}`)) score -= 30;
    const previous = found.get(id);
    if (!previous || previous.score > score) found.set(id, { ...row, score });
  };
  const known = new Map();
  curated.forEach(([iso, city, region, lat, lng, aliases, source, rank]) => {
    known.set(`${iso}|${cityKey(source)}`, { city, lat, lng });
    if (country && iso !== country) return;
    const row = { iso, city, region, lat, lng, via: '' };
    if (!wanted) { if (country) put(row, rank); return; }
    const names = [city, ...aliases], keys = names.map(cityKey);
    const exact = keys.indexOf(wanted), start = keys.findIndex(key => key.startsWith(wanted));
    const inside = wanted.length > 2 ? keys.findIndex(key => key.includes(wanted)) : -1;
    const hit = exact >= 0 ? exact : start >= 0 ? start : inside;
    if (hit < 0) return;
    // Show why a municipality matched, such as "Porto de Galinhas" for Ipojuca.
    if (hit > 0 && iso === 'BR') row.via = names[hit];
    put(row, (exact >= 0 ? 0 : start >= 0 ? 40 : 160) + Math.min(rank, 35));
  });
  const addPlain = (iso, region, name, lat, lng) => {
    const twin = known.get(`${iso}|${cityKey(name)}`);
    if (twin && iso !== 'BR' && Math.abs(twin.lat - lat) + Math.abs(twin.lng - lng) < 1.5) return;
    const key = cityKey(name);
    if (wanted && !key.includes(wanted)) return;
    const capital = cityKey(region) === key ? 0 : 20;
    const base = !wanted ? 400 : key === wanted ? 45 : key.startsWith(wanted) ? 200 : 300;
    put({ iso, city: name, region, lat, lng, via: '' }, base + (key === wanted ? capital : capital + Math.min(key.length, 30)) + (iso === 'BR' ? -15 : 0));
  };
  if (countryRows) countryRows.forEach(state => state.cities.forEach(city => addPlain(country, country === 'BR' ? state.code : state.name, city.name, city.lat, city.lng)));
  else if (wanted) for (const [iso, regions] of Object.entries(shard)) {
    if (country && iso !== country) continue;
    for (const [region, cities] of Object.entries(regions)) cities.forEach(([name, lat, lng]) => { if (cityKey(name).startsWith(wanted)) addPlain(iso, region, name, lat, lng); });
  }
  return [...found.values()].sort((a, b) => a.score - b.score || a.city.localeCompare(b.city, 'pt-BR')).slice(0, limit);
}
if (typeof module !== 'undefined') module.exports = { cityKey, countryIso, createCityNames, rankCities };
