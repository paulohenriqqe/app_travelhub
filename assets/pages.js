/* Every screen is a page: the browser's back button and the phone's back gesture work, and #mapa, #momentos and #momento/id open directly (the old #viagens and #viagem/id too). */
const Pages = (() => {
  const names = { dashboard: '', journeys: 'momentos', map: 'mapa', calendar: 'calendario', trip: 'momento', 'journey-editor': 'editar' };
  const looks = { dashboard: ['Início', 'house'], journeys: ['Momentos', 'camera'], map: ['Mapa', 'map'], calendar: ['Calendário', 'calendar-days'], trip: ['Momento', 'route'] };
  const trail = [{ view: 'dashboard', id: '', scroll: 0 }];
  let at = 0, moving = false, ignore = 0, wanted = '';
  const scroller = () => document.querySelector('.content');
  const same = (a, b) => a && a.view === b.view && a.id === b.id;
  const address = page => location.pathname + location.search + (page.view === 'trip' ? `#momento/${encodeURIComponent(page.id)}` : names[page.view] ? `#${names[page.view]}` : '');
  function leave() { if (!moving) trail[at].scroll = scroller().scrollTop; }
  /* Called after a page is on the screen. */
  function arrive(view, id = '') {
    document.body.dataset.page = view;
    if (looks[view]) {
      // The page of a moment says its situation; its name is right below, on the cover.
      const moment = view === 'trip' && Journeys.find(id), title = moment ? `Momento ${{ planejada: 'planejado', concluida: 'concluído', cancelada: 'cancelado' }[moment.status]}` : looks[view][0];
      document.getElementById('page-title').innerHTML = view === 'dashboard' ? '<span class="on-computer">Início</span><span class="on-phone">TravelHub</span>' : title;
      document.title = view === 'dashboard' ? 'TravelHub' : `${moment ? moment.name : title}, TravelHub`;
      document.getElementById('page-icon').innerHTML = `<i data-lucide="${looks[view][1]}"></i>${view === 'dashboard' ? '<img src="assets/travelhub-favicon.svg?v=3" alt="">' : ''}`;
      Object.assign(document.getElementById('page-edit'), { hidden: !moment }).dataset.id = id;
      document.getElementById('page-back').hidden = view !== 'trip';
      refreshIcons();
    }
    document.querySelector('.nav-item[data-view="journeys"]').classList.toggle('active', view === 'journeys' || view === 'trip');
    if (moving) return;
    const page = { view, id, scroll: 0 };
    if (same(trail[at], page)) return;
    if (trail[at].view === 'journey-editor') {
      // The form is not a place to come back to.
      if (same(trail[at - 1], page)) { at -= 1; ignore += 1; history.back(); scroller().scrollTop = trail[at].scroll; return; }
      trail[at] = page; history.replaceState({ step: at }, '', address(page)); return;
    }
    at += 1; trail.length = at; trail.push(page);
    history.pushState({ step: at }, '', address(page));
  }
  function open(page) {
    moving = true;
    try {
      if (page.view === 'trip' && Journeys.find(page.id)) Journeys.detail(page.id);
      else switchView(page.view in looks && page.view !== 'trip' ? page.view : 'journeys');
    } finally { moving = false; }
    scroller().scrollTop = page.scroll;
  }
  function stay(step) { ignore += 1; history.go(at - step); }
  function moved(event) {
    if (ignore) { ignore -= 1; return; }
    const step = event.state?.step ?? 0, page = trail[step];
    if (!page) { read(); return; }
    // Back closes what is on top before it changes the page.
    const dialog = document.querySelector('dialog[open]');
    if (dialog) { dialog.close(); stay(step); return; }
    if (document.querySelector('.modal-overlay.open')) { closeModal(); stay(step); return; }
    if (Journeys.isEditing()) {
      moving = true;
      const closed = Journeys.closeEditor();
      moving = false;
      if (!closed) { stay(step); return; }
    } else leave();
    at = step; open(page);
  }
  function read() {
    const [name, id] = location.hash.slice(1).split('/');
    if (name === 'mapa') switchView('map');
    if (['momentos', 'viagens'].includes(name)) switchView('journeys');
    if (name === 'calendario') switchView('calendar');
    if (['momento', 'viagem'].includes(name) && id) { wanted = decodeURIComponent(id); loaded(); }
  }
  /* A trip opened by its address waits for the data. */
  function loaded() { if (wanted && Journeys.find(wanted)) { const id = wanted; wanted = ''; Journeys.detail(id); } }
  return {
    start() { const hash = location.hash; history.replaceState({ step: 0 }, '', location.pathname + location.search); window.addEventListener('popstate', moved); if (hash) { history.replaceState({ step: 0 }, '', location.pathname + location.search + hash); read(); } },
    leave, arrive, loaded,
    back() { if (at) history.back(); else switchView('journeys'); }
  };
})();
