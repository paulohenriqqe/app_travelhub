/* The year as a wall calendar: moments painted on their days and holidays in red, with their names under each month. It only shows. */
const Calendar = (() => {
  const months = Array.from({ length: 12 }, (_, month) => new Intl.DateTimeFormat('pt-BR', { month: 'long', timeZone: 'UTC' }).format(new Date(Date.UTC(2000, month)))).map(name => name[0].toUpperCase() + name.slice(1));
  const root = () => document.getElementById('view-calendar');
  let year = 0;
  const last = journey => journey.endDate || journey.startDate;
  const during = (start, end) => Journeys.records().filter(journey => journey.status !== 'cancelada' && journey.startDate && journey.startDate <= end && last(journey) >= start).sort((a, b) => a.startDate.localeCompare(b.startDate));
  const open = journey => `data-journey-action="detail" data-id="${escapeHtml(journey.id)}"`;
  function dayMarkup(day, moments, holidays, today) {
    const moment = moments.find(item => item.startDate <= day && last(item) >= day), holiday = holidays.find(item => item.date <= day && item.end >= day);
    const classes = ['day', moment ? (moment.status === 'concluida' ? 'done' : 'soon') : '', moment?.startDate === day ? 'first' : '', moment && last(moment) === day ? 'last' : '', holiday ? 'holiday' : '', day === today ? 'today' : ''].filter(Boolean).join(' ');
    const about = [moment?.name, holiday?.name].filter(Boolean).join(', '), number = Number(day.slice(8));
    // Only a day with a moment does something: it opens the moment.
    return moment ? `<button type="button" class="${classes}" ${open(moment)} title="${escapeHtml(about)}" aria-label="${number}, ${escapeHtml(about)}">${number}</button>` : `<span class="${classes}"${about ? ` title="${escapeHtml(about)}"` : ''}>${number}</span>`;
  }
  function monthMarkup(month, today) {
    const first = `${year}-${String(month + 1).padStart(2, '0')}-01`, count = new Date(Date.UTC(year, month + 1, 0)).getUTCDate(), end = Holidays.shift(first, count - 1);
    const moments = during(first, end), holidays = Holidays.of(year).filter(item => item.date <= end && item.end >= first), days = (from, to) => from === to ? Number(from.slice(8)) : `${Number(from.slice(8))} a ${Number(to.slice(8))}`;
    const clip = (from, to) => days(from < first ? first : from, to > end ? end : to);
    const notes = [...moments.map(item => [item.startDate, `<button type="button" class="${item.status === 'concluida' ? 'done' : 'soon'}" ${open(item)}><b>${clip(item.startDate, last(item))}</b><span>${escapeHtml(item.name)}</span></button>`]),
      ...holidays.map(item => [item.date, `<p><b>${clip(item.date, item.end)}</b><span>${escapeHtml(item.name)}</span></p>`])].sort((a, b) => a[0].localeCompare(b[0])).map(note => note[1]).join('');
    return `<section class="month" id="month-${month}"><h3>${months[month]}</h3><div class="week" aria-hidden="true">${['S', 'T', 'Q', 'Q', 'S', 'S', 'D'].map(letter => `<span>${letter}</span>`).join('')}</div>
      <div class="days">${'<span></span>'.repeat((Holidays.weekday(first) + 6) % 7)}${Array.from({ length: count }, (_, index) => dayMarkup(Holidays.shift(first, index), moments, holidays, today)).join('')}</div>
      <div class="month-notes">${notes}</div></section>`;
  }
  function render() {
    if (!root()) return;
    const today = Journeys.today();
    year ||= Number(today.slice(0, 4));
    const scroll = root().querySelector('.calendar-year')?.scrollTop || 0;
    root().innerHTML = `<section class="panel calendar-year"><header><button type="button" class="icon-button" data-calendar="-1" aria-label="Ano anterior">${icon('chevron-left')}</button><h2>${year}</h2><button type="button" class="icon-button" data-calendar="1" aria-label="Próximo ano">${icon('chevron-right')}</button>
      <div class="legend"><span><i class="many"></i>Já fui</span><span><i class="planned"></i>Vou</span><span class="is-holiday">Feriado</span></div></header>
      <div class="months">${months.map((_, month) => monthMarkup(month, today)).join('')}</div></section>`;
    refreshIcons();
    root().querySelector('.calendar-year').scrollTop = scroll;
  }
  const scrollers = () => [root().querySelector('.calendar-year'), document.querySelector('.content')];
  /* The current month in sight when the page opens. */
  function reveal(month) {
    const box = document.getElementById(`month-${month}`).getBoundingClientRect(), scroller = scrollers().find(node => ['auto', 'scroll'].includes(getComputedStyle(node).overflowY));
    const area = scroller.getBoundingClientRect(), head = root().querySelector('.calendar-year header').offsetHeight + 12;
    if (box.bottom > area.bottom) scroller.scrollTop += box.top - area.top - head;
  }
  document.addEventListener('click', event => {
    const target = event.target.closest('[data-calendar]');
    if (!target) return;
    const step = target.dataset.calendar;
    year += Number(step); render(); scrollers().forEach(node => { node.scrollTop = 0; });
    root().querySelector(`[data-calendar="${step}"]`).focus({ preventScroll: true });
  });
  return { render, open() { const today = Journeys.today(); render(); if (year === Number(today.slice(0, 4))) reveal(Number(today.slice(5, 7)) - 1); } };
})();
