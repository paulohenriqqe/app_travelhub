/* One canonical collection; legacy map/chart renderers receive read-only stop projections. */
const Journeys = (() => {
  let periodPicker;
  const M=TravelHubModel, labels={planejada:'Planejado',concluida:'Concluído',cancelada:'Cancelado'};
  let records=[], facetRecords=null, filter='', query='', year='', country='', tagFilter='', order='recent', tripId='', editor=null, editorReturnView='dashboard', busy=false, error='', loaded=false, itineraryReturn=false, writeSchema=null, loading=false, deferredProject=false, revision=0;
  const $=id=>document.getElementById(id), esc=value=>escapeHtml(value);
  const uuid=()=>crypto.randomUUID();
  const today=()=>new Intl.DateTimeFormat('en-CA',{timeZone:'America/Sao_Paulo',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
  const find=id=>records.find(j=>j.id===id || j.locations.some(l=>l.id===id));
  const button=(text,action,id='',kind='button outlined')=>`<button type="button" class="${kind}" data-journey-action="${action}" data-id="${esc(id)}">${text}</button>`;
  const notice=j=>M.situation(j,today());
  // A trip that has not started yet has nothing to conclude.
  const canFinish=j=>j.status==='planejada' && (!j.startDate || j.startDate<=today());
  function project(persist=true) {
    state.trips=records.filter(j=>j.status==='concluida').flatMap(j=>j.locations.map(l=>({
      ...l,id:l.id,recordId:l.id,journeyId:j.id,name:j.name,startDate:j.startDate,endDate:j.endDate,year:j.startDate.slice(0,4),
      tags:(l.tags || j.tags).filter(tag=>!l.connection || !M.isMark(tag)),artists:l.artists || j.artists,travelers:l.travelers || j.travelers,planId:'',origin:'manual',sourceLabel:'Momento concluído',
      destinationDays:M.destinationDays(j,l),hasConfirmedCoords:l.lat!==null && l.lng!==null,
      searchIndex:[j.name,l.city,l.region,l.country,...j.tags,...j.artists,...j.travelers].join(' ').toLowerCase()
    })));
    state.plans=records.map(j=>({...j, destination:j.name, ...(j.locations[0] || {}),id:j.id,name:j.name,startDate:j.startDate,endDate:j.endDate,locations:j.locations,status:{planejada:'planejado',concluida:'efetivado',cancelada:'cancelado'}[j.status],year:j.startDate.slice(0,4),hasConfirmedCoords:j.locations[0]?.lat!=null && j.locations[0]?.lng!=null}));
    populateListsFromTrips(state.trips);
    state.loaded.trips=true;state.loaded.plans=true;state.errors.trips='';state.errors.plans='';
    applyFilters(); render();if(state.activeView==='trip')renderTrip();if(state.activeView==='calendar')Calendar.render();Pages.loaded();
    if(persist)writeCachedJourneys({journeys:records});
  }
  async function request(command) {
    if(!writeSchema){
      try { acceptData(await loadApiJourneyData()); }
      catch { throw new Error('Não foi possível conectar à gravação. Seus dados continuam no formulário.'); }
    }
    if(!writeSchema)throw new Error('A integração está em modo de leitura. Seus dados continuam no formulário.');
    const body={...command,schemaVersion:writeSchema};
    try {return await send(body);}
    catch(error) {
      // Only an exact persisted receipt can confirm a save with a lost response.
      try {
        const data=body.schemaVersion===3 ? await loadApiJourneyData() : await loadPublishedJourneyData();
        const saved=confirmedJourneyFromReceipt(data,body,M);
        if(saved)return saved;
      }catch {}
      throw error;
    }
  }
  async function send(body) {
    const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),30000);
    const url=new URL(GOOGLE_SCRIPT_URL);
    url.searchParams.set('schemaVersion',String(body.schemaVersion));
    url.searchParams.set('t',String(Date.now()));
    try {
      let response;
      try {response=await fetch(url.href,{method:'POST',cache:'no-store',headers:{'Content-Type':'text/plain;charset=utf-8'},body:JSON.stringify(body),signal:controller.signal});}
      catch {throw new Error('Sem confirmação de gravação. Seus dados continuam no formulário. Tente novamente.');}
      let data;
      try {data=await response.json();} catch {throw new Error('Resposta inválida. A gravação não foi confirmada. Tente novamente.');}
      if(response.ok && data.ok===false){
        if(/atualize.*nova base/i.test(data.message || ''))writeSchema=null;
        throw new Error(data.message || 'A integração recusou a gravação.');
      }
      if(!response.ok || data.ok!==true || data.schemaVersion!==body.schemaVersion || data.requestId!==body.requestId || data.journey?.id!==body.payload.journey.id || !Number.isInteger(data.version) || data.journey.version!==data.version){
        throw new Error('A gravação não foi confirmada. Seus dados continuam no formulário. Tente novamente.');
      }
      return data.journey;
    } finally {clearTimeout(timer);}
  }
  const cityNames=createCityNames(CITIES_PT);
  /* A stop saved without its position takes the one of the city list, never a guess inside the state. */
  const cityPlaces=new Map(CITIES_PT.map(row=>[`${row[0]}|${cityKey(row[1])}|${row[0]==='BR'?row[2]:''}`,row]));
  function localize(j) { return {...j,locations:j.locations.map(stop=>{
    const iso=countryIso(stop.country),local=cityNames.localize(iso,stop),region=normalizeRegionValue(local.region,local.country);
    const known=local.lat===null && cityPlaces.get(`${iso}|${cityKey(local.city)}|${iso==='BR'?region:''}`);
    return {...local,region,...(known?{lat:known[3],lng:known[4]}:{})};
  })}; }
  function acceptData(data) {
    if(data.ok!==true || ![2,3].includes(data.schemaVersion) || !Array.isArray(data.journeys))throw new Error('Não foi possível carregar os momentos.');
    const ids=new Set();
    const incoming=data.journeys.map(raw=>{
      const {requests,lastRequestId,sourceRefs,...value}=raw,j=localize(M.normalize(value));
      if(ids.has(j.id))throw new Error('A base contém identificadores duplicados.');
      ids.add(j.id);return j;
    });
    if(Array.isArray(data.catalog))data.catalog.forEach(({list,name})=>{if(state.lists[list])addToList(list,name);});
    const next=mergeJourneyVersions(records,incoming),changed=!loaded || JSON.stringify(next)!==JSON.stringify(records);
    records=next;loaded=true;error='';
    if(data.source==='api')writeSchema=data.readOnly ? null : data.schemaVersion;
    document.body.classList.remove('journeys-loading');
    if(changed){if(editor || busy){deferredProject=true;}else project(!data.cached);}
    if(!data.cached){
      writeCachedJourneys({journeys:records});
      sync(writeSchema ? 'ok' : 'warning',writeSchema ? 'Atualizado' : 'Só leitura');
    }
  }
  /* Quiet when everything is fine; words appear only when there is something to know. */
  function sync(tone,text) { $('sync-pill').className=`sync ${tone}`;$('sync-text').textContent=text;$('sync-pill').title=tone==='ok'?'Atualizado. Toque para buscar novidades.':text; }
  async function load() {
    if(loading)return;
    loading=true;const current=++revision;
    if(!loaded){const cached=readCachedJourneys();if(cached){try{acceptData(cached);}catch{}}}
    error='';sync('loading',loaded?'Atualizando':'Carregando');
    render();
    if(!loaded)document.body.classList.add('journeys-loading');
    try {
      const data=await loadJourneyData({onUpdate:next=>{if(current===revision){try{acceptData(next);}catch{}}}});
      if(current===revision)acceptData(data);
    } catch(e) {
      error=loaded?'Sem conexão. Seus dados salvos continuam disponíveis.':'Não foi possível carregar os momentos. Tente novamente.';
      sync('warning',loaded?'Sem conexão':'Não carregou');render();if(!loaded)renderHomeSign();
      if(!loaded)showToast(error,'error');
    }finally{loading=false;document.body.classList.remove('journeys-loading');render();}
  }
  const statusNames = {"":"Todos","planejada":"Planejados","concluida":"Concluídos","cancelada":"Cancelados"};
  /* Yellow always means something still ahead or still to do. */
  function tag(j) {
    const now=today();
    if(j.status==='cancelada')return {tag:'cancelado',tone:'quiet'};
    if(j.status!=='planejada')return {};
    if(!j.startDate)return {tag:'sem data'};
    if(j.startDate>now){const n=JourneyRoute.span(now,j.startDate)-1;return {tag:n===1?'amanhã':`em ${n} dias`};}
    return {tag:(j.endDate || j.startDate)<now?'falta concluir':'agora'};
  }
  function show(filters={}) {
    filter=filters.status || '';year=filters.year || '';country='';tagFilter='';query='';order=filters.order || 'recent';
    $('j-search').value='';$('j-sort').value=order;facetRecords=null;
    render();switchView('journeys');
  }
  function tripWords(value) {
    return String(value).normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().match(/[\p{L}\p{N}]+/gu) || [];
  }
  function findVisibleJourneys(items, filters) {
    const { status, query, year, country, tag, order } = filters;
    const terms = tripWords(query);
    const byName = (a, b) => a.name.localeCompare(b.name, 'pt-BR', { sensitivity: 'base', numeric: true });
    return items.filter(journey => {
      if (status && journey.status !== status) return false;
      if (year && journey.startDate.slice(0, 4) !== year) return false;
      if (country && !journey.locations.some(stop => stop.country === country)) return false;
      if (tag && !journey.tags.includes(tag)) return false;
      if (!terms.length) return true;
      const fields = [journey.name, ...journey.locations.flatMap(stop => [stop.city, stop.region, stop.country]),
        ...journey.tags, ...journey.artists, ...journey.travelers];
      const words = tripWords(fields.join(' '));
      return terms.every(term => words.some(word => word.includes(term)));
    }).sort((a, b) => {
      if (order === 'name') return byName(a, b);
      if (order === 'longest') return (b.startDate && M.travelDays(b)) - (a.startDate && M.travelDays(a)) || byName(a, b);
      if (!a.startDate || !b.startDate) return Number(!a.startDate) - Number(!b.startDate) || byName(a, b);
      const dateOrder = order === 'oldest' ? a.startDate.localeCompare(b.startDate) : b.startDate.localeCompare(a.startDate);
      return dateOrder || byName(a, b);
    });
  }
  function updateJourneyFacets() {
    if (facetRecords === records) return;
    facetRecords = records;
    $('journeys-status').querySelectorAll('button').forEach(button => {
      const status = button.dataset.status;
      button.querySelector('small').textContent = status ? records.filter(journey => journey.status === status).length : records.length;
      if (status === 'cancelada') button.hidden = filter !== status && !records.some(journey => journey.status === status);
    });
    const unique = values => [...new Set(values.filter(Boolean))];
    const options = [
      ['j-year', 'Todos', unique(records.map(journey => journey.startDate.slice(0, 4))).sort().reverse(), year],
      ['j-country', 'Todos', unique(records.flatMap(journey => journey.locations.map(stop => stop.country))), country],
      ['j-tag', 'Todas', unique(records.flatMap(journey => journey.tags)), tagFilter]
    ];
    for (const [id, label, values, selected] of options) {
      if (id !== 'j-year') values.sort((a, b) => a.localeCompare(b, 'pt-BR'));
      const select = $(id);
      select.replaceChildren(new Option(label, ''), ...values.map(value => new Option(value, value)));
      select.value = values.includes(selected) ? selected : '';
    }
    year = $('j-year').value;
    country = $('j-country').value;
    tagFilter = $('j-tag').value;
  }
  function render() {
    if (!$('journeys-list')) return;
    updateJourneyFacets();
    $('journeys-status').querySelectorAll('button').forEach(button => {
      const selected = button.dataset.status === filter;
      button.classList.toggle('active', selected);
      button.setAttribute('aria-pressed', selected);
    });
    const advancedCount = [year, country, tagFilter].filter(Boolean).length;
    $('j-filter-count').textContent = advancedCount || '';
    const visible = findVisibleJourneys(records, { status: filter, query, year, country, tag: tagFilter, order });
    const narrowed = Boolean(query.trim() || advancedCount);
    $('j-count').textContent = narrowed && visible.length ? plural(visible.length, 'encontrado', 'encontrados') : '';
    $('j-clear').hidden = !narrowed || !visible.length;
    $('j-error').hidden = !error;
    $('j-error').textContent = error;
    // What is ahead comes first, the nearest on top; what has been lived follows, year by year.
    const ahead = order === 'recent' ? visible.filter(journey => journey.status === 'planejada').sort((a, b) => (a.startDate || '9').localeCompare(b.startDate || '9')) : [];
    const byYear = new Map();
    visible.filter(journey => !ahead.includes(journey)).forEach(journey => { const key = ['name', 'longest'].includes(order) ? '' : journey.startDate.slice(0, 4) || 'Sem data'; if (!byYear.has(key)) byYear.set(key, []); byYear.get(key).push(journey); });
    const note = items => { const days = items.reduce((sum, journey) => sum + (journey.startDate ? M.travelDays(journey) : 0), 0); return `<span class="note">${plural(items.length, 'momento', 'momentos')}${days ? `, ${plural(days, 'dia', 'dias')}` : ''}</span>`; };
    const group = (title, items, picture, full) => `<section class="shelf">${title ? heading(picture, title, note(items)) : ''}<div class="cards">${items.map(journey => momentCard(journey, { year: full === 'ahead' ? farAhead(journey) : full })).join('')}</div></section>`;
    const nothing = !loaded ? '<p>Carregando momentos…</p>' : narrowed ? `<p>Nada encontrado.</p>${button('Limpar busca e filtros', 'clear')}`
      : `<p>${filter ? `Nenhum momento ${labels[filter].toLowerCase()}.` : 'Nenhum momento ainda.'}</p>${filter === 'cancelada' ? '' : `<button type="button" class="button outlined" onclick="Journeys.open()">${icon('plus')}Novo momento</button>`}`;
    $('journeys-list').innerHTML = (ahead.length ? group('Vem aí', ahead, 'calendar-clock', 'ahead') : '') + [...byYear].map(([title, items]) => group(title, items, 'calendar', !title)).join('') || (!loaded && error ? '' : `<div class="empty-panel">${icon(narrowed ? 'search' : 'camera')}${nothing}</div>`);
    Cover.paint();
    refreshIcons();
  }
  function journeyListMarkup() {
    const pictures = {"":"list","planejada":"plane-takeoff","concluida":"circle-check","cancelada":"circle-x"};
    return `<div class="trips-page"><div class="finder">
      <label class="finder-search"><i data-lucide="search" aria-hidden="true"></i><span class="label">Buscar</span><input id="j-search" type="search" placeholder="Nome, cidade ou pessoa" aria-label="Buscar momentos"></label>
      <button id="j-filter-toggle" type="button" class="icon-button" aria-expanded="false" aria-controls="j-filter-fields" aria-label="Filtros"><i data-lucide="sliders-horizontal" aria-hidden="true"></i><span id="j-filter-count"></span></button>
      <div id="j-filter-fields" class="filter-fields">
        <label><span class="label">Ano</span><select id="j-year"></select></label><label><span class="label">País</span><select id="j-country"></select></label><label><span class="label">Tag</span><select id="j-tag"></select></label>
        <label><span class="label">Ordem</span><select id="j-sort"><option value="recent">Mais recentes</option><option value="oldest">Mais antigos</option><option value="longest">Mais longos</option><option value="name">Nome de A a Z</option></select></label>
      </div></div>
      <div class="list-tools"><div id="journeys-status" class="chips" role="group" aria-label="Situação do momento">${Object.entries(statusNames).map(([value, label]) => `<button type="button" data-status="${value}" aria-pressed="false"><i data-lucide="${pictures[value]}" aria-hidden="true"></i><span>${label}</span><small></small></button>`).join('')}</div>
      <div class="list-count"><p id="j-count" role="status"></p><button id="j-clear" type="button" class="link" data-journey-action="clear" hidden>Limpar filtros</button></div></div>
    <p id="j-error" class="error" role="alert" hidden></p><div id="journeys-list"></div></div>`;
  }
  const fact=(items,name,label)=>items.length?`<div class="row">${tile(icon(name))}<span class="row-text"><small>${label}</small><strong>${esc(items.join(', '))}</strong></span></div>`:'';
  /* A trip is a page of its own. */
  function detail(id) {
    const j=find(id);if(!j)return;
    closeModal();tripId=j.id;renderTrip();switchView('trip');
  }
  function renderTrip() {
    const j=find(tripId);if(!j)return;
    const planned=j.status==='planejada',finish=canFinish(j),mark=tag(j),several=j.locations.length>1,stays=M.stays(j),basis=j.dayBasis==='stops';
    const days=j.startDate?formatCountLabel(M.travelDays(j),basis?'dia registrado':'dia',basis?'dias registrados':'dias'):'';
    const stop=l=>{
      const n=M.destinationDays(j,l),region=isBrazilCountry(l.country)?stateName(l.region):l.region,place=[M.key(region)===M.key(l.city)?'':region,isBrazilCountry(l.country)?'':l.country].filter(Boolean);
      return `<li class="stop${l.connection?' via':''}"><span class="row-text"><strong>${esc(l.city)}</strong><small>${esc([place.at(-1),several && l.startDate?RouteEditor.range(l.startDate,l.endDate):''].filter(Boolean).join(', '))}</small></span><span class="row-side">${l.connection?'conexão':n==null?'':formatCountLabel(n,'dia','dias')}</span></li>`;
    };
    const missing=several && j.locations.some(l=>M.destinationDays(j,l)==null);
    const first=stays[0],people=`${fact(j.travelers,'users','Quem foi'.replace('foi',planned?'vai':'foi'))}${fact(j.artists,'mic-vocal','Artistas')}${fact(j.tags,'hash','Tags')}${j.itinerary?.notes?fact([j.itinerary.notes],'sticky-note','Anotações'):''}`;
    const act=(text,action,name,kind)=>button(`${icon(name)}${text}`,action,j.id,kind),only=!several && first;
    // Where it happens: the city, or the countries (the UFs when it is all in Brazil).
    const abroad=stays.some(l=>!isBrazilCountry(l.country)),places=[...new Set(stays.map(l=>abroad?l.country:stateName(l.region)).filter(Boolean))];
    const where=only?[first.city,isBrazilCountry(first.country)?stateName(first.region):first.country].filter((name,i,all)=>name && all.indexOf(name)===i).join(', '):places.join(', ');
    const count=countOf(j),cities=new Set(j.locations.map(l=>l.city)).size,number=(value,words,kind='')=>`<div class="${kind}"><b>${value}</b><span>${words}</span></div>`;
    const facts=[planned && count?number(...count,'on-phone'):'',j.startDate && M.travelDays(j)>1?number(M.travelDays(j),'dias'):'',cities>1?number(cities,'cidades'):'',places.length>1?number(places.length,abroad?'países':'UFs'):''].filter(Boolean);
    const late=(j.endDate || j.startDate)<today(),closing=finish && j.startDate,date=(text,iso)=>`<div><small>${text}</small><b>${iso?formatDateShort(iso):'A definir'}</b></div>`;
    const lead=closing?(late?'Já aconteceu?':'Já terminou?'):planned && count?`<b>${count[0]}</b> ${count[1]}`:mark.tag?mark.tag[0].toUpperCase()+mark.tag.slice(1):facts.length<2 && count?`<b>${count[0]}</b> ${count[1]}`:'';
    $('view-trip').innerHTML=`<div class="trip ${j.status}">
      <div class="trip-picture">${j.locations.some(l=>l.lat!==null && l.lng!==null)?`<div class="cover-map" data-cover="${esc(j.id)}" data-cover-names data-cover-below="28" aria-hidden="true"></div>`:`<span class="card-icon alone">${icon(tripIcon(j))}</span>`}</div>
      <button type="button" class="round trip-back" onclick="Pages.back()" aria-label="Voltar">${icon('arrow-left')}</button><button type="button" class="round trip-edit" data-journey-action="edit" data-id="${esc(j.id)}" aria-label="Editar momento">${icon('pencil')}</button>
      <header class="trip-head"><h2>${esc(j.name)}</h2>${where?`<p>${esc(where)}</p>`:''}</header>
      ${facts.length>1?`<div class="trip-facts">${facts.join('')}</div>`:''}
      <aside class="trip-box">${lead?`<p class="trip-lead${closing?' ask':''}">${lead}</p>`:''}<div class="trip-dates">${!j.startDate || (j.endDate && j.endDate!==j.startDate)?`${date('Ida',j.startDate)}${date('Volta',j.endDate)}`:date('Dia',j.startDate)}</div>
        ${closing?button('Concluir momento','complete',j.id,'button'):''}<button type="button" class="button${closing?' outlined':''} trip-change" data-journey-action="edit" data-id="${esc(j.id)}">${icon('pencil')}Editar momento</button></aside>
      <div class="trip-body">
      ${only?'':`<section class="part">${heading('route','Rota')}${j.locations.length?`<ol class="road">${j.locations.map(stop).join('')}</ol>`:`<p class="empty">Nenhuma cidade ainda.</p>${button(`${icon('map-pin-plus')}Escolher cidades`,'edit',j.id)}`}
        ${missing?`<div class="notice"><span>Falta dizer os dias de cada cidade</span>${button('Definir','edit',j.id,'link')}</div>`:''}</section>`}
      <section class="part">${heading('info','Detalhes')}${people?`<div class="rows">${people}</div>`:`<p class="empty">Sem pessoas, tags nem anotações.</p>${button(`${icon('plus')}Adicionar`,'edit',j.id)}`}</section>${itineraryMarkup(j)}${historyMarkup(j)}
        <div class="more-actions">${planned?act('Cancelar momento','cancel','circle-x','link danger'):''}${j.status==='concluida'?act('Reabrir planejamento','reopen','rotate-ccw','link'):''}${j.status==='cancelada'?act('Retomar planejamento','reopen','rotate-ccw','link'):''}</div></div></div>`;
    Cover.paint();
    refreshIcons();
  }
  function itineraryMarkup(j) {
    const filled=Object.values(j.itinerary?.slots || {}).some(day=>Object.values(day).some(v=>String(v || '').trim()));
    return filled?`<section class="part">${heading('calendar-range','Roteiro')}${renderItineraryTable({...parseItinerary(j.itinerary,j.startDate,j.endDate),notes:''},false,j.startDate,j.endDate)}</section>`:'';
  }
  function historyMarkup(j) {
    const events=(j.history || []).slice().reverse().map(event=>`<li><strong>${labels[event.to] || 'Cadastro atualizado'}</strong>${event.at?`<time>${esc(formatDateShort(event.at.slice(0,10)))}</time>`:''}${event.reason?`<p>${esc(event.reason)}</p>`:''}</li>`).join('');
    const original=j.plannedSnapshot,plan=original?`<li><strong>Como estava planejado</strong><p>${esc([formatDateRange(original.startDate,original.endDate),original.locations.map(l=>l.city).join(', '),original.travelers?.length?`com ${original.travelers.join(', ')}`:''].filter(Boolean).join('. '))}</p></li>`:'';
    return events || plan?`<details class="part history"><summary><h2>${icon('clock')}Histórico</h2>${icon('chevron-down')}</summary><ol>${events}${plan}</ol></details>`:'';
  }
  function open(id, status) {
    if(busy)return;
    if(editor && !closeEditor())return;
    if(!loaded) {showToast('Aguarde o carregamento da base antes de editar.','error');return;}
    const existing=find(id), j=existing?M.clone(existing):{id:uuid(),name:'',status:status||'planejada',startDate:'',endDate:'',locations:[],tags:[],travelers:[],artists:[],itinerary:{days:[],slots:{},notes:''},version:0};
    if(status)j.status=status;
    const kept=readDraft(existing?.id),keptName=kept?.journey.name || kept?.journey.locations.map(l=>l.city).join(' · ') || 'sem nome';
    const resume=Boolean(kept) && confirm(`Continuar o rascunho “${keptName}”?`);
    if(kept && !resume)clearDraft();
    const form=resume ? {...j,...kept.journey,status:status || kept.journey.status} : j;
    // A new trip keeps its identifier, so sending it again never duplicates it.
    if(resume)j.id=form.id;
    closeModal();Pages.leave();
    editorReturnView=state.activeView==='journey-editor'?'journeys':state.activeView || 'dashboard';
    resetPlanEditor({closeSheet:false});
    editor={journey:j,original:existing?M.clone(existing):null,requestId:resume && kept.requestId || uuid(),payload:resume ? kept.payload : null};
    state.editingPlanId=j.id;
    $('plan-name').value=form.name;$('plan-start').value=form.startDate;$('plan-end').value=form.endDate;
    state.formPlanTags=[...form.tags];state.formPlanArtists=[...form.artists];state.formPlanCompanions=[...form.travelers];
    state.currentPlanDraftItinerary=M.clone(form.itinerary);
    const stays=form.locations.filter(l=>!l.connection),lone=stays.length===1 ? stays[0] : null;
    RouteEditor.load(form.locations.map(location=>({...location,stopId:location.id || uuid(),stopStart:location.startDate || '',stopEnd:location.endDate || '',
      stopDateOverride:location===lone && Boolean(lone.startDate) && !(lone.startDate===form.startDate && (lone.endDate || lone.startDate)===(form.endDate || form.startDate)),
      stopMetadata:{tags:location.tags,artists:location.artists,travelers:location.travelers}})),form.startDate);
    renderPlanTaxonomies();
    $('j-editor-title').textContent=status==='concluida' && existing?.status==='planejada'?'Concluir momento':existing?'Editar momento':'Novo momento';
    $('j-editor-mode').innerHTML=existing?'':`<input type="hidden" id="j-create-status"><div class="segmented" role="group" aria-label="Situação"><button type="button" data-journey-action="set-status" data-id="planejada">${icon('plane-takeoff')}Vai acontecer</button><button type="button" data-journey-action="set-status" data-id="concluida">${icon('circle-check')}Já aconteceu</button></div>`;
    if(!existing)setStatus(form.status);
    $('save-plan-btn').innerHTML=`${icon('check')}${status==='concluida' && existing?.status==='planejada'?'Concluir momento':'Salvar momento'}`;
    $('plan-editor-title').textContent='';$('plan-status').closest('.field').hidden=true;
    $('plan-editor-panel').querySelectorAll('.form-shell-header').forEach(el=>el.hidden=true);
    $('plan-editor-panel').querySelectorAll('label').forEach(el=>{if(el.textContent.trim()==='Cidades planejadas')el.textContent='Destinos';});
    $('cancel-plan-edit-btn').style.display='none';
    $('j-editor-body').appendChild($('plan-editor-panel'));
    $('j-editor-notes').value=form.itinerary.notes || '';
    const grid=$('plan-editor-panel').querySelector('.plan-form-grid');
    const basics=document.createElement('div');
    basics.id='journey-editor-basics';basics.className='panel';
    basics.appendChild($('plan-name').closest('.field'));
    const period=document.createElement('div');
    period.className='j-journey-period';
    period.innerHTML=`<span class="label" id="j-period-label">Período</span><button type="button" class="field-box" data-journey-action="trip-period" aria-haspopup="dialog" aria-labelledby="j-period-label j-period-value"><i data-lucide="calendar-days" aria-hidden="true"></i><span id="j-period-value"></span></button>`;
    basics.appendChild(period);
    ['plan-start','plan-end'].forEach(id=>{
      const field=$(id).closest('.field');field.hidden=true;basics.appendChild(field);
    });
    grid.prepend(basics);

    const side=document.createElement('div');
    side.id='journey-editor-side';side.className='panel';
    side.innerHTML=`${heading('info','Detalhes')}<div id="j-people" class="rows"></div>`;
    ['plan-tags-area','plan-companions-area','plan-artists-area','plan-status'].forEach(id=>{
      const field=$(id).closest('.field');field.hidden=true;side.appendChild(field);
    });
    const notesField=$('j-editor-notes').closest('label');
    notesField.classList.add('journey-field-notes');
    side.appendChild(notesField);grid.appendChild(side);
    const panel=$('plan-editor-panel'),planGrid=panel.querySelector('#plan-grid-container'),footer=document.createElement('div');
    footer.id='journey-editor-footer';footer.className='journey-editor-footer';
    footer.append($('plan-message'),panel.querySelector('.draft-actions'),panel.querySelector('.form-actions-row'));
    planGrid.after(footer);
    $('j-editor-title').textContent=status==='concluida' && existing?.status==='planejada'?'Concluir momento':existing?'Editar momento':'Novo momento';
    updatePeriodSummary();renderPeople();
    refreshIcons();
    switchView('journey-editor');
    $('j-editor-body').scrollTop=0;
    const desktopPointer=window.matchMedia('(min-width: 769px) and (pointer: fine)').matches;
    (desktopPointer ? $('plan-name') : $('j-editor-title')).focus({preventScroll:true});
  }
  function setStatus(status) {
    const field=$('j-create-status');if(!field)return;
    field.value=status;
    document.querySelectorAll('[data-journey-action="set-status"]').forEach(button=>{const active=button.dataset.id===status;button.classList.toggle('active',active);button.setAttribute('aria-pressed',String(active));});
  }
  function restoreJourneyFormLayout() {
    const home=$('j-editor-notes-home'),notes=$('j-editor-notes')?.closest('label');
    if(home && notes && notes.parentElement!==home)home.appendChild(notes);
    const grid=$('plan-editor-panel')?.querySelector('.plan-form-grid');
    const basics=$('journey-editor-basics'),side=$('journey-editor-side');
    if(grid && basics && side){
      grid.prepend($('plan-name').closest('.field'));
      const dates=['plan-start','plan-end'].map(id=>$(id).closest('.field'));
      dates.forEach(field=>{field.hidden=false;});
      side.querySelectorAll(':scope > .field').forEach(field=>{field.hidden=false;});
      grid.append(...dates,...side.querySelectorAll(':scope > .field'));
      basics.remove();side.remove();
    }
    const statusField=$('plan-status')?.closest('.field');if(statusField)statusField.hidden=false;
    const panel=$('plan-editor-panel'),footer=$('journey-editor-footer');
    if(panel && footer){panel.append($('plan-message'));const planGrid=panel.querySelector('#plan-grid-container'),message=panel.querySelector('#plan-message');const draftActions=footer.querySelector('.draft-actions'),formActions=footer.querySelector('.form-actions-row');if(draftActions && planGrid)panel.insertBefore(draftActions,planGrid);if(formActions && message)panel.insertBefore(formActions,message);footer.remove();}
  }
  function closeEditor() {
    if(busy)return false;
    if(editor && editorDirty() && !confirm('Sair sem salvar este momento?'))return false;
    clearDraft();
    restoreJourneyFormLayout();restorePlanEditorPanel();editor=null;
    if(deferredProject){deferredProject=false;project();}
    switchView(editorReturnView || 'dashboard');
    return true;
  }
  function showTripPeriod(trigger) {
    periodPicker.open({trigger,title:'Período',startLabel:'Ida',endLabel:'Volta',
      startHint:'Escolha o dia da ida.',endHint:'Escolha o dia da volta. Se for um dia só, escolha a mesma data.',
      start:$('plan-start').value,end:$('plan-end').value,
      apply:({start,end})=>{
        $('plan-start').value=start;$('plan-end').value=end;
        message('');updatePeriodSummary();RouteEditor.periodChanged();
        if(start)setStatus((end || start)<today()?'concluida':'planejada');
      }});
  }
  function editStopPeriod(stop,trigger) {
    if(!editor || !stop)return;
    periodPicker.open({trigger,title:`Datas em ${stop.city}`,startLabel:'Chegada',endLabel:'Saída',
      startHint:'Escolha o dia da chegada.',endHint:'Escolha o último dia na cidade.',
      start:stop.stopStart,end:stop.stopEnd,min:$('plan-start').value,max:$('plan-end').value,
      apply:({start,end})=>{message('');RouteEditor.setDates(stop,start,end);}});
  }
  function updatePeriodSummary() {
    const start=$('plan-start').value,end=$('plan-end').value,display=$('j-period-value');
    if(display)display.textContent=start ? `${formatDateRange(start,end)}, ${formatCountLabel(JourneyRoute.span(start,end),'dia','dias')}` : 'Escolher datas';
  }
  /* What is missing is said on the field itself. */
  function unmark() { document.querySelectorAll('.field-error').forEach(node=>node.remove());document.querySelectorAll('#view-journey-editor [aria-invalid]').forEach(node=>{node.removeAttribute('aria-invalid');node.removeAttribute('aria-describedby');}); }
  function check() {
    unmark();
    const done=($('j-create-status')?.value || editor.journey.status)==='concluida',missing=[];
    if(!$('plan-name').value.trim())missing.push([$('plan-name'),'Dê um nome ao momento.']);
    if(done && !$('plan-start').value)missing.push([$('j-period-value').closest('button'),'Escolha as datas.']);
    if(done && !state.formPlanCities.some(l=>l.city))missing.push([$('plan-add-city-btn'),'Adicione pelo menos uma cidade.']);
    missing.forEach(([node,text],i)=>{node.setAttribute('aria-invalid','true');node.setAttribute('aria-describedby',`j-missing-${i}`);node.insertAdjacentHTML('afterend',`<small class="field-error" id="j-missing-${i}">${text}</small>`);});
    if(!missing.length)return true;
    missing[0][0].focus({preventScroll:true});missing[0][0].scrollIntoView({block:'center'});
    return false;
  }
  function message(text,tone='error') { if(!text)unmark();if(text)$('app-toast').classList.remove('show');const node=$('plan-message');node.textContent=text;node.dataset.tone=tone; }
  const peopleFields={
    companions:{field:'travelers',state:'formPlanCompanions',label:'Acompanhantes',title:'Quem vai',one:'uma pessoa',empty:'Adicionar pessoas',icon:'users'},
    tags:{field:'tags',state:'formPlanTags',label:'Tags',title:'Tags',one:'uma tag',empty:'Adicionar tags',icon:'hash'},
    artists:{field:'artists',state:'formPlanArtists',label:'Artistas',title:'Artistas',one:'um artista',empty:'Adicionar artistas',icon:'mic-vocal'}
  };
  function renderPeople() {
    const root=$('j-people');if(!root)return;
    root.innerHTML=Object.entries(peopleFields).map(([key,meta])=>{
      const values=state[meta.state];
      return `<button type="button" class="row pick" data-journey-action="pick-names" data-id="${key}" aria-haspopup="dialog">${tile(icon(meta.icon))}<span class="row-text"><small>${meta.label}</small><strong class="${values.length?'':'is-empty'}">${values.length?esc(values.join(', ')):meta.empty}</strong></span><i data-lucide="chevron-right" aria-hidden="true"></i></button>`;
    }).join('');
    refreshIcons();
  }
  function pickNames(key) {
    const meta=peopleFields[key];
    NamePicker.open({title:meta.title,one:meta.one,listKey:key,field:meta.field,selected:state[meta.state],
      onChange:values=>{state[meta.state]=values;renderPeople();},
      closed:()=>document.querySelector(`[data-journey-action="pick-names"][data-id="${key}"]`)?.focus({preventScroll:true})});
  }
  function draft(applyInheritedDates=false) {
    const j=M.clone(editor.journey);
    j.name=$('plan-name').value;j.startDate=$('plan-start').value;j.endDate=$('plan-end').value;
    j.status=$('j-create-status')?.value || j.status;
    j.tags=[...state.formPlanTags];j.artists=[...state.formPlanArtists];j.travelers=[...state.formPlanCompanions];
    j.locations=state.formPlanCities.filter(l=>l.city || l.region || l.stopStart || l.stopEnd).map(l=>{
      const inherited=applyInheritedDates && !l.connection && JourneyRoute.stays(state.formPlanCities).length===1 && !l.stopDateOverride;
      const result={...l.stopMetadata,...buildLocationDraft(l),id:l.stopId,
        startDate:inherited ? j.startDate : l.stopStart || '',
        endDate:inherited ? j.endDate || j.startDate : l.stopEnd || ''};
      ['stopId','stopStart','stopEnd','stopDateOverride','stopMetadata'].forEach(field=>delete result[field]);
      ['tags','artists','travelers'].forEach(field=>{if(JSON.stringify(j[field])!==JSON.stringify(editor.journey[field]))result[field]=[...j[field]];});
      return result;
    });
    j.itinerary=M.clone(state.currentPlanDraftItinerary || j.itinerary);j.itinerary.notes=$('j-editor-notes').value;
    return j;
  }
  function editorDirty() {
    if(!editor)return false;
    const view=j=>({...M.snapshot(j),locations:j.locations.map(l=>[l.connection===true,...['id','country','region','city','destinationDays','lat','lng','startDate','endDate'].map(k=>l[k] ?? '')])});
    return JSON.stringify(view(draft()))!==JSON.stringify(view(editor.journey));
  }
  function lock(on) {
    busy=on;const button=$('save-plan-btn');
    button.disabled=on;button.setAttribute('aria-busy',String(on));$('j-editor-back').disabled=on;
    ['j-editor-body','j-editor-mode'].forEach(id=>{$(id).inert=on;});
    if(on){button.dataset.label=button.innerHTML;button.textContent='Salvando…';}
    else if(button.dataset.label){button.innerHTML=button.dataset.label;delete button.dataset.label;}
  }
  async function save() {
    if(!editor || busy)return;
    message('');
    if(!check())return;
    let slow;
    try {
      const j=M.normalize(draft(true)),serial=JSON.stringify(j);
      // Reuse exactly the same request after an uncertain response, but not after editing it.
      if(editor.payload && editor.payload!==serial)editor.requestId=uuid();
      editor.payload=serial;
      message('');keepDraft();lock(true);
      slow=setTimeout(()=>message('A planilha está demorando. Seus dados estão guardados.','info'),7000);
      const persisted=await request({action:'save_journey',requestId:editor.requestId,payload:{journey:j,expectedVersion:editor.journey.version || 0}});
      const kept=localize(M.normalize(persisted)),lost=j.locations.some(l=>l.connection && !kept.locations.find(k=>k.id===l.id)?.connection);
      records=[...records.filter(r=>r.id!==persisted.id),kept];
      lock(false);message('');clearDraft();restoreJourneyFormLayout();restorePlanEditorPanel();editor=null;project();detail(persisted.id);showToast(lost?'Salvo, mas a planilha não guardou a conexão.':'Momento salvo.',lost?'error':'success');
    } catch(e) {message(e.message);}
    finally {clearTimeout(slow);if(busy)lock(false);}
  }
  /* The form survives a closed tab, a call or a lost connection. */
  const DRAFT_KEY='travelhub:draft:v1';
  function keepDraft() {
    try{if(editor && editorDirty())localStorage.setItem(DRAFT_KEY,JSON.stringify({savedAt:Date.now(),isNew:!editor.original,requestId:editor.requestId,payload:editor.payload,version:editor.journey.version || 0,journey:draft()}));}catch{}
  }
  function clearDraft() { try{localStorage.removeItem(DRAFT_KEY);}catch{} }
  function readDraft(id) {
    try{
      const saved=JSON.parse(localStorage.getItem(DRAFT_KEY));
      if(!saved || Date.now()-saved.savedAt>14*86400000)return null;
      const current=find(saved.journey.id);
      if(id ? saved.journey.id!==id || current?.version!==saved.version : !saved.isNew || current)return null;
      return saved;
    }catch{return null;}
  }
  async function change(id,status) {
    const j=find(id);if(!j || busy)return;
    const text=status==='cancelada'?'Cancelar este momento? O cadastro será preservado.':'Reabrir o planejamento deste momento? O histórico será preservado.';
    if(!confirm(text))return;
    busy=true;
    try {
      const saved=localize(M.normalize(await request({action:'save_journey',requestId:uuid(),payload:{journey:{...j,status},expectedVersion:j.version}})));
      records=records.map(r=>r.id===saved.id?saved:r);project();detail(saved.id);showToast('Situação atualizada.','success');
    }catch(e){showToast(e.message.replace(/ ?Seus dados continuam no formulário\./,''),'error');}finally{busy=false;}
  }
  function install() {
    const container=document.createElement('section');container.id='view-journeys';container.className='view';
    container.innerHTML=journeyListMarkup();
    document.querySelector('.content').appendChild(container);
    const editorPage=document.createElement('section');editorPage.id='view-journey-editor';editorPage.className='view j-editor-page';
    editorPage.innerHTML=`<div class="j-editor-page-head"><button class="icon-button" id="j-editor-back" type="button" data-journey-action="back" aria-label="Voltar"><i data-lucide="arrow-left"></i></button><h1 id="j-editor-title" tabindex="-1">Novo momento</h1></div><div id="j-editor-mode"></div><div id="j-editor-body"></div><div id="j-editor-notes-home"><label class="j-notes">Anotações<textarea id="j-editor-notes" class="control" rows="3"></textarea></label></div>`;
    [['plan-name','journey-field-name'],['plan-city-blocks','journey-field-destinations'],['plan-start','journey-field-start'],['plan-end','journey-field-end'],['plan-tags-area','journey-field-tags'],['plan-companions-area','journey-field-companions'],['plan-artists-area','journey-field-artists'],['plan-status','journey-field-status']].forEach(([id,className])=>$(id)?.closest('.field')?.classList.add(className));
    document.querySelector('.content').appendChild(editorPage);
    periodPicker=createJourneyPeriodPicker();
    ['plan-name','plan-start','plan-end','plan-tags-input','plan-companions-input','plan-artists-input'].forEach(id=>{
      $(id).closest('.field').querySelector('label').htmlFor=id;
    });
    $('plan-name').addEventListener('input',unmark);
    RouteEditor.install({onChange:()=>{if(editor)message('');},pickPeriod:editStopPeriod});
    const destinations=$('plan-city-blocks').closest('.field');
    const title=document.createElement('h2');
    title.innerHTML=`${icon('route')}Rota`;
    const destinationTitle=document.createElement('div');
    destinationTitle.className='panel-head';destinations.classList.add('panel');
    const total=document.createElement('span');total.id='route-total';
    const addDestination=$('plan-add-city-btn');
    addDestination.style.removeProperty('margin-top');
    destinationTitle.append(title,total);
    addDestination.innerHTML='<i data-lucide="map-pin-plus"></i>Adicionar cidades';
    destinations.querySelector('label').replaceWith(destinationTitle);
    $('j-search').addEventListener('input',e=>{query=e.target.value;render();});
    $('j-sort').addEventListener('change',e=>{order=e.target.value;render();});
    $('j-filter-toggle').addEventListener('click',e=>{
      const toggle=e.currentTarget;
      const open=toggle.getAttribute('aria-expanded')!=='true';
      toggle.setAttribute('aria-expanded',open);
    });
    $('j-year').addEventListener('change',e=>{year=e.target.value;render();});$('j-country').addEventListener('change',e=>{country=e.target.value;render();});$('j-tag').addEventListener('change',e=>{tagFilter=e.target.value;render();});
    document.addEventListener('click',e=>{
      const status=e.target.closest('#journeys-status [data-status]');if(status){filter=status.dataset.status;render();return;}
      const target=e.target.closest('[data-journey-action]');if(!target)return;
      const {journeyAction:action,id}=target.dataset;
      if(action==='back'){closeEditor();return;}
      if(action==='trip-period' && editor){showTripPeriod(target);return;}
      if(action==='set-status'){setStatus(id);return;}
      if(action==='pick-names' && editor){pickNames(id);return;}
      if(action==='detail')detail(id);if(action==='all')show();if(action==='edit')open(id);if(action==='complete')open(id,'concluida');if(action==='cancel')change(id,'cancelada');if(action==='reopen')change(id,'planejada');if(action==='refresh')load();
      if(action==='clear'){
        query='';year='';country='';tagFilter='';
        ['j-search','j-year','j-country','j-tag'].forEach(id=>{$(id).value='';});
        $('j-search').focus();render();
      }
    });
    document.addEventListener('visibilitychange',()=>{if(document.hidden)keepDraft();});window.addEventListener('pagehide',keepDraft);
    window.addEventListener('beforeunload',e=>{if(editorDirty() || busy){e.preventDefault();e.returnValue='';}});
    render();refreshIcons();
  }
  return {install,load,current:()=>tripId,failed:()=>!loaded && Boolean(error),render,open,detail,save,find,editStopPeriod,renderPeople,show,tag,today,records:()=>records,beginItinerary:()=>{itineraryReturn=true;},returnItinerary:()=>{if(itineraryReturn)itineraryReturn=false;},isEditing:()=>!!editor,closeEditor};
})();

// Route all visible entry points to the unified lifecycle before existing events bind.
loadData=()=>Journeys.load();
fetchTrips=()=>Journeys.load();fetchPlans=async()=>{};
salvarPlanejamento=()=>Journeys.save();
openFreshTripEditor=()=>Journeys.open();
handleTopbarPrimaryAction=()=>Journeys.open();
beginPlanEdit=id=>Journeys.open(id);beginTripEdit=id=>Journeys.open(id);
openPlanDetailModal=id=>Journeys.detail(id);
startPlanConversion=id=>Journeys.open(id,'concluida');
postToAppsScript=async()=>{throw new Error('Abra o editor de momentos para salvar na planilha.');};
const legacySwitchView=switchView;
switchView=view=>{
  if(view==='editor'){Journeys.open();return;}
  if(view==='planejar')view='journeys';
  if(Journeys.isEditing() && view!=='journey-editor' && !Journeys.closeEditor())return;
  if(state.activeView!=='journey-editor')Pages.leave();
  legacySwitchView(view);
  document.body.classList.toggle('journey-editor-open',view==='journey-editor');
  document.body.classList.toggle('trip-open',view==='trip');
  Pages.arrive(view,view==='trip'?Journeys.current():'');
  if(view==='calendar')Calendar.open();
  if(view==='map')MapLook.open();
};
getJourneyKey=trip=>trip.journeyId || trip.id;
getJourneyGroups=trips=>{const groups=new Map();trips.forEach(t=>{const id=t.journeyId || t.id;if(!groups.has(id)){const j=Journeys.find(id);groups.set(id,{...t,id,key:id,journeyId:id,name:j?.name || t.name,trips:[],cities:[]});}const g=groups.get(id);g.trips.push(t);if(!g.cities.includes(t.city))g.cities.push(t.city);g.count=g.trips.length;});groups.forEach((g,id)=>{const order=Journeys.find(id)?.locations.map(l=>l.city) || [];const place=city=>order.indexOf(city);g.trips.sort((a,b)=>place(a.city)-place(b.city));g.cities.sort((a,b)=>place(a)-place(b));});return [...groups.values()].sort((a,b)=>b.startDate.localeCompare(a.startDate));};
const oldBuildMapCollections=buildMapCollections;
buildMapCollections=()=>{
  const collections=oldBuildMapCollections();
  [collections.countries,collections.regions,collections.cities].forEach(map=>map.forEach(item=>{
    // Passing through counts as having been there, but never adds to the moments of a place.
    const groups=getJourneyGroups(item.trips),stayed=groups.filter(group=>group.trips.some(row=>!row.connection));
    item.connection=!stayed.length;item.trips=stayed.length?stayed:groups;
  }));
  return collections;
};
getTripTotalDays=trip=>{const j=Journeys.find(trip.journeyId || trip.id);return j?TravelHubModel.travelDays(j):TravelHubModel.days(trip.startDate,trip.endDate).length;};
getTripDestinationDays=trip=>trip.destinationDays ?? 0;
const oldBuildLocationDraft=buildLocationDraft;
buildLocationDraft=l=>({...oldBuildLocationDraft(l),lat:TravelHubModel.number(l?.lat),lng:TravelHubModel.number(l?.lng),stopId:l?.stopId || l?.id,stopStart:l?.stopStart || l?.startDate || '',stopEnd:l?.stopEnd || l?.endDate || '',stopDateOverride:l?.stopDateOverride===true,connection:l?.connection===true,stopMetadata:l?.stopMetadata});
// The route editor replaces the old one-city-at-a-time blocks.
addPlanCityBlock=location=>RouteEditor.add(location);
removePlanCityBlock=()=>{};
renderPlanCityBlock=()=>RouteEditor.render();
setPlanLocationValues=()=>{state.formPlanCities=[];RouteEditor.render();};
renderPlanTaxonomies=()=>Journeys.renderPeople();
const oldItineraryModal=openPlanItineraryDraftModal;
openPlanItineraryDraftModal=(...args)=>{if(Journeys.isEditing())Journeys.beginItinerary();oldItineraryModal(...args);};
const oldCloseModal=closeModal;
closeModal=()=>{oldCloseModal();Journeys.returnItinerary();};
const oldFormatTripLocation=formatTripLocation;
formatTripLocation=t=>t.trips?.length>1?t.trips.map(l=>`${l.city}, ${l.region || l.country}`).join(' · '):oldFormatTripLocation(t);
getDestinationDaysForRows=(group,rows,mode)=>{
  const j=Journeys.find(group.journeyId || group.id);
  if(mode==='countries' && j && new Set(j.locations.map(l=>l.country)).size===1)return TravelHubModel.travelDays(j);
  return rows.reduce((sum,row)=>sum+(row.destinationDays ?? 0),0);
};
normalizeDraftItineraryForDates=(source,start,end)=>{
  const dates=[...new Set([...getDaysBetween(start,end),...(source?.days || [])])].sort();
  return {days:dates,slots:Object.fromEntries(dates.map(day=>[day,{manha:'',tarde:'',noite:'',...source?.slots?.[day]}])),notes:source?.notes || ''};
};
