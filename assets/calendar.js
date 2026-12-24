/* The year at a glance: trips made, trips ahead, holidays and the breaks where a trip would fit. It only shows; nothing is saved here. */
const Calendar = (() => {
  const months = Array.from({ length: 12 }, (_, month) => new Intl.DateTimeFormat('pt-BR', { month: 'long', timeZone: 'UTC' }).format(new Date(Date.UTC(2000, month)))).map(name => name[0].toUpperCase() + name.slice(1));
  const spoken = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'full', timeZone: 'UTC' });
  const weekdayName = day => ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'][Holidays.weekday(day)];
  const shortDay = day => `${day.slice(8)}/${day.slice(5, 7)}`;
  const levelName = level => level.toLowerCase().replace(' de sp', ' de SP');
  const root = () => document.getElementById('view-calendar');
  let year = 0, chosen = null, tab = 'months';
  const last = journey => journey.endDate || journey.startDate;
  const during = (start, end) => Journeys.records().filter(journey => journey.status !== 'cancelada' && journey.startDate && journey.startDate <= end && last(journey) >= start);
  /* Breaks of three days or more around the holidays of a year, each one once. */
  function breaks(target) {
    const found = new Map();
    [target - 1, target, target + 1].flatMap(Holidays.of).forEach(holiday => {
      const stretch = Holidays.stretch(holiday.date);
      if (stretch.days < 3 || stretch.end < `${target}-01-01` || stretch.start > `${target}-12-31`) return;
      if (!found.has(stretch.start)) found.set(stretch.start, { ...stretch, holidays: [] });
      found.get(stretch.start).holidays.push(holiday);
    });
    return [...found.values()].sort((a, b) => a.start.localeCompare(b.start));
  }
  function dayMarkup(day, today, free) {
    const trip = during(day, day)[0], holiday = Holidays.on(day), rest = !trip && free.find(item => item.start <= day && item.end >= day);
    const start = trip ? trip.startDate : rest?.start, end = trip ? last(trip) : rest?.end;
    const classes = ['day', trip ? (trip.status === 'concluida' ? 'done' : 'soon') : rest ? 'free' : '', day === start ? 'first' : '', day === end ? 'last' : '',
      holiday ? (holiday.level === 'Facultativo' ? 'optional' : 'holiday') : '', day === today ? 'today' : '', chosen && day >= chosen.start && day <= chosen.end ? 'chosen' : '', chosen?.start === day ? 'from' : '', chosen?.end === day ? 'to' : ''].filter(Boolean).join(' ');
    const about = [trip?.name, holiday?.name].filter(Boolean).join(', ');
    return `<button type="button" class="${classes}" data-day="${day}" aria-label="${escapeHtml([spoken.format(new Date(`${day}T00:00:00Z`)), about].filter(Boolean).join(', '))}"${about ? ` title="${escapeHtml(about)}"` : ''}>${Number(day.slice(8))}</button>`;
  }
  function monthMarkup(month, today, free) {
    const first = `${year}-${String(month + 1).padStart(2, '0')}-01`, count = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
    return `<section class="month" id="month-${month}"><h3>${months[month]}</h3><div class="week" aria-hidden="true">${['S', 'T', 'Q', 'Q', 'S', 'S', 'D'].map(letter => `<span>${letter}</span>`).join('')}</div><div class="days">${'<span></span>'.repeat((Holidays.weekday(first) + 6) % 7)}${Array.from({ length: count }, (_, index) => dayMarkup(Holidays.shift(first, index), today, free)).join('')}</div></section>`;
  }
  function chosenMarkup() {
    const { start, end } = chosen, trips = during(start, end), days = JourneyRoute.span(start, end);
    const holidays = [...new Set([start, end].map(day => Number(day.slice(0, 4))))].flatMap(Holidays.of).filter(item => item.date >= start && item.date <= end);
    return `<section class="chosen-card">${heading('calendar-days', start === end ? `${shortDay(start)}, ${weekdayName(start)}` : shortPeriod(start, end), `<button type="button" class="icon-button" data-calendar="close" aria-label="Fechar">${icon('x')}</button>`)}
      ${days > 1 && !trips.length ? `<p>${plural(days, 'dia', 'dias')} de folga${chosen.bridge ? `, emendando ${weekdayName(chosen.bridge)}` : ''}</p>` : ''}
      ${holidays.map(item => `<p class="holiday-line">${icon('calendar-heart')}<span>${escapeHtml(item.name)}, ${shortDay(item.date)}</span></p>`).join('')}
      ${trips.length ? `<div class="rows">${trips.map(journey => journeyRow(journey, { year: true })).join('')}</div>` : holidays.length ? '' : '<p class="note">Nenhuma viagem neste dia.</p>'}</section>`;
  }
  function breakRow(item) {
    const trip = during(item.start, item.end)[0], names = [...new Set(item.holidays.map(holiday => holiday.name))], main = item.holidays[0];
    const detail = [shortPeriod(item.start, item.end), trip ? trip.name : item.bridge ? `emendando ${weekdayName(item.bridge)}` : '', trip || main.level === 'Nacional' ? '' : levelName(main.level)].filter(Boolean).join(', ');
    return listRow({ title: names[0] === 'Carnaval' ? 'Carnaval' : names.join(' e '), detail, side: `${item.days} dias`, mark: tile(trip ? icon(tripIcon(trip)) : `<b>${main.date.slice(8)}</b>`, trip ? (trip.status === 'concluida' ? '' : 'soon') : 'holiday'), attrs: `data-calendar="show" data-start="${item.start}" data-end="${item.end}" data-bridge="${item.bridge}"` });
  }
  const holidayRow = item => listRow({ title: item.name, detail: [`${weekdayName(item.date)}, ${shortDay(item.date)}`, item.level === 'Nacional' ? '' : levelName(item.level)].filter(Boolean).join(', '), mark: tile(`<b>${item.date.slice(8)}</b>`, 'quiet'), attrs: `data-calendar="show" data-start="${item.date}" data-end="${item.date}"` });
  function render() {
    if (!root()) return;
    const today = Journeys.today();
    year ||= Number(today.slice(0, 4));
    const now = year === Number(today.slice(0, 4)), free = breaks(year), scroll = root().querySelector('.calendar-side')?.scrollTop || 0;
    const ahead = free.filter(item => !now || item.end >= today), single = Holidays.of(year).filter(item => (!now || item.date >= today) && !free.some(rest => rest.start <= item.date && rest.end >= item.date));
    root().innerHTML = `<div class="calendar-page" data-tab="${tab}">
      <div class="segmented calendar-tabs" role="group" aria-label="Parte do calendário">${[['months', 'calendar-days', 'Meses'], ['holidays', 'calendar-heart', 'Feriados']].map(([value, name, text]) => `<button type="button" data-calendar="tab" data-value="${value}" class="${value === tab ? 'active' : ''}" aria-pressed="${value === tab}">${icon(name)}${text}</button>`).join('')}</div>
      <section class="panel calendar-year"><header><button type="button" class="icon-button" data-calendar="year" data-value="-1" aria-label="Ano anterior">${icon('chevron-left')}</button><h2>${year}</h2><button type="button" class="icon-button" data-calendar="year" data-value="1" aria-label="Próximo ano">${icon('chevron-right')}</button>
        <div class="legend"><span><i class="many"></i>Já fui</span><span><i class="planned"></i>Vou</span><span><i class="free"></i>Dá para viajar</span><span><i class="holiday"></i>Feriado</span></div></header>
        <div class="months">${months.map((_, month) => monthMarkup(month, today, free)).join('')}</div></section>
      <aside class="panel calendar-side">${chosen ? chosenMarkup() : ''}
        <section class="side-holidays">${heading('calendar-heart', now ? 'Próximas folgas' : `Folgas de ${year}`)}<div class="rows">${ahead.map(breakRow).join('') || '<p class="empty">Não há mais feriados prolongados neste ano.</p>'}</div></section>
        ${single.length ? `<section class="side-holidays">${heading('calendar', 'Outros feriados')}<div class="rows">${single.map(holidayRow).join('')}</div></section>` : ''}
      </aside></div>`;
    refreshIcons();
    root().querySelector('.calendar-side').scrollTop = chosen ? 0 : scroll;
    if (chosen) uncover(chosen.end);
  }
  /* On the phone the card opens over the months; the chosen day stays in sight. */
  function uncover(day) {
    const box = root().querySelector(`[data-day="${day}"]`)?.getBoundingClientRect(), side = root().querySelector('.calendar-side');
    if (!box || getComputedStyle(side).position !== 'sticky') return;
    const hidden = box.bottom + 12 - side.getBoundingClientRect().top;
    if (hidden > 0) document.querySelector('.content').scrollTop += hidden;
  }
  function reveal(month) {
    const box = document.getElementById(`month-${month}`)?.getBoundingClientRect();
    const scroller = [root().querySelector('.calendar-year'), document.querySelector('.content')].find(node => ['auto', 'scroll'].includes(getComputedStyle(node).overflowY));
    if (!box || !scroller) return;
    const area = scroller.getBoundingClientRect(), head = root().querySelector('.calendar-year header').offsetHeight + 12;
    if (box.top < area.top + head || box.bottom > area.bottom) scroller.scrollTop += box.top - area.top - head;
  }
  function tap(day) {
    if (chosen && day >= chosen.start && day <= chosen.end) { chosen = null; render(); return; }
    const trip = during(day, day)[0], rest = breaks(year).find(item => item.start <= day && item.end >= day);
    chosen = trip ? { start: trip.startDate, end: last(trip) } : rest || { start: day, end: day };
    render();
  }
  document.addEventListener('click', event => {
    const day = event.target.closest('#view-calendar [data-day]');
    if (day) { const id = day.dataset.day; tap(id); root().querySelector(`[data-day="${id}"]`)?.focus({ preventScroll: true }); return; }
    const target = event.target.closest('[data-calendar]');
    if (!target) return;
    const { calendar: action, value, start, end, bridge } = target.dataset;
    if (action === 'tab') { tab = value; chosen = null; render(); document.querySelector('.content').scrollTop = 0; }
    if (action === 'year') { year += Number(value); chosen = null; render(); document.querySelector('.content').scrollTop = 0; root().querySelector(`[data-calendar="year"][data-value="${value}"]`).focus({ preventScroll: true }); }
    if (action === 'close') { chosen = null; render(); }
    if (action === 'show') { chosen = { start, end, bridge }; tab = 'months'; render(); reveal(Number((start.slice(0, 4) === String(year) ? start : end).slice(5, 7)) - 1); uncover(end); }
  });
  return {
    render,
    open() { const today = Journeys.today(); render(); if (year === Number(today.slice(0, 4)) && !chosen) reveal(Number(today.slice(5, 7)) - 1); }
  };
})();
