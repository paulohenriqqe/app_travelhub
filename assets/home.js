/* Shared pieces of the interface, the Home and the side of the map.
   Every list in the app uses listRow and every ranking uses rankRow. */
const plural = formatCountLabel;
const stateName = code => state.ibgeUFs.find(uf => uf.sigla === code)?.nome || code;
const icon = name => `<i data-lucide="${name}" aria-hidden="true"></i>`;
/* "30/08 a 06/09": the year is already in the heading above. */
function shortPeriod(start, end) {
  if (!start) return 'Sem data';
  const day = iso => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`;
  if (!end || end === start) return day(start);
  return start.slice(0, 4) === end.slice(0, 4) ? `${day(start)} a ${day(end)}` : `${day(start)} a ${formatDateShort(end)}`;
}
/* The picture of a trip comes from its own name, tags and artists. */
const TRIP_ICONS = [
  [/\b(cruzeiro|navio|msc|costa)\b/, 'ship'], [/\b(show|shows|festival|turne|concerto|rock)\b/, 'mic-vocal'],
  [/\b(hopi|carrero|disney|parque|parques)\b/, 'ferris-wheel'], [/\b(carnaval|reveillon|festa|bloco|ano novo)\b/, 'party-popper'],
  [/\baniversario\b/, 'cake'], [/\b(casamento|lua de mel)\b/, 'heart'], [/\b(trabalho|congresso|reuniao)\b/, 'briefcase'],
  [/\b(acampamento|camping)\b/, 'tent-tree'], [/\b(neve|esqui|ski)\b/, 'snowflake'], [/\b(trilha|serra|montanha|natureza|cachoeira|chapada)\b/, 'mountain'],
  [/\b(praia|praias|litoral|ilha|mar)\b/, 'tree-palm']
];
function tripIcon(journey) {
  const words = [journey.name, ...journey.tags].join(' ').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
  const match = TRIP_ICONS.find(([pattern]) => pattern.test(words));
  if (match) return match[1];
  if (journey.artists.length) return 'mic-vocal';
  return TravelHubModel.stays(journey).some(stop => !isBrazilCountry(stop.country)) ? 'plane' : 'luggage';
}
const tile = (content, tone = '') => `<span class="tile ${tone}">${content}</span>`;
function listRow({ title, detail = '', side = '', tag = '', tone = 'soon', mark = '', attrs = '' }) {
  return `<button type="button" class="row" ${attrs}>${mark}<span class="row-text"><strong>${escapeHtml(title)}</strong>${detail ? `<small>${escapeHtml(detail)}</small>` : ''}</span><span class="row-end">${tag ? `<span class="tag ${tone}">${escapeHtml(tag)}</span>` : ''}${side ? `<span class="row-side">${escapeHtml(side)}</span>` : ''}</span></button>`;
}
/* One horizontal bar per line, for every ranking. */
function rankRow({ label, value, max, text = '', planned = 0, mark = '', attrs = '' }) {
  return `<button type="button" class="rank" style="--bar:${value ? Math.max(3, value / max * 100) : 0}%" ${attrs}>${mark}<span class="rank-name">${escapeHtml(label)}</span><span class="rank-side">${text ? `<b>${escapeHtml(text)}</b>` : ''}${planned ? `<span class="tag soon">${plural(planned, 'planejado', 'planejados')}</span>` : ''}</span><span class="rank-track"><i></i></span></button>`;
}
/* States and countries show their code, cities show a pin. */
function placeTile(kind, label, tone = '') {
  if (kind === 'region' || kind === 'regions') return tile(escapeHtml(label), tone);
  if (kind === 'country' || kind === 'countries') { const code = getPlaceCountryCode(label); return tile(code ? escapeHtml(code) : icon('globe'), tone); }
  return tile(icon('map-pin'), tone);
}
/* Where a moment happens, in few words. */
function placeText(journey) {
  const cities = [...new Set(TravelHubModel.stays(journey).map(stop => stop.city))];
  const text = cities.length > 2 ? `${cities.length} cidades` : cities.join(' e ');
  // "Porto Alegre 2027" already says where.
  return text && cityKey(journey.name).startsWith(cityKey(text)) ? '' : text;
}
/* Within a year, the day and the month are enough. */
const farAhead = journey => Boolean(journey.startDate) && JourneyRoute.span(Journeys.today(), journey.startDate) > 365;
/* What is ahead says when it comes; what is past says how long it took, unless it was a single day. */
function journeyRow(journey, { year = false } = {}) {
  const when = !journey.startDate ? '' : year ? formatDateRange(journey.startDate, journey.endDate) : shortPeriod(journey.startDate, journey.endDate);
  const days = journey.startDate && journey.status !== 'planejada' ? TravelHubModel.travelDays(journey) : 0;
  const tone = { planejada: 'soon', cancelada: 'quiet' }[journey.status] || '';
  return listRow({ title: journey.name, detail: [when, journey.locations.length ? placeText(journey) : 'Destino a definir'].filter(Boolean).join(', '), side: days > 1 ? `${days} dias` : '', ...Journeys.tag(journey), mark: tile(icon(tripIcon(journey)), tone), attrs: `data-journey-action="detail" data-id="${escapeHtml(journey.id)}"` });
}
/* The number that matters: days to go, the day it is on, or how many days it took. */
function countOf(journey) {
  if (!journey.startDate || journey.status === 'cancelada') return null;
  const today = Journeys.today(), total = TravelHubModel.travelDays(journey), start = journey.startDate, ahead = journey.status === 'planejada';
  if (!ahead) return [total, total === 1 ? 'dia' : 'dias'];
  if (start > today) { const left = JourneyRoute.span(today, start) - 1; return left === 1 ? [1, 'dia', 'falta'] : [left, 'dias', 'faltam']; }
  return (journey.endDate || start) < today ? null : total === 1 ? ['é', 'hoje'] : [`${JourneyRoute.span(start, today)}º`, `dia de ${total}`];
}
function momentCount(journey) {
  const [big, after, before] = countOf(journey) || [];
  return big ? `<span class="cover-count">${before ? `<small>${before}</small>` : ''}<b>${big}</b><small>${after}</small></span>` : '';
}
const coverMap = journey => `<span class="cover-map" data-cover="${escapeHtml(journey.id)}" aria-hidden="true"></span>`;
const heading = (iconName, text, link = '') => `<div class="panel-head"><h2>${icon(iconName)}${escapeHtml(text)}</h2>${link}</div>`;

/* ---- Home: what comes next, what has been lived and where. Lists and rankings live in their own pages. ---- */
function renderHome() {
  if (!document.getElementById('home-sign')) return;
  const groups = getJourneyGroups(state.trips);
  state.currentJourneyGroups = groups;
  renderHomeSign();
  renderHomeTotals(groups);
  renderHomeYears();
  renderHomeMap();
  refreshIcons();
}
function renderHomeSign() {
  const root = document.getElementById('home-sign');
  const message = (text, button) => { root.innerHTML = `<div class="ahead ahead-message"><p>${text}</p>${button}</div>`; refreshIcons(); };
  if (Journeys.failed()) { message('Seus momentos não carregaram', `<button type="button" class="button" data-journey-action="refresh">${icon('refresh-cw')}Tentar de novo</button>`); return; }
  if (!state.loaded.plans) { root.innerHTML = '<div class="ahead" aria-hidden="true"></div>'; return; }
  const upcoming = getUpcomingPlans(Infinity).map(plan => Journeys.find(plan.id)), today = Journeys.today();
  const late = Journeys.records().filter(journey => journey.status === 'planejada' && journey.startDate && (journey.endDate || journey.startDate) < today);
  const pending = late.length ? `<button type="button" class="tag soon" ${late.length === 1 ? `data-journey-action="complete" data-id="${escapeHtml(late[0].id)}" title="${escapeHtml(late[0].name)}" aria-label="Concluir ${escapeHtml(late[0].name)}"` : 'data-home="planned"'}>${late.length} para concluir</button>` : '';
  if (!upcoming.length) { message('Para onde agora?', `<button type="button" class="button" onclick="Journeys.open()">${icon('plus')}Planejar momento</button>${pending}`); return; }
  // The next three along a road, each one with the days left.
  const stop = journey => {
    const [big, after] = countOf(journey) || [], when = !journey.startDate ? 'Sem data' : farAhead(journey) ? formatDateRange(journey.startDate, journey.endDate) : shortPeriod(journey.startDate, journey.endDate);
    return `<button type="button" class="ahead-stop" data-journey-action="detail" data-id="${escapeHtml(journey.id)}">${big ? `<span class="ahead-count"><b>${big}</b><small>${after}</small></span>` : ''}<span class="ahead-text"><strong>${escapeHtml(journey.name)}</strong><span>${icon(tripIcon(journey))}${escapeHtml([when, placeText(journey)].filter(Boolean).join(', '))}</span></span></button>`;
  };
  root.innerHTML = `<section class="ahead"><div class="ahead-head"><h2>${upcoming.length === 1 ? 'Próximo momento' : 'Próximos momentos'}</h2>${pending}${upcoming.length > 3 ? `<button type="button" class="link" data-home="planned">Ver os ${upcoming.length}</button>` : ''}</div><div class="ahead-road">${upcoming.slice(0, 3).map(stop).join('')}</div></section>`;
}
/* Each number opens the page that explains it. */
function renderHomeTotals(groups) {
  const count = pick => new Set(state.trips.map(pick).filter(Boolean)).size, inBrazil = pick => trip => isBrazilCountry(trip.country) && pick(trip);
  const parts = [
    ['Até hoje', ['trips', 'camera', groups.length, 'momento', 'momentos'], ['days', 'calendar-days', groups.reduce((sum, group) => sum + getTripTotalDays(group), 0), 'dia', 'dias']],
    ['No Brasil', ['states', 'map', count(inBrazil(trip => trip.region)), 'UF', 'UFs'], ['brazil', 'map-pin', count(inBrazil(getTripLocationLabel)), 'cidade', 'cidades']],
    ['No mundo', ['countries', 'globe', count(trip => trip.country), 'país', 'países'], ['cities', 'map-pin', count(getTripLocationLabel), 'cidade', 'cidades']]
  ];
  document.getElementById('home-totals').innerHTML = state.loaded.trips && groups.length ? parts.map(([title, ...items]) => `<section><h2>${title}</h2>${items.map(([action, name, value, one, many]) => `<button type="button" data-home="total" data-value="${action}">${icon(name)}<strong>${value}</strong><span>${value === 1 ? one : many}</span></button>`).join('')}</section>`).join('') : '';
}
function renderHomeYears() {
  const years = new Map(buildYearlyTravelStats(state.trips).map(item => [item.year, { ...item, soon: 0, plans: 0 }]));
  Journeys.records().filter(journey => journey.status === 'planejada' && journey.startDate).forEach(journey => {
    const year = Number(journey.startDate.slice(0, 4));
    if (!years.has(year)) years.set(year, { year, days: 0, trips: 0, soon: 0, plans: 0 });
    const item = years.get(year); item.soon += TravelHubModel.travelDays(journey); item.plans += 1;
  });
  const list = [...years.values()].sort((a, b) => b.year - a.year), max = Math.max(...list.map(item => item.days + item.soon), 1), width = days => `${days / max * 100}%`;
  document.getElementById('home-years').innerHTML = list.length ? `${heading('chart-column', 'Dias por ano')}<div class="years">${list.map(item => `<button type="button" data-home="year" data-value="${item.year}"><span class="year">${item.year}</span><span class="year-track">${item.days ? `<i style="width:${width(item.days)}"></i>` : ''}${item.soon ? `<i class="soon" style="width:${width(item.soon)}"></i>` : ''}<b>${item.days && item.soon ? `${item.days} + ${item.soon}` : item.days || item.soon || 0}</b></span><small>${item.trips && item.plans ? `${item.trips} + ${item.plans} por vir` : item.trips ? plural(item.trips, 'momento', 'momentos') : item.plans ? plural(item.plans, 'planejado', 'planejados') : ''}</small></button>`).join('')}</div>` : '';
}
function renderHomeMap() {
  const visited = {}, planned = new Set();
  getJourneyGroups(state.trips).forEach(group => new Set(group.trips.filter(trip => isBrazilCountry(trip.country)).map(trip => trip.region)).forEach(uf => { visited[uf] = (visited[uf] || 0) + (group.trips.some(trip => trip.region === uf && !trip.connection) ? 1 : 0); }));
  Journeys.records().filter(journey => journey.status === 'planejada').forEach(journey => journey.locations.filter(stop => isBrazilCountry(stop.country)).forEach(stop => planned.add(stop.region)));
  const max = Math.max(...Object.values(visited), 1), total = Object.keys(visited).length;
  const color = uf => uf in visited ? getIntensityColor(Math.max(visited[uf], 1), max) : planned.has(uf) ? MAP_COLORS.planned : MAP_COLORS.land;
  document.getElementById('home-map').innerHTML = total || planned.size ? `${heading('map', 'Onde já fui')}
    <button type="button" class="mini-map" data-home="map" aria-label="Abrir mapa: ${plural(total, 'UF visitada', 'UFs visitadas')}"><svg viewBox="0 0 ${BRAZIL_MAP.width} ${BRAZIL_MAP.height}" aria-hidden="true">${Object.entries(BRAZIL_MAP.paths).map(([uf, d]) => `<path fill="${color(uf)}" d="${d}"></path>`).join('')}</svg></button>
    <div class="legend"><span><i class="shades"></i>Já fui</span><span><i class="planned"></i>Vou</span></div>` : '';
}
/* Opens the map at one level, with one place already chosen when given. */
function openMapAt(level, place = '', brazil = false) {
  const [collection, kind] = { states: ['regions', 'region'], cities: ['cities', 'city'], countries: ['countries', 'country'] }[level];
  setMapLevel(level);
  if (place) {
    const found = [...buildMapCollections()[collection]].find(([, item]) => cityKey(item.label) === cityKey(place));
    if (found) state.selectedMapFeature = { kind, key: found[0] };
  }
  state.mapBrazil = brazil;
  switchView('map');
}
document.addEventListener('click', event => {
  const target = event.target.closest('[data-home]');
  if (!target) return;
  const { home: action, value } = target.dataset;
  if (action === 'total') {
    if (value === 'trips') Journeys.show({ status: 'concluida' });
    else if (value === 'days') Journeys.show({ status: 'concluida', order: 'longest' });
    else if (value === 'brazil') openMapAt('cities', '', true);
    else openMapAt(value);
  }
  if (action === 'planned') Journeys.show({ status: 'planejada', order: 'oldest' });
  if (action === 'year') Journeys.show({ year: value });
  if (action === 'map') openMapAt('states');
});

/* ---- Side of the map: one level at a time ---- */
function renderCoverageSidebar(collections) {
  const planned = buildPlannedCoverageCollections(), selected = getSelectedMapFeatureData(collections, planned);
  const root = document.getElementById('map-rank'), nameOf = (kind, label) => kind === 'region' ? stateName(label) : label;
  if (selected) {
    const journeys = [...(selected.plans || []).map(plan => Journeys.find(plan.id)), ...getJourneyGroups(selected.trips || []).map(group => Journeys.find(group.id))].filter(Boolean);
    root.innerHTML = `<button type="button" class="link back-link" onclick="clearMapSelection()">${icon('arrow-left')}Todos os lugares</button>${heading('map-pin', nameOf(selected.kind, selected.title))}<div class="rows">${journeys.map(journey => journeyRow(journey, { year: true })).join('') || '<p class="empty">Nenhum momento aqui.</p>'}</div>`;
    refreshIcons();
    return;
  }
  // 193 members of the UN plus the Vatican and Palestine, observers.
  const levels = { states: ['regions', 'region', 'map', visited => `${visited} de 27 UFs`, 27], cities: ['cities', 'city', 'map-pin', visited => plural(visited, 'cidade visitada', 'cidades visitadas')], countries: ['countries', 'country', 'globe', visited => `${visited} de 195 países`, 195] };
  const [collection, kind, name, title, total] = levels[state.mapDetail], items = new Map();
  collections[collection].forEach((item, key) => items.set(key, { key, label: item.label, value: item.trips.length, connection: item.connection, plans: 0,
    days: item.trips.reduce((sum, group) => sum + getDestinationDaysForRows(group, group.trips, state.mapDetail), 0) }));
  planned[collection].forEach((item, key) => items.set(key, { key, label: item.label, value: 0, ...items.get(key), plans: item.plans.length }));
  const list = [...items.values()].sort((a, b) => b.value - a.value || Boolean(a.connection) - Boolean(b.connection) || b.plans - a.plans || a.label.localeCompare(b.label, 'pt-BR')), max = Math.max(...list.map(item => item.value), 1);
  const visited = list.filter(item => item.value).length;
  root.innerHTML = `${heading(name, title(visited))}${total ? `<div class="progress" aria-hidden="true"><i style="width:${visited / total * 100}%"></i></div>` : ''}<div class="ranks">${list.map(item => rankRow({ label: nameOf(kind, item.label), value: item.value, max, text: item.connection ? 'só conexão' : item.value ? [plural(item.value, 'momento', 'momentos'), item.days ? plural(item.days, 'dia', 'dias') : ''].filter(Boolean).join(', ') : '', planned: item.plans, mark: placeTile(kind, item.label, item.value ? '' : 'soon'), attrs: `onclick="focusMapSelection('${kind}', decodeURIComponent('${encodeURIComponent(item.key)}'))"` })).join('') || '<p class="empty">Nenhum momento registrado.</p>'}</div>`;
  refreshIcons();
}
