/* Destinations as a visible route: order, days in each city and dates that follow each other. */
const RouteEditor = (() => {
  let root, opened = '', onChange = () => {}, pickPeriod = () => {};
  const byId = id => state.formPlanCities.find(stop => String(stop.id) === String(id));
  const period = () => [document.getElementById('plan-start').value, document.getElementById('plan-end').value];
  const dayMonth = iso => iso ? `${iso.slice(8, 10)}/${iso.slice(5, 7)}` : '';
  const range = (start, end) => !start ? '' : !end || end === start ? dayMonth(start) : start.slice(0, 7) === end.slice(0, 7) ? `${start.slice(8, 10)} a ${dayMonth(end)}` : `${dayMonth(start)} a ${dayMonth(end)}`;
  const days = count => `${count} ${count === 1 ? 'dia' : 'dias'}`;
  function setStops(stops, { chain = true } = {}) {
    state.formPlanCities = chain && (stops.length > 1 || stops.some(stop => stop.stopDateOverride)) ? JourneyRoute.chain(stops, period()[0]) : stops;
    render(); onChange();
  }
  /* The only city of a trip takes the whole trip: there is nothing to count. */
  function sameAsTrip(stop, stops) {
    const [start, end] = period();
    return stops.length === 1 && Boolean(start) && !stop.stopDateOverride && (!stop.destinationDays || stop.destinationDays === JourneyRoute.span(start, end));
  }
  function rowMarkup(stop, index, stops) {
    const [start, end] = period(), id = escapeHtml(String(stop.id)), single = stops.length === 1;
    const whole = single && start && !stop.stopDateOverride;
    const dates = whole ? '' : range(stop.stopStart, stop.stopEnd);
    const where = [isBrazilCountry(stop.country) ? stop.region : stop.country, dates].filter(Boolean).join(', ');
    const count = stop.destinationDays || (stop.stopStart && !whole ? JourneyRoute.daysOf(stop) : '');
    const placeholder = whole ? JourneyRoute.span(start, end) : '0';
    const isOpen = opened === String(stop.id);
    const tool = (action, label, icon = '', disabled = false) => `<button type="button" data-route="${action}" data-id="${id}"${disabled ? ' disabled' : ''}${icon ? ` aria-label="${label} ${escapeHtml(stop.city)}"` : ''}>${icon ? `<i data-lucide="${icon}" aria-hidden="true"></i>` : `<span>${label}</span>`}</button>`;
    return `<li class="stop">
      <button type="button" class="stop-line" data-route="open" data-id="${id}" aria-expanded="${isOpen}"><span class="row-text"><strong>${escapeHtml(stop.city || 'Cidade a definir')}</strong><small>${escapeHtml(where)}</small></span></button>
      ${sameAsTrip(stop, stops) ? `<span class="row-side">${days(placeholder)}</span>` : `<div class="stepper" role="group" aria-label="Dias em ${escapeHtml(stop.city)}"><button type="button" data-route="less" data-id="${id}" aria-label="Menos um dia"${count > 1 ? '' : ' disabled'}><i data-lucide="minus"></i></button><label><input type="text" inputmode="numeric" maxlength="3" data-route-days="${id}" value="${count}" placeholder="${placeholder}" aria-label="Dias"><span>${Number(count) === 1 ? 'dia' : 'dias'}</span></label><button type="button" data-route="more" data-id="${id}" aria-label="Mais um dia"><i data-lucide="plus"></i></button></div>`}
      ${isOpen ? `<div class="stop-tools">${single ? '' : tool('up', 'Subir', 'arrow-up', !index) + tool('down', 'Descer', 'arrow-down', index === stops.length - 1)}${tool('dates', 'Datas')}${tool('swap', 'Trocar')}${tool('remove', 'Remover', 'trash')}</div>` : ''}
    </li>`;
  }
  function balance(stops) {
    const [start, end] = period();
    if (!start || !stops.length) return '';
    if (stops.length === 1) {
      const whole = JourneyRoute.span(start, end), extra = (JourneyRoute.daysOf(stops[0]) || 0) - whole;
      return extra > 0 ? `<p class="notice over" role="status"><span>O período tem ${days(whole)}</span><button type="button" data-route="fit">Usar ${days(whole)}</button></p>` : '';
    }
    const { open, left, over, last } = JourneyRoute.summary(stops, start, end);
    if (over) return `<p class="notice over" role="status"><span>Passa ${days(over)}</span><button type="button" data-route="extend" data-id="${last}">Voltar em ${dayMonth(last)}</button></p>`;
    if (open && left >= open) return `<p class="notice" role="status"><span>${left === 1 ? 'Falta' : 'Faltam'} ${days(left)}</span><button type="button" data-route="share">Dividir</button></p>`;
    return '';
  }
  function render() {
    if (!root) return;
    const stops = state.formPlanCities, [start, end] = period(), several = stops.length > 1;
    const cap = (icon, date, text) => `<p class="road-end"><i data-lucide="${icon}" aria-hidden="true"></i><span>${date ? `<b>${dayMonth(date)}</b> ` : ''}${escapeHtml(text)}</span></p>`;
    const total = document.getElementById('route-total');
    if (total) total.textContent = several && start ? `${JourneyRoute.summary(stops, start, end).used} de ${days(JourneyRoute.span(start, end))}` : '';
    root.innerHTML = stops.length ? `<div>${several ? cap('plane-landing', start, `chega em ${stops[0].city}`) : ''}<ol class="road">${stops.map(rowMarkup).join('')}</ol>${several ? cap('plane-takeoff', end, `volta de ${stops.at(-1).city}`) : ''}</div>${balance(stops)}` : '';
    refreshIcons();
  }
  function add(location = {}) {
    if (location instanceof Event) { openPicker(location.currentTarget); return; }
    if (!location.city && !location.region) return;
    const id = ++planCityBlockCounter, first = state.formPlanCities[0];
    // A lone city spans the whole trip; with a second one its days are open again.
    if (state.formPlanCities.length === 1 && !first.stopDateOverride) Object.assign(first, { stopStart: '', stopEnd: '' });
    setStops([...state.formPlanCities, { id, ...buildLocationDraft({ ...location, stopId: location.stopId || crypto.randomUUID() }) }]);
  }
  function openPicker(trigger) {
    CityPicker.open({ title: 'Adicionar cidades', multiple: true, trigger, onPick: add, trail: () => { const names = state.formPlanCities.map(stop => stop.city); return names.length > 2 ? `${names.length} cidades, a última é ${names.at(-1)}` : names.join(' e '); } });
  }
  function changeDays(stop, value) {
    const count = Math.min(Math.max(Number.parseInt(value, 10) || 0, 0), 999) || null;
    if (stop.stopDateOverride && count) stop.stopEnd = JourneyRoute.shift(stop.stopStart, count - 1);
    else stop.stopDateOverride = false;
    stop.destinationDays = count;
    if (state.formPlanCities.length === 1 && !stop.stopDateOverride) { stop.stopStart = ''; stop.stopEnd = ''; }
    setStops(state.formPlanCities);
  }
  function act(action, id, trigger) {
    const stops = state.formPlanCities, index = stops.findIndex(stop => String(stop.id) === String(id)), stop = stops[index];
    const [start, end] = period();
    const refocus = name => root.querySelector(`[data-route="${name}"][data-id="${CSS.escape(String(id))}"]`)?.focus({ preventScroll: true });
    if (action === 'fit') { Object.assign(stops[0], { destinationDays: null, stopStart: '', stopEnd: '', stopDateOverride: false }); setStops(stops); }
    if (action === 'share') setStops(JourneyRoute.distribute(stops, start, end));
    if (action === 'extend') { document.getElementById('plan-end').value = id; setStops(stops); }
    if (!stop) return;
    if (action === 'open') { opened = opened === String(id) ? '' : String(id); render(); refocus('open'); }
    if (action === 'less' || action === 'more') {
      const current = JourneyRoute.daysOf(stop) || (stops.length === 1 && start ? JourneyRoute.span(start, end) : 0);
      changeDays(stop, current + (action === 'more' ? 1 : -1)); refocus(action);
    }
    if (action === 'up' || action === 'down') {
      const moved = stops.slice(), target = index + (action === 'up' ? -1 : 1);
      [moved[index], moved[target]] = [moved[target], moved[index]];
      setStops(moved.map(item => item === stop ? { ...item, stopDateOverride: false } : item)); refocus(action);
    }
    if (action === 'dates') pickPeriod(stop, trigger);
    if (action === 'swap') CityPicker.open({ title: `Trocar ${stop.city}`, trigger, onPick: location => { Object.assign(stop, location, { uf: isBrazilCountry(location.country) ? location.region : '' }); setStops(state.formPlanCities); } });
    if (action === 'remove') {
      opened = '';
      const rest = stops.filter(item => item !== stop);
      if (rest.length === 1 && !rest[0].stopDateOverride) Object.assign(rest[0], { destinationDays: null, stopStart: '', stopEnd: '' });
      setStops(rest);
      showToast(`${stop.city} saiu da rota.`, 'info', 'Destinos');
      document.getElementById('plan-add-city-btn')?.focus({ preventScroll: true });
    }
  }
  return {
    install(options) {
      root = document.getElementById('plan-city-blocks'); onChange = options.onChange; pickPeriod = options.pickPeriod;
      root.addEventListener('click', event => { const target = event.target.closest('[data-route]'); if (target) act(target.dataset.route, target.dataset.id, target); });
      root.addEventListener('focusin', event => { if (event.target.dataset.routeDays) event.target.select(); });
      root.addEventListener('change', event => { const id = event.target.dataset.routeDays; if (id) changeDays(byId(id), event.target.value); });
      root.addEventListener('keydown', event => { if (event.key === 'Enter' && event.target.dataset.routeDays) { event.preventDefault(); event.target.blur(); } });
      render();
    },
    /* Opening a trip must not change what is saved in it. */
    load(stops, start) {
      opened = ''; planCityBlockCounter = 0;
      state.formPlanCities = JourneyRoute.markFixedDates(stops.map(stop => ({ id: ++planCityBlockCounter, ...buildLocationDraft(stop) })), start);
      if (state.formPlanCities.length === 1) Object.assign(state.formPlanCities[0], { stopDateOverride: stops[0].stopDateOverride === true });
      render();
    },
    setDates(stop, start, end) {
      Object.assign(stop, start ? { stopStart: start, stopEnd: end, stopDateOverride: true, destinationDays: JourneyRoute.span(start, end) } : { stopStart: '', stopEnd: '', stopDateOverride: false, destinationDays: null });
      setStops(state.formPlanCities);
    },
    periodChanged() {
      const [start, end] = period(), stops = state.formPlanCities;
      if (stops.length === 1 && start && !stops[0].stopDateOverride && stops[0].destinationDays > JourneyRoute.span(start, end)) stops[0].destinationDays = null;
      setStops(stops);
    },
    add, render, range
  };
})();
