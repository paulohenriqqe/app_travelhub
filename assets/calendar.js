/* The year as a wall calendar: moments painted on their days, holidays in red with their names under the month.
   Touching a painted day tells which moment it is; sliding sideways changes the year. */
const Calendar = (() => {
  const months = Array.from({ length: 12 }, (_, month) => new Intl.DateTimeFormat('pt-BR', { month: 'long', timeZone: 'UTC' }).format(new Date(Date.UTC(2000, month)))).map(name => name[0].toUpperCase() + name.slice(1));
  const root = () => document.getElementById('view-calendar');
  let year = 0, chosen = '';
  const last = journey => journey.endDate || journey.startDate;
  const during = (start, end) => Journeys.records().filter(journey => journey.status !== 'cancelada' && journey.startDate && journey.startDate <= end && last(journey) >= start).sort((a, b) => a.startDate.localeCompare(b.startDate));
  const on = (moments, day) => moments.filter(item => item.startDate <= day && last(item) >= day);
  function dayMarkup(day, moments, holidays, today) {
    const moment = on(moments, day)[0], holiday = holidays.find(item => item.date <= day && item.end >= day);
    const classes = ['day', moment ? (moment.status === 'concluida' ? 'done' : 'soon') : '', moment?.startDate === day ? 'first' : '', moment && last(moment) === day ? 'last' : '', holiday ? 'holiday' : '', day === today ? 'today' : '', day === chosen ? 'chosen' : ''].filter(Boolean).join(' ');
    const about = [moment?.name, holiday?.name].filter(Boolean).join(', '), number = Number(day.slice(8));
    return moment ? `<button type="button" class="${classes}" data-calendar-day="${day}" aria-expanded="${day === chosen}" title="${escapeHtml(about)}" aria-label="${number}, ${escapeHtml(about)}">${number}</button>` : `<span class="${classes}"${about ? ` title="${escapeHtml(about)}"` : ''}>${number}</span>`;
  }
  function monthMarkup(month, today) {
    const first = `${year}-${String(month + 1).padStart(2, '0')}-01`, count = new Date(Date.UTC(year, month + 1, 0)).getUTCDate(), end = Holidays.shift(first, count - 1);
    const moments = during(first, end), holidays = Holidays.of(year).filter(item => item.date <= end && item.end >= first), days = (from, to) => from === to ? Number(from.slice(8)) : `${Number(from.slice(8))} a ${Number(to.slice(8))}`;
    const clip = (from, to) => days(from < first ? first : from, to > end ? end : to);
    const notes = holidays.map(item => `<p><b>${clip(item.date, item.end)}</b> ${escapeHtml(item.name)}</p>`).join('');
    const about = chosen >= first && chosen <= end ? on(moments, chosen).map(item => journeyRow(item)).join('') : '';
    return `<section class="month" id="month-${month}"><h3>${months[month]}</h3><div class="week" aria-hidden="true">${['D', 'S', 'T', 'Q', 'Q', 'S', 'S'].map(letter => `<span>${letter}</span>`).join('')}</div>
      <div class="days">${'<span></span>'.repeat(Holidays.weekday(first))}${Array.from({ length: count }, (_, index) => dayMarkup(Holidays.shift(first, index), moments, holidays, today)).join('')}</div>
      ${about ? `<div class="month-about">${about}</div>` : ''}${notes ? `<div class="month-notes">${notes}</div>` : ''}</section>`;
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
    const box = document.getElementById(`month-${month}`).getBoundingClientRect(), page = scroller(), area = page.getBoundingClientRect(), head = root().querySelector('.calendar-year header').offsetHeight + 12;
    if (box.bottom > area.bottom) page.scrollTop += box.top - area.top - head;
  }
  const scroller = () => scrollers().find(node => ['auto', 'scroll'].includes(getComputedStyle(node).overflowY));
  /* Another year, with the same month still in sight. */
  function turn(step) {
    const area = scroller(), top = area.getBoundingClientRect().top + root().querySelector('.calendar-year header').offsetHeight;
    const month = [...root().querySelectorAll('.month')].find(node => node.getBoundingClientRect().bottom > top + 40), before = month?.getBoundingClientRect().top;
    year += step; chosen = ''; render();
    if (month && area.scrollTop) area.scrollTop += document.getElementById(month.id).getBoundingClientRect().top - before;
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) root().querySelector('.months').animate([{ transform: `translateX(${step * 56}px)`, opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 200, easing: 'ease-out' });
  }
  document.addEventListener('click', event => {
    const target = event.target.closest('[data-calendar]'), day = event.target.closest('[data-calendar-day]')?.dataset.calendarDay;
    if (target) { turn(Number(target.dataset.calendar)); root().querySelector(`[data-calendar="${target.dataset.calendar}"]`).focus({ preventScroll: true }); }
    if (!day) return;
    chosen = chosen === day ? '' : day; render();
    root().querySelector(`[data-calendar-day="${day}"]`).focus({ preventScroll: true });
    root().querySelector('.month-about')?.scrollIntoView({ block: 'nearest' });
  });
  /* The finger slides the year. The first pixels at the edge belong to the phone's own back gesture. */
  let slide = null, slid = 0;
  const sheet = () => root().querySelector('.months');
  document.addEventListener('pointerdown', event => { slide = event.pointerType !== 'mouse' && event.isPrimary && event.clientX > 24 && event.target.closest('.calendar-year') ? { x: event.clientX, y: event.clientY, on: false } : null; });
  document.addEventListener('pointermove', event => {
    if (!slide || !event.isPrimary) return;
    const x = event.clientX - slide.x, y = Math.abs(event.clientY - slide.y);
    if (!slide.on) { if (y > 10 && y >= Math.abs(x)) { slide = null; return; } if (Math.abs(x) < 12) return; slide.on = true; }
    sheet().style.transform = `translateX(${x}px)`;
  });
  const drop = event => {
    if (!slide || !event.isPrimary) return;
    const { on: moved, x } = slide, distance = event.clientX - x;
    slide = null;
    if (!moved) return;
    slid = event.timeStamp; sheet().style.transform = '';
    if (event.type === 'pointerup' && Math.abs(distance) > 60) turn(distance < 0 ? 1 : -1);
  };
  document.addEventListener('pointerup', drop);
  document.addEventListener('pointercancel', drop);
  // The end of a slide is not a touch on the day under the finger.
  document.addEventListener('click', event => { if (slid && event.timeStamp - slid < 400) { event.stopPropagation(); event.preventDefault(); } slid = 0; }, true);
  return { render, open() { const today = Journeys.today(); chosen = ''; render(); if (year === Number(today.slice(0, 4))) reveal(Number(today.slice(5, 7)) - 1); } };
})();
