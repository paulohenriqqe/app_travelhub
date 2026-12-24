/* Shared pieces of the interface, the Home and the lists opened from it.
   Every list in the app uses listRow; every "what is coming" uses the road sign. */
const plural = formatCountLabel;
const stateName = code => state.ibgeUFs.find(uf => uf.sigla === code)?.nome || code;
const placeName = (city, region) => region && cityKey(region) !== cityKey(city) ? `${city}, ${region}` : city;
/* "30/08 a 06/09": the year is already in the heading above. */
function shortPeriod(start, end) {
  if (!start) return 'Sem data';
  const day = iso => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`;
  if (!end || end === start) return day(start);
  return start.slice(0, 4) === end.slice(0, 4) ? `${day(start)} a ${day(end)}` : `${day(start)} a ${formatDateShort(end)}`;
}
function listRow({ title, detail = '', side = '', tag = '', tone = 'soon', attrs = '' }) {
  return `<button type="button" class="row" ${attrs}><span class="row-text"><strong>${escapeHtml(title)}</strong>${detail ? `<small>${escapeHtml(detail)}</small>` : ''}</span>${tag ? `<span class="tag ${tone}">${escapeHtml(tag)}</span>` : ''}${side ? `<span class="row-side">${escapeHtml(side)}</span>` : ''}</button>`;
}
/* One horizontal bar per line, for every ranking. */
function rankRow({ label, value, max, text = '', side = '', attrs = '', planned = 0 }) {
  const amount = value ? `<b>${escapeHtml(text || String(value))}</b>` : '';
  return `<button type="button" class="rank" style="--bar:${value ? Math.max(3, value / max * 100) : 0}%" ${attrs}><span class="rank-name">${escapeHtml(label)}</span><span class="rank-track">${value ? '<i></i>' : ''}</span><span class="rank-side">${amount}${side ? `<small>${escapeHtml(side)}</small>` : ''}${planned ? `<span class="tag soon">${plural(planned, 'planejada', 'planejadas')}</span>` : ''}</span></button>`;
}
const placeRank = (item, mode, max, kind = '') => rankRow({ label: mode === 'regions' ? stateName(item.label) : item.label, value: item.trips, max, text: plural(item.trips, 'viagem', 'viagens'), side: plural(item.days, 'dia', 'dias'), attrs: `data-home="place" ${kind ? `data-kind="${kind}" ` : ''}data-value="${escapeHtml(item.label)}"` });
function journeyRow(journey, { year = false } = {}) {
  const cities = [...new Set(journey.locations.map(stop => stop.city))];
  const where = cities.length > 2 ? `${cities.length} cidades` : cities.join(' e ') || 'Destino a definir';
  const when = !journey.startDate ? '' : year ? formatDateRange(journey.startDate, journey.endDate) : shortPeriod(journey.startDate, journey.endDate);
  const days = journey.startDate ? plural(TravelHubModel.travelDays(journey), 'dia', 'dias') : '';
  return listRow({ title: journey.name, detail: [when, where].filter(Boolean).join(', '), side: days, ...Journeys.tag(journey), attrs: `data-journey-action="detail" data-id="${escapeHtml(journey.id)}"` });
}
function openPanel(title, detail, body) {
  els['modal-header'].innerHTML = `<h2>${escapeHtml(title)}</h2>${detail ? `<p>${escapeHtml(detail)}</p>` : ''}`;
  els['modal-body'].innerHTML = body;
  els['trip-modal'].classList.add('open');
  els['modal-body'].scrollTop = 0;
  refreshIcons();
}
const segmented = (label, action, options, current) => `<div class="segmented" role="group" aria-label="${label}">${options.map(([value, text]) => `<button type="button" data-home="${action}" data-value="${value}" class="${value === current ? 'active' : ''}" aria-pressed="${value === current}">${text}</button>`).join('')}</div>`;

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
  document.getElementById('home-recent').innerHTML = recent.length ? `<div class="block-head"><h2>Últimas viagens</h2><button type="button" class="link" data-journey-action="all">Ver todas</button></div><div class="rows">${recent.map(journey => journeyRow(journey, { year: true })).join('')}</div>` : '';
  refreshIcons();
}
function renderHomeSign() {
  const root = document.getElementById('home-sign'), today = Journeys.today();
  if (Journeys.failed()) {
    root.innerHTML = '<div class="sign"><div><p class="sign-title">Suas viagens não carregaram</p><button type="button" class="button on-sign" data-journey-action="refresh">Tentar de novo</button></div></div>';
    return;
  }
  if (!state.loaded.plans) { root.innerHTML = '<div class="sign is-loading" aria-hidden="true"><div></div></div>'; return; }
  const trips = getUpcomingPlans(3);
  if (!trips.length) {
    root.innerHTML = `<div class="sign"><div><p class="sign-title">Para onde agora?</p><button type="button" class="button on-sign" onclick="Journeys.open()"><i data-lucide="plus"></i>Planejar viagem</button></div></div>`;
    return;
  }
  let countdown = false;
  const lines = trips.map((plan, index) => {
    const journey = Journeys.find(plan.id), cities = [...new Set(journey.locations.map(stop => stop.city))];
    const now = journey.startDate && journey.startDate <= today;
    const days = journey.startDate ? JourneyRoute.span(today, journey.startDate) - 1 : null;
    if (!now && days != null) countdown = true;
    const title = cities[0] || journey.name;
    const detail = [cityKey(journey.name).startsWith(cityKey(title)) ? '' : journey.name, shortPeriod(journey.startDate, journey.endDate)].filter(Boolean).join(', ');
    const side = now ? `<span class="tag soon">dia ${JourneyRoute.span(journey.startDate, today)} de ${TravelHubModel.travelDays(journey)}</span>` : `<b>${days ?? ''}</b>`;
    return `<button type="button" data-journey-action="detail" data-id="${escapeHtml(journey.id)}"><i data-lucide="${index ? 'arrow-up-right' : 'arrow-up'}" aria-hidden="true"></i><span class="sign-text"><strong>${escapeHtml(title)}</strong><small>${escapeHtml(detail)}</small></span>${side}</button>`;
  }).join('');
  root.innerHTML = `<div class="sign"><div>${lines}${countdown ? '<p class="sign-unit">dias até a saída</p>' : ''}</div></div>`;
}
function renderHomeTotals(groups) {
  const cities = new Set(state.trips.map(getTripLocationLabel)), states = new Set(state.trips.filter(trip => isBrazilCountry(trip.country)).map(trip => trip.region));
  const countries = new Set(state.trips.map(trip => trip.country));
  const items = [['trips', groups.length, 'viagem', 'viagens'], ['days', groups.reduce((sum, group) => sum + getTripTotalDays(group), 0), 'dia', 'dias'], ['cities', cities.size, 'cidade', 'cidades'],
    countries.size > 1 ? ['countries', countries.size, 'país', 'países'] : ['regions', states.size, 'estado', 'estados']];
  document.getElementById('home-totals').innerHTML = state.loaded.trips ? items.map(([action, value, one, many]) => `<button type="button" data-home="total" data-value="${action}"><strong>${value}</strong><span>${value === 1 ? one : many}</span></button>`).join('') : '';
}
function renderHomeYears() {
  const years = buildYearlyTravelStats(state.trips).reverse(), max = Math.max(...years.map(item => item.days), 1);
  document.getElementById('home-years').innerHTML = years.length ? `<h2>Dias viajando por ano</h2><div class="ranks years">${years.map(item => rankRow({ label: String(item.year), value: item.days, max, side: plural(item.trips, 'viagem', 'viagens'), attrs: `data-home="year" data-value="${item.year}"` })).join('')}</div>` : '';
}
function renderHomeMap() {
  const visited = {}, planned = new Set();
  getJourneyGroups(state.trips).forEach(group => new Set(group.trips.filter(trip => isBrazilCountry(trip.country)).map(trip => trip.region)).forEach(uf => { visited[uf] = (visited[uf] || 0) + 1; }));
  Journeys.records().filter(journey => journey.status === 'planejada').forEach(journey => journey.locations.filter(stop => isBrazilCountry(stop.country)).forEach(stop => planned.add(stop.region)));
  const max = Math.max(...Object.values(visited), 1), total = Object.keys(visited).length;
  const color = uf => visited[uf] ? getIntensityColor(visited[uf], max) : planned.has(uf) ? '#ffc20e' : '#dfe5e1';
  document.getElementById('home-map').innerHTML = total || planned.size ? `<div class="block-head"><h2>Onde você já foi</h2><button type="button" class="link" data-home="map">Abrir mapa</button></div>
    <button type="button" class="mini-map" data-home="map" aria-label="Abrir mapa: ${plural(total, 'estado visitado', 'estados visitados')}"><svg viewBox="0 0 ${BRAZIL_MAP.width} ${BRAZIL_MAP.height}" aria-hidden="true">${Object.entries(BRAZIL_MAP.paths).map(([uf, d]) => `<path fill="${color(uf)}" d="${d}"></path>`).join('')}</svg></button>` : '';
}
function renderHomePlaces() {
  const mode = state.destinationChartMode, items = buildDestinationStats(mode, 'trips'), max = Math.max(...items.map(item => item.value), 1);
  document.getElementById('home-places').innerHTML = items.length ? `<h2>Mais visitados</h2>${segmented('Tipo de destino', 'places', [['cities', 'Cidades'], ['regions', 'Estados'], ['countries', 'Países']], mode)}<div class="ranks">${items.map(item => placeRank(item, mode, max)).join('')}</div>` : '';
}
function openTotals(kind) {
  if (kind === 'trips') { Journeys.show({ status: 'concluida' }); return; }
  if (kind === 'days') {
    const items = state.currentJourneyGroups.map(group => ({ journey: Journeys.find(group.id), days: getTripTotalDays(group) })).filter(item => item.journey).sort((a, b) => b.days - a.days);
    openPanel('Viagens mais longas', '', `<div class="rows">${items.map(item => journeyRow(item.journey, { year: true })).join('')}</div>`);
    return;
  }
  const names = { cities: 'Cidades visitadas', regions: 'Estados visitados', countries: 'Países visitados' };
  const items = buildDestinationStats(kind, 'trips', Infinity), max = Math.max(...items.map(item => item.value), 1);
  openPanel(names[kind], '', `<div class="ranks">${items.map(item => placeRank(item, kind, max, kind)).join('')}</div>`);
}
document.addEventListener('click', event => {
  const target = event.target.closest('[data-home]');
  if (!target) return;
  const { home: action, value, kind } = target.dataset;
  if (action === 'total') openTotals(value);
  if (action === 'year') Journeys.show({ year: value, status: 'concluida' });
  if (action === 'map') switchView('map');
  if (action === 'places') { state.destinationChartMode = value; renderHomePlaces(); document.querySelector(`[data-home="places"][data-value="${value}"]`).focus({ preventScroll: true }); }
  if (action === 'place') { closeModal(); Journeys.show({ status: 'concluida', place: { kind: kind || state.destinationChartMode, label: value } }); }
});

/* ---- Side of the map: one level at a time ---- */
function renderCoverageSidebar(collections) {
  const planned = buildPlannedCoverageCollections(), selected = getSelectedMapFeatureData(collections, planned);
  const summary = document.getElementById('map-selection-summary'), rank = document.getElementById('map-rank');
  const nameOf = (kind, label) => kind === 'region' ? stateName(label) : label;
  if (selected) {
    const journeys = [...(selected.plans || []).map(plan => Journeys.find(plan.id)), ...getJourneyGroups(selected.trips || []).map(group => Journeys.find(group.id))].filter(Boolean);
    summary.innerHTML = `<div class="block-head"><h2>${escapeHtml(nameOf(selected.kind, selected.title))}</h2><button type="button" class="link" onclick="clearMapSelection()">Ver todos</button></div><div class="rows">${journeys.map(journey => journeyRow(journey, { year: true })).join('') || '<p class="empty">Nenhuma viagem aqui.</p>'}</div>`;
    rank.innerHTML = '';
    return;
  }
  summary.innerHTML = '';
  const levels = { states: ['regions', 'region', 'estado visitado', 'estados visitados'], cities: ['cities', 'city', 'cidade visitada', 'cidades visitadas'], countries: ['countries', 'country', 'país visitado', 'países visitados'] };
  const [collection, kind, one, many] = levels[state.mapDetail], items = new Map();
  collections[collection].forEach((item, key) => items.set(key, { key, label: item.label, value: item.trips.length, plans: 0 }));
  planned[collection].forEach((item, key) => items.set(key, { key, label: item.label, value: 0, ...items.get(key), plans: item.plans.length }));
  const list = [...items.values()].sort((a, b) => b.value - a.value || b.plans - a.plans || a.label.localeCompare(b.label, 'pt-BR')), max = Math.max(...list.map(item => item.value), 1);
  rank.innerHTML = `<h2>${plural(list.filter(item => item.value).length, one, many)}</h2><div class="ranks">${list.map(item => rankRow({ label: nameOf(kind, item.label), value: item.value, max, text: plural(item.value, 'viagem', 'viagens'), planned: item.plans, attrs: `onclick="focusMapSelection('${kind}', decodeURIComponent('${encodeURIComponent(item.key)}'))"` })).join('') || '<p class="empty">Nenhuma viagem registrada.</p>'}</div>`;
}
