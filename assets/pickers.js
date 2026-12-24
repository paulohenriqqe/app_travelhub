/* One sheet for every choice: full screen on the phone, centered on the computer. The list is the only thing that scrolls. */
const Sheet = (() => {
  let dialog, session;
  const find = selector => dialog.querySelector(selector);
  function build() {
    dialog = document.createElement('dialog');
    dialog.className = 'th-sheet';
    dialog.setAttribute('aria-labelledby', 'th-sheet-title');
    dialog.innerHTML = `<form method="dialog" class="th-sheet-box">
      <header class="th-sheet-head"><h2 id="th-sheet-title"></h2><button type="button" class="th-icon" data-sheet-close aria-label="Fechar"><i data-lucide="x"></i></button></header>
      <div class="th-sheet-search"><i data-lucide="search" aria-hidden="true"></i><input type="text" id="th-sheet-input" autocomplete="off" autocorrect="off" spellcheck="false" enterkeyhint="done" role="combobox" aria-expanded="true" aria-controls="th-sheet-list"><button type="button" class="th-icon" data-sheet-clear aria-label="Apagar busca" hidden><i data-lucide="x"></i></button></div>
      <div class="th-sheet-extra"></div>
      <div class="th-sheet-list" id="th-sheet-list"></div>
      <footer class="th-sheet-foot"><p class="th-sheet-note" role="status"></p><button type="button" class="primary-action" data-sheet-done>Concluir</button></footer>
    </form>`;
    document.body.appendChild(dialog);
    const input = find('#th-sheet-input');
    input.addEventListener('input', () => { sync(); session.render(input.value); });
    input.addEventListener('keydown', event => {
      if (event.key === 'Enter') { event.preventDefault(); if (!event.isComposing) session.enter?.(input.value); }
      if (event.key === 'ArrowDown') { event.preventDefault(); find('.th-sheet-list button')?.focus(); }
    });
    find('.th-sheet-list').addEventListener('keydown', event => {
      if (!['ArrowDown', 'ArrowUp'].includes(event.key)) return;
      event.preventDefault();
      const buttons = [...dialog.querySelectorAll('.th-sheet-list button')];
      const next = buttons.indexOf(document.activeElement) + (event.key === 'ArrowDown' ? 1 : -1);
      (next < 0 ? input : buttons[Math.min(next, buttons.length - 1)]).focus();
    });
    dialog.addEventListener('click', event => {
      if (event.target === dialog || event.target.closest('[data-sheet-close]')) { dialog.close(); return; }
      if (event.target.closest('[data-sheet-clear]')) { query(''); input.focus(); return; }
      if (event.target.closest('[data-sheet-done]')) { if (session.done?.(input.value) !== false) dialog.close(); return; }
      const target = event.target.closest('[data-pick]');
      if (target) session.pick(target.dataset.pick, target.dataset.value ?? '', input.value);
    });
    dialog.addEventListener('close', () => { const ended = session; session = null; document.documentElement.classList.remove('th-sheet-open'); ended?.closed?.(); ended?.trigger?.isConnected && ended.trigger.focus({ preventScroll: true }); });
    // iOS keeps the page height when the keyboard opens; follow the visible area instead.
    const fit = () => { const view = window.visualViewport; if (view) { dialog.style.setProperty('--sheet-height', `${view.height}px`); dialog.style.setProperty('--sheet-top', `${view.offsetTop}px`); } };
    window.visualViewport?.addEventListener('resize', fit);
    window.visualViewport?.addEventListener('scroll', fit);
    fit();
  }
  function sync() { find('[data-sheet-clear]').hidden = !find('#th-sheet-input').value; }
  function query(value) { find('#th-sheet-input').value = value; sync(); session.render(value); }
  return {
    open(options) {
      if (!dialog) build();
      session = options;
      find('#th-sheet-title').textContent = options.title;
      find('#th-sheet-input').placeholder = options.placeholder;
      find('#th-sheet-input').setAttribute('aria-label', options.placeholder);
      find('.th-sheet-extra').innerHTML = '';
      find('.th-sheet-note').textContent = '';
      find('.th-sheet-foot').hidden = options.footer === false;
      document.documentElement.classList.add('th-sheet-open');
      dialog.showModal();
      query('');
      refreshIcons();
      find('#th-sheet-input').focus();
    },
    list(html) { const list = find('.th-sheet-list'); list.innerHTML = html; list.scrollTop = 0; refreshIcons(); },
    extra(html) { find('.th-sheet-extra').innerHTML = html; refreshIcons(); },
    note(text) { find('.th-sheet-note').textContent = text; },
    title(text, placeholder) { find('#th-sheet-title').textContent = text; find('#th-sheet-input').placeholder = placeholder; },
    query, focus() { find('#th-sheet-input').focus(); }, close() { dialog.close(); }, isOpen: () => Boolean(session)
  };
})();

const sheetRow = ({ pick, value = '', title, detail = '', side = '', icon = '', className = '', selected }) => `<button type="button" class="th-row ${className}" data-pick="${pick}" data-value="${escapeHtml(String(value))}"${selected === undefined ? '' : ` aria-pressed="${selected}"`}>${icon ? `<i data-lucide="${icon}" aria-hidden="true"></i>` : ''}<span class="th-row-text"><strong>${escapeHtml(title)}</strong>${detail ? `<small>${escapeHtml(detail)}</small>` : ''}</span>${side ? `<span class="th-row-side">${escapeHtml(side)}</span>` : ''}</button>`;

/* Cities of the whole world, by their Portuguese name, without choosing a country first. */
const CityPicker = (() => {
  const shards = new Map();
  let country = '', step = 'city', manual = '', rows = [], run = 0, options;
  const countryName = iso => state.places.byIso2?.[iso]?.displayName || countryDisplayNamesPt?.of(iso) || iso;
  const visitedStops = () => {
    const unique = new Map();
    Journeys.records().slice().sort((a, b) => b.startDate.localeCompare(a.startDate)).forEach(j => j.locations.forEach(stop => {
      const iso = getPlaceCountryCode(stop.country), id = `${iso}|${cityKey(stop.city)}`;
      if (iso && !unique.has(id)) unique.set(id, { iso, city: stop.city, region: stop.region, lat: stop.lat, lng: stop.lng, via: '' });
    }));
    return unique;
  };
  async function loadShard(prefix) {
    if (!shards.has(prefix)) shards.set(prefix, fetch(withCacheBust(`assets/data/cities/${prefix}.json`))
      .then(response => { if (response.status === 404) return {}; if (!response.ok) throw new Error('offline'); return response.json(); }));
    try { return await shards.get(prefix); } catch { shards.delete(prefix); return null; }
  }
  const place = row => [row.via, cityKey(row.region) === cityKey(row.city) || (row.known && row.iso !== 'BR') ? '' : row.region, row.iso === 'BR' ? 'Brasil' : countryName(row.iso)].filter(Boolean).join(' · ');
  const known = new Set(CITIES_PT.map(row => `${row[0]}|${cityKey(row[1])}|${row[2]}`));
  const cityRows = list => list.map((row, index) => sheetRow({ pick: 'city', value: index, title: row.city, detail: place({ ...row, known: known.has(`${row.iso}|${cityKey(row.city)}|${row.region}`) }) })).join('');
  const countryButton = () => `<button type="button" class="th-filter" data-pick="${country ? 'any-country' : 'countries'}">${country ? `${escapeHtml(countryName(country))} <i data-lucide="x"></i>` : 'Todos os países <i data-lucide="chevron-down"></i>'}</button>`;

  async function renderCities(query) {
    const current = ++run, visited = visitedStops(), wanted = cityKey(query);
    Sheet.extra(countryButton());
    if (!wanted && !country) {
      const recent = [...visited.values()].slice(0, 5);
      const popular = CITIES_PT.filter(row => row[7] < 2 && ['BR', 'PT', 'IT', 'FR', 'ES', 'AR', 'US', 'GB'].includes(row[0])).map(([iso, city, region, lat, lng]) => ({ iso, city, region, lat, lng, via: '' }));
      rows = [...recent, ...popular.filter(row => !visited.has(`${row.iso}|${cityKey(row.city)}`))].slice(0, 14);
      Sheet.list(cityRows(rows));
      return;
    }
    const base = { curated: CITIES_PT, country, visited: new Set(visited.keys()) };
    const show = (extra, loading) => {
      rows = rankCities(query, { ...base, ...extra });
      const fallback = wanted.length > 1 && !loading ? sheetRow({ pick: 'manual', value: query.trim(), title: `Usar “${query.trim()}”`, detail: 'Não está na lista', icon: 'plus', className: 'th-create' }) : '';
      Sheet.list(cityRows(rows) + (loading && !rows.length ? '<p class="th-empty">Procurando…</p>' : '') + (loading === null ? '<p class="th-empty">Sem conexão com a lista completa.</p>' : '') + (rows.some(row => cityKey(row.city) === wanted) ? '' : fallback));
    };
    show({}, true);
    const extra = country ? { countryRows: (await loadCountryCities(countryName(country)))?.states } : wanted.length > 1 ? { shard: await loadShard(wanted.slice(0, 2)) } : {};
    if (current !== run || !Sheet.isOpen() || step !== 'city') return;
    show({ shard: extra.shard || {}, countryRows: extra.countryRows || null }, extra.shard === null ? null : false);
  }
  function renderCountries(query) {
    const wanted = cityKey(query), used = new Set([...visitedStops().values()].map(row => row.iso));
    Sheet.extra('');
    const list = (state.places.countries || []).filter(item => [item.displayName, item.name].some(name => cityKey(name).includes(wanted)))
      .sort((a, b) => Number(used.has(b.iso2)) - Number(used.has(a.iso2)) || Number(cityKey(b.displayName).startsWith(wanted)) - Number(cityKey(a.displayName).startsWith(wanted)) || a.displayName.localeCompare(b.displayName, 'pt-BR'));
    Sheet.list(list.map(item => sheetRow({ pick: 'country', value: item.iso2, title: item.displayName })).join('') || '<p class="th-empty">Nenhum país encontrado.</p>');
  }
  function renderStates(query) {
    const wanted = cityKey(query);
    Sheet.extra('');
    Sheet.list(state.ibgeUFs.filter(uf => cityKey(uf.sigla + uf.nome).includes(wanted)).map(uf => sheetRow({ pick: 'uf', value: uf.sigla, title: uf.nome, side: uf.sigla })).join(''));
  }
  const render = query => step === 'city' ? renderCities(query) : step === 'uf' ? renderStates(query) : renderCountries(query);
  function go(nextStep, title, placeholder, query = '') { step = nextStep; Sheet.title(title, placeholder); Sheet.query(query); Sheet.focus(); }
  function choose(row) {
    options.onPick({ country: countryName(row.iso), region: row.region || '', city: row.city, lat: row.lat ?? null, lng: row.lng ?? null });
    manual = '';
    if (!options.multiple) { Sheet.close(); return; }
    go('city', options.title, 'Cidade');
    Sheet.note(options.trail?.() || '');
  }
  return {
    open(config) {
      options = config; country = ''; step = 'city'; manual = '';
      Sheet.open({
        title: config.title, placeholder: 'Cidade', trigger: config.trigger, footer: Boolean(config.multiple), render, closed: config.closed,
        enter() { if (step === 'city' && rows.length) choose(rows[0]); },
        pick(action, value, query) {
          if (action === 'city') choose(rows[Number(value)]);
          if (action === 'countries') go('country', 'País', 'País');
          if (action === 'any-country') { country = ''; go('city', options.title, 'Cidade', query); }
          if (action === 'manual') { manual = value; if (country) this.pick('country', country); else go('country', `País de ${value}`, 'País'); }
          if (action === 'uf') choose({ iso: 'BR', city: manual, region: value });
          if (action === 'country') {
            if (!manual) { country = value; go('city', options.title, `Cidade em ${countryName(value)}`); return; }
            if (value === 'BR') go('uf', `Estado de ${manual}`, 'Estado'); else choose({ iso: value, city: manual, region: '' });
          }
        }
      });
      if (config.multiple) Sheet.note(config.trail?.() || '');
    }
  };
})();

/* People, tags and artists: tick as many as needed, one name per line. */
const NamePicker = (() => ({
  open({ title, one, listKey, field, selected, onChange, closed }) {
    let chosen = TravelHubModel.list(selected);
    const has = name => chosen.some(item => cityKey(item) === cityKey(name));
    const counts = new Map();
    Journeys.records().forEach(j => j[field].forEach(name => { const id = cityKey(name); counts.set(id, { name, count: (counts.get(id)?.count || 0) + 1 }); }));
    const everyone = () => TravelHubModel.list([...chosen, ...[...counts.values()].map(item => item.name), ...state.lists[listKey]])
      .map(name => ({ name, count: counts.get(cityKey(name))?.count || 0 }));
    const order = everyone().sort((a, b) => Number(has(b.name)) - Number(has(a.name)) || b.count - a.count || a.name.localeCompare(b.name, 'pt-BR')).map(item => cityKey(item.name));
    const position = name => { const index = order.indexOf(cityKey(name)); return index < 0 ? -1 : index; };
    const matches = query => { const wanted = cityKey(query); return everyone().filter(item => cityKey(item.name).includes(wanted)).sort((a, b) => position(a.name) - position(b.name)); };
    const missing = query => TravelHubModel.list(query).filter(name => !everyone().some(item => cityKey(item.name) === cityKey(name)));
    const update = () => { onChange([...chosen]); Sheet.note(chosen.length ? `${chosen.length} ${chosen.length === 1 ? 'selecionado' : 'selecionados'}` : ''); };
    const add = names => { names.forEach(name => { if (!has(name)) chosen.push(name); addToList(listKey, name); }); update(); };
    function render(query) {
      const fresh = missing(query);
      Sheet.list(matches(query).map(({ name, count }) => `<div class="th-choice">${sheetRow({ pick: 'toggle', value: name, title: name, icon: has(name) ? 'check' : 'circle', side: count ? `${count} ${count === 1 ? 'viagem' : 'viagens'}` : '', selected: has(name) })}${!count && !has(name) ? `<button type="button" class="th-icon" data-pick="forget" data-value="${escapeHtml(name)}" aria-label="Remover ${escapeHtml(name)} das sugestões"><i data-lucide="trash-2"></i></button>` : ''}</div>`).join('')
        + (fresh.length ? sheetRow({ pick: 'create', title: `Criar ${fresh.map(name => `“${name}”`).join(' e ')}`, icon: 'plus', className: 'th-create' }) : '')
        || `<p class="th-empty">Digite para criar ${one}.</p>`);
    }
    Sheet.open({
      title, placeholder: 'Buscar ou criar', closed, render,
      enter(query) {
        if (!query.trim()) { Sheet.close(); return; }
        const fresh = missing(query), first = matches(query)[0];
        const typed = TravelHubModel.list(query);
        if (typed.length === 1 && first && !(fresh.length && !cityKey(first.name).startsWith(cityKey(query)))) { if (!has(first.name)) chosen.push(first.name); update(); } else add(typed);
        Sheet.query('');
      },
      done(query) { if (query.trim() && !matches(query).length) add(TravelHubModel.list(query)); },
      pick(action, value, query) {
        if (action === 'toggle') { chosen = has(value) ? chosen.filter(name => cityKey(name) !== cityKey(value)) : [...chosen, value]; update(); if (query) { Sheet.query(''); Sheet.focus(); } else { const top = document.querySelector('.th-sheet-list').scrollTop; render(''); document.querySelector('.th-sheet-list').scrollTop = top; } }
        if (action === 'create') { add(TravelHubModel.list(query)); Sheet.query(''); Sheet.focus(); }
        if (action === 'forget') { removeFromList(listKey, value); render(query); }
      }
    });
    update();
  }
}))();
