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
function journeyRow(journey, { year = false } = {}) {
  const cities = [...new Set(TravelHubModel.stays(journey).map(stop => stop.city))];
  const where = cities.length > 2 ? `${cities.length} cidades` : cities.join(' e ') || 'Destino a definir';
  const when = !journey.startDate ? '' : year ? formatDateRange(journey.startDate, journey.endDate) : shortPeriod(journey.startDate, journey.endDate);
  const days = journey.startDate ? plural(TravelHubModel.travelDays(journey), 'dia', 'dias') : '';
  const tone = { planejada: 'soon', cancelada: 'quiet' }[journey.status] || '';
  return listRow({ title: journey.name, detail: [when, where].filter(Boolean).join(', '), side: days, ...Journeys.tag(journey), mark: tile(icon(tripIcon(journey)), tone), attrs: `data-journey-action="detail" data-id="${escapeHtml(journey.id)}"` });
}
const heading = (iconName, text, link = '') => `<div class="panel-head"><h2>${icon(iconName)}${escapeHtml(text)}</h2>${link}</div>`;

/* ---- Home ---- */
function renderHome() {
  if (!document.getElementById('home-sign')) return;
  const groups = getJourneyGroups(state.trips);
  state.currentJourneyGroups = groups;
  renderHomeSign();
  renderHomeTotals(groups);
  renderHomeYears();
  renderHomeMap();
  renderHomePlaces();
  const recent = groups.slice(0, 4).map(group => Journeys.find(group.id)).filter(Boolean);
  document.getElementById('home-recent').innerHTML = recent.length ? `${heading('history', 'Últimos momentos', '<button type="button" class="link" data-journey-action="all">Ver todos</button>')}<div class="rows">${recent.map(journey => journeyRow(journey, { year: true })).join('')}</div>` : '';
  refreshIcons();
}
function renderHomeSign() {
  const root = document.getElementById('home-sign'), today = Journeys.today();
  const message = (text, button) => { root.innerHTML = `<div class="sign"><div class="sign-message"><p>${text}</p>${button}</div></div>`; refreshIcons(); };
  if (Journeys.failed()) { message('Seus momentos não carregaram', `<button type="button" class="button" data-journey-action="refresh">${icon('refresh-cw')}Tentar de novo</button>`); return; }
  if (!state.loaded.plans) { root.innerHTML = '<div class="sign is-loading" aria-hidden="true"><div></div></div>'; return; }
  const upcoming = getUpcomingPlans(Infinity), trips = upcoming.slice(0, 3), more = upcoming.length - trips.length;
  if (!trips.length) { message('Para onde agora?', `<button type="button" class="button" onclick="Journeys.open()">${icon('plus')}Planejar momento</button>`); return; }
  const lines = trips.map(plan => {
    const journey = Journeys.find(plan.id), cities = [...new Set(TravelHubModel.stays(journey).map(stop => stop.city))];
    const now = journey.startDate && journey.startDate <= today;
    const days = journey.startDate ? JourneyRoute.span(today, journey.startDate) - 1 : null;
    // The name says which moment it is; the place comes after the date.
    const place = cities.length > 2 ? `${cities.length} cidades` : cities.join(' e '), title = journey.name;
    const detail = [shortPeriod(journey.startDate, journey.endDate), cityKey(title).startsWith(cityKey(place)) ? '' : place].filter(Boolean).join(', ');
    const side = now ? `<span class="sign-count"><b>${JourneyRoute.span(journey.startDate, today)}º</b><small>dia de ${TravelHubModel.travelDays(journey)}</small></span>`
      : days == null ? '' : `<span class="sign-count"><b>${days}</b><small>${days === 1 ? 'dia' : 'dias'}</small></span>`;
    return `<button type="button" class="sign-trip${now ? ' is-now' : ''}" data-journey-action="detail" data-id="${escapeHtml(journey.id)}">${icon(tripIcon(journey))}<span class="sign-text"><strong>${escapeHtml(title)}</strong><small>${escapeHtml(detail)}</small></span>${side}</button>`;
  }).join('');
  root.innerHTML = `<div class="sign"><div><h2>${icon('plane-takeoff')}Próximos momentos</h2><div class="sign-trips">${lines}</div>${more > 0 ? `<button type="button" class="sign-more" data-home="planned">+ ${plural(more, 'momento planejado', 'momentos planejados')}</button>` : ''}</div></div>`;
}
/* Each number opens the page that explains it. */
function renderHomeTotals(groups) {
  const count = pick => new Set(state.trips.map(pick).filter(Boolean)).size;
  const items = [
    ['trips', 'camera', groups.length, 'momento', 'momentos'],
    ['days', 'calendar-days', groups.reduce((sum, group) => sum + getTripTotalDays(group), 0), 'dia', 'dias'],
    ['cities', 'map-pin', count(getTripLocationLabel), 'cidade', 'cidades'],
    ['states', 'map', count(trip => isBrazilCountry(trip.country) && trip.region), 'UF', 'UFs'],
    ['countries', 'globe', count(trip => trip.country), 'país', 'países']
  ];
  document.getElementById('home-totals').innerHTML = state.loaded.trips ? items.map(([action, name, value, one, many]) => `<button type="button" data-home="total" data-value="${action}">${icon(name)}<strong>${value}</strong><span>${value === 1 ? one : many}</span></button>`).join('') : '';
}
function renderHomeYears() {
  const years = new Map(buildYearlyTravelStats(state.trips).map(item => [item.year, { ...item, soon: 0, plans: 0 }]));
  Journeys.records().filter(journey => journey.status === 'planejada' && journey.startDate).forEach(journey => {
    const year = Number(journey.startDate.slice(0, 4));
    if (!years.has(year)) years.set(year, { year, days: 0, trips: 0, soon: 0, plans: 0 });
    const item = years.get(year); item.soon += TravelHubModel.travelDays(journey); item.plans += 1;
  });
  const list = [...years.values()].sort((a, b) => b.year - a.year), max = Math.max(...list.map(item => item.days + item.soon), 1), width = days => `${days / max * 100}%`;
  document.getElementById('home-years').innerHTML = list.length ? `${heading('chart-column', 'Dias viajando por ano')}<div class="years">${list.map(item => `<button type="button" data-home="year" data-value="${item.year}"><span class="year">${item.year}</span><span class="year-track">${item.days ? `<i style="width:${width(item.days)}"></i>` : ''}${item.soon ? `<i class="soon" style="width:${width(item.soon)}"></i>` : ''}<b>${item.days && item.soon ? `${item.days} + ${item.soon}` : item.days || item.soon || 0}</b></span><small>${item.trips ? plural(item.trips, 'momento', 'momentos') : item.plans ? plural(item.plans, 'planejado', 'planejados') : ''}</small></button>`).join('')}</div>
    ${list.some(item => item.soon) ? '<div class="legend"><span><i class="many"></i>Dias viajados</span><span><i class="planned"></i>Dias planejados</span></div>' : ''}` : '';
}
function renderHomeMap() {
  const visited = {}, planned = new Set();
  getJourneyGroups(state.trips).forEach(group => new Set(group.trips.filter(trip => isBrazilCountry(trip.country)).map(trip => trip.region)).forEach(uf => { visited[uf] = (visited[uf] || 0) + (group.trips.some(trip => trip.region === uf && !trip.connection) ? 1 : 0); }));
  Journeys.records().filter(journey => journey.status === 'planejada').forEach(journey => journey.locations.filter(stop => isBrazilCountry(stop.country)).forEach(stop => planned.add(stop.region)));
  const max = Math.max(...Object.values(visited), 1), total = Object.keys(visited).length;
  const color = uf => uf in visited ? getIntensityColor(Math.max(visited[uf], 1), max) : planned.has(uf) ? MAP_COLORS.planned : MAP_COLORS.land;
  document.getElementById('home-map').innerHTML = total || planned.size ? `${heading('map', 'Onde você já foi', '<button type="button" class="link" data-home="map">Abrir mapa</button>')}
    <button type="button" class="mini-map" data-home="map" aria-label="Abrir mapa: ${plural(total, 'UF visitada', 'UFs visitadas')}"><svg viewBox="0 0 ${BRAZIL_MAP.width} ${BRAZIL_MAP.height}" aria-hidden="true">${Object.entries(BRAZIL_MAP.paths).map(([uf, d]) => `<path fill="${color(uf)}" d="${d}"></path>`).join('')}</svg></button>
    <div class="legend"><span><i class="many"></i>Já fui</span><span><i class="planned"></i>Vou</span><b>${total} de 27 UFs</b></div>` : '';
}
function renderHomePlaces() {
  const mode = state.destinationChartMode, items = buildDestinationStats(mode, 'trips'), max = Math.max(...items.map(item => item.value), 1);
  document.getElementById('home-places').innerHTML = items.length ? `${heading('trophy', 'Mais visitados')}<div class="segmented" role="group" aria-label="Tipo de destino">${[['cities', 'Cidades'], ['regions', 'UFs'], ['countries', 'Países']].map(([value, text]) => `<button type="button" data-home="places" data-value="${value}" class="${value === mode ? 'active' : ''}" aria-pressed="${value === mode}">${text}</button>`).join('')}</div>
    <div class="ranks">${items.map(item => rankRow({ label: mode === 'regions' ? stateName(item.label) : item.label, value: item.trips, max, text: `${plural(item.trips, 'momento', 'momentos')}, ${plural(item.days, 'dia', 'dias')}`, mark: placeTile(mode, item.label), attrs: `data-home="place" data-value="${escapeHtml(item.label)}"` })).join('')}</div>` : '';
}
/* Opens the map at one level, with one place already chosen when given. */
function openMapAt(level, place = '') {
  const [collection, kind] = { states: ['regions', 'region'], cities: ['cities', 'city'], countries: ['countries', 'country'] }[level];
  setMapLevel(level);
  if (place) {
    const found = [...buildMapCollections()[collection]].find(([, item]) => cityKey(item.label) === cityKey(place));
    if (found) state.selectedMapFeature = { kind, key: found[0] };
  }
  switchView('map');
}
document.addEventListener('click', event => {
  const target = event.target.closest('[data-home]');
  if (!target) return;
  const { home: action, value } = target.dataset;
  if (action === 'total') {
    if (value === 'trips') Journeys.show({ status: 'concluida' });
    else if (value === 'days') Journeys.show({ status: 'concluida', order: 'longest' });
    else openMapAt(value);
  }
  if (action === 'planned') Journeys.show({ status: 'planejada', order: 'oldest' });
  if (action === 'year') Journeys.show({ year: value });
  if (action === 'map') openMapAt('states');
  if (action === 'places') { state.destinationChartMode = value; renderHomePlaces(); refreshIcons(); document.querySelector(`[data-home="places"][data-value="${value}"]`).focus({ preventScroll: true }); }
  if (action === 'place') openMapAt({ cities: 'cities', regions: 'states', countries: 'countries' }[state.destinationChartMode], value);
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
  collections[collection].forEach((item, key) => items.set(key, { key, label: item.label, value: item.trips.length, connection: item.connection, plans: 0 }));
  planned[collection].forEach((item, key) => items.set(key, { key, label: item.label, value: 0, ...items.get(key), plans: item.plans.length }));
  const list = [...items.values()].sort((a, b) => b.value - a.value || Boolean(a.connection) - Boolean(b.connection) || b.plans - a.plans || a.label.localeCompare(b.label, 'pt-BR')), max = Math.max(...list.map(item => item.value), 1);
  const visited = list.filter(item => item.value).length;
  root.innerHTML = `${heading(name, title(visited))}${total ? `<div class="progress" aria-hidden="true"><i style="width:${visited / total * 100}%"></i></div>` : ''}<div class="ranks">${list.map(item => rankRow({ label: nameOf(kind, item.label), value: item.value, max, text: item.connection ? 'só conexão' : item.value ? plural(item.value, 'momento', 'momentos') : '', planned: item.plans, mark: placeTile(kind, item.label, item.value ? '' : 'soon'), attrs: `onclick="focusMapSelection('${kind}', decodeURIComponent('${encodeURIComponent(item.key)}'))"` })).join('') || '<p class="empty">Nenhum momento registrado.</p>'}</div>`;
  refreshIcons();
}
