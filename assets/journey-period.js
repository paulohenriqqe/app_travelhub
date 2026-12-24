/* Shared range picker for the trip and its optional stop dates. */
function formatJourneyPeriod(start, end) {
  const short = iso => iso.split('-').reverse().join('/');
  if (!start) return 'Escolher datas';
  return end && end !== start ? `${short(start)} a ${short(end)}` : short(start);
}
function createJourneyPeriodPicker() {
  const dialog = document.createElement('dialog');
  dialog.className = 'j-date-dialog';
  dialog.setAttribute('aria-labelledby', 'j-date-title');
  dialog.innerHTML = `<div class="j-date-header"><h2 id="j-date-title"></h2><button type="button" class="icon-button" data-date-close aria-label="Fechar calendário"><i data-lucide="x"></i></button></div>
    <div class="j-date-edges segmented"><button type="button" data-date-edge="start"></button><button type="button" data-date-edge="end"></button></div>
    <p class="j-date-hint" role="status"></p>
    <div class="j-date-nav"><button type="button" class="icon-button" data-date-shift="-1" aria-label="Mês anterior"><i data-lucide="chevron-left"></i></button><select aria-label="Mês"></select><select aria-label="Ano"></select><button type="button" class="icon-button" data-date-shift="1" aria-label="Próximo mês"><i data-lucide="chevron-right"></i></button></div>
    <div class="j-date-week" aria-hidden="true"><span>Seg</span><span>Ter</span><span>Qua</span><span>Qui</span><span>Sex</span><span>Sáb</span><span>Dom</span></div>
    <div class="j-date-grid" role="group" aria-label="Dias do mês"></div>
    <div class="j-date-actions"><button type="button" class="link" data-date-clear>Limpar datas</button><button type="button" class="button" data-date-apply>Aplicar datas</button></div>`;
  document.body.appendChild(dialog);
  const months = new Intl.DateTimeFormat('pt-BR', { month: 'long', timeZone: 'UTC' });
  const spokenDate = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'full', timeZone: 'UTC' });
  const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
  const find = selector => dialog.querySelector(selector);
  const dateAt = (year, month, day = 1) => {
    const date = new Date(0);
    date.setUTCFullYear(year, month, day);
    return date;
  };
  const iso = date => date.toISOString().slice(0, 10);
  const parse = value => new Date(`${value}T00:00:00Z`);
  const month = find('[aria-label="Mês"]');
  const year = find('[aria-label="Ano"]');
  month.replaceChildren(...Array.from({ length: 12 }, (_, i) => new Option(months.format(dateAt(2000, i)), i)));
  let range, config, activeEdge, view;

  function enabled(day) {
    return (!config.min || day >= config.min) && (!config.max || day <= config.max) && (activeEdge !== 'end' || day >= range.start);
  }
  function render(focusDay) {
    const selectedYear = view.getUTCFullYear(), selectedMonth = view.getUTCMonth();
    month.value = selectedMonth;
    const thisYear = Number(today.slice(0, 4));
    const minYear = Math.min(selectedYear, thisYear - 50), maxYear = Math.max(selectedYear, thisYear + 20);
    if (year.options[0]?.value !== String(minYear) || year.options[year.length - 1]?.value !== String(maxYear)) {
      year.replaceChildren(...Array.from({ length: maxYear - minYear + 1 }, (_, i) => new Option(minYear + i, minYear + i)));
    }
    year.value = selectedYear;
    for (const edge of ['start', 'end']) {
      const control = find(`[data-date-edge="${edge}"]`);
      const label = edge === 'start' ? config.startLabel : config.endLabel;
      control.textContent = range[edge] ? `${label} ${formatJourneyPeriod(range[edge])}` : label;
      control.setAttribute('aria-pressed', String(activeEdge === edge));
      control.classList.toggle('active', activeEdge === edge);
      control.disabled = edge === 'end' && !range.start;
    }
    find('.j-date-hint').textContent = activeEdge === 'start' ? config.startHint : config.endHint;
    find('[data-date-apply]').disabled = !range.start || !range.end;
    const grid = find('.j-date-grid');
    const padding = (view.getUTCDay() + 6) % 7;
    let days = '';
    for (let day = 1; day <= dateAt(selectedYear, selectedMonth + 1, 0).getUTCDate(); day++) {
      const date = dateAt(selectedYear, selectedMonth, day), value = iso(date);
      const selected = value === range.start || value === range.end;
      const inRange = range.start && range.end && value >= range.start && value <= range.end;
      days += `<button type="button" class="j-date-day${inRange ? ' in-range' : ''}" data-date="${value}" aria-label="${spokenDate.format(date)}" aria-pressed="${selected}"${value === today ? ' aria-current="date"' : ''}${enabled(value) ? '' : ' disabled'}>${day}</button>`;
    }
    grid.innerHTML = '<span aria-hidden="true"></span>'.repeat(padding) + days;
    const tabDay = grid.querySelector(`[data-date="${focusDay || range[activeEdge] || today}"]:not(:disabled)`) || grid.querySelector('button:not(:disabled)');
    grid.querySelectorAll('button').forEach(button => { button.tabIndex = button === tabDay ? 0 : -1; });
    if (focusDay) (tabDay || month).focus();
  }
  function move(date, focusDay) {
    view = dateAt(date.getUTCFullYear(), date.getUTCMonth());
    render(focusDay);
  }
  function submit(value) {
    dialog.close();
    config.apply(value);
  }
  dialog.addEventListener('click', event => {
    const button = event.target.closest('button');
    if (!button) return;
    if (button.hasAttribute('data-date-close')) dialog.close();
    if (button.hasAttribute('data-date-clear')) submit({ start: '', end: '' });
    if (button.hasAttribute('data-date-apply') && range.start && range.end) submit({ ...range });
    if (button.dataset.dateShift) move(dateAt(view.getUTCFullYear(), view.getUTCMonth() + Number(button.dataset.dateShift)));
    if (button.dataset.dateEdge) {
      activeEdge = button.dataset.dateEdge;
      if (range[activeEdge]) move(parse(range[activeEdge]));
      else render();
      find(`[data-date-edge="${activeEdge}"]`).focus();
    }
    if (!button.dataset.date) return;
    const day = button.dataset.date;
    if (activeEdge === 'start') {
      range = { start: day, end: '' };
      activeEdge = 'end';
      render(day);
    } else {
      range.end = day;
      render(day);
      find('[data-date-apply]').focus();
    }
  });
  for (const control of [month, year]) control.addEventListener('change', () => move(dateAt(Number(year.value), Number(month.value))));
  dialog.addEventListener('keydown', event => {
    const steps = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 };
    const start = event.target.dataset.date;
    const step = steps[event.key];
    if (!start || !step) return;
    event.preventDefault();
    const destination = parse(start);
    destination.setUTCDate(destination.getUTCDate() + step);
    if (enabled(iso(destination))) move(destination, iso(destination));
  });
  dialog.addEventListener('close', () => config?.trigger?.focus({ preventScroll: true }));
  return {
    open(options) {
      config = options;
      range = { start: options.start || '', end: options.end || '' };
      activeEdge = !range.end && range.start ? 'end' : 'start';
      find('#j-date-title').textContent = options.title;
      move(parse(range.start || options.min || today));
      dialog.showModal();
      refreshIcons();
      const firstDay = find('.j-date-grid button[tabindex="0"]');
      (firstDay || month).focus();
    }
  };
}
