/* One canonical collection; legacy map/chart renderers receive read-only stop projections. */
const Journeys = (() => {
  let periodPicker;
  const M=TravelHubModel, labels={planejada:'Planejada',concluida:'Concluída',cancelada:'Cancelada'};
  let records=[], facetRecords=null, filter='', query='', year='', region='', tag='', order='recent', editor=null, editorReturnView='dashboard', busy=false, error='', loaded=false, itineraryReturn=false, writeSchema=null, loading=false, deferredProject=false, revision=0;
  const $=id=>document.getElementById(id), esc=value=>escapeHtml(value);
  const uuid=()=>crypto.randomUUID();
  const today=()=>new Intl.DateTimeFormat('en-CA',{timeZone:'America/Sao_Paulo',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
  const find=id=>records.find(j=>j.id===id || j.locations.some(l=>l.id===id));
  const button=(text,action,id='',kind='small-action')=>`<button type="button" class="${kind}" data-journey-action="${action}" data-id="${esc(id)}">${text}</button>`;
  const notice=j=>M.situation(j,today());
  // A trip that has not started yet has nothing to conclude.
  const canFinish=j=>j.status==='planejada' && (!j.startDate || j.startDate<=today());
  function project(persist=true) {
    state.trips=records.filter(j=>j.status==='concluida').flatMap(j=>j.locations.map(l=>({
      ...l,id:l.id,recordId:l.id,journeyId:j.id,name:j.name,startDate:j.startDate,endDate:j.endDate,year:j.startDate.slice(0,4),
      tags:l.tags || j.tags,artists:l.artists || j.artists,travelers:l.travelers || j.travelers,planId:'',origin:'manual',sourceLabel:'Viagem concluída',
      destinationDays:M.destinationDays(j,l),hasConfirmedCoords:l.lat!==null && l.lng!==null,
      searchIndex:[j.name,l.city,l.region,l.country,...j.tags,...j.artists,...j.travelers].join(' ').toLowerCase()
    })));
    state.plans=records.map(j=>({...j, destination:j.name, ...(j.locations[0] || {}),id:j.id,name:j.name,startDate:j.startDate,endDate:j.endDate,locations:j.locations,status:{planejada:'planejado',concluida:'efetivado',cancelada:'cancelado'}[j.status],year:j.startDate.slice(0,4),hasConfirmedCoords:j.locations[0]?.lat!=null && j.locations[0]?.lng!=null}));
    populateListsFromTrips(state.trips); populateFilters();
    state.loaded.trips=true;state.loaded.plans=true;state.errors.trips='';state.errors.plans='';
    applyFilters(); render(); updateSyncPill();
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
  function localize(j) { return {...j,locations:j.locations.map(stop=>{const local=cityNames.localize(countryIso(stop.country),stop);return {...local,region:normalizeRegionValue(local.region,local.country)};})}; }
  function acceptData(data) {
    if(data.ok!==true || ![2,3].includes(data.schemaVersion) || !Array.isArray(data.journeys))throw new Error('Não foi possível carregar as viagens.');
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
      $('sync-text').textContent=writeSchema ? 'Atualizado' : 'Dados em leitura';
      $('sync-pill').className=writeSchema ? 'sync-pill online' : 'sync-pill warning';
    }
  }
  async function load() {
    if(loading)return;
    loading=true;const current=++revision;
    if(!loaded){const cached=readCachedJourneys();if(cached){try{acceptData(cached);}catch{}}}
    error='';$('sync-text').textContent=loaded?'Atualizando…':'Carregando…';
    render();
    if(!loaded)document.body.classList.add('journeys-loading');
    try {
      const data=await loadJourneyData({onUpdate:next=>{if(current===revision){try{acceptData(next);}catch{}}}});
      if(current===revision)acceptData(data);
    } catch(e) {
      error=loaded?'Sem conexão. Seus dados salvos continuam disponíveis.':'Não foi possível carregar as viagens. Tente novamente.';
      $('sync-text').textContent=loaded?'Dados salvos':'Sem conexão';$('sync-pill').className='sync-pill warning';render();
      if(!loaded)showToast(error,'error');
    }finally{loading=false;document.body.classList.remove('journeys-loading');render();}
  }
  const statusNames = {"":"Todas","planejada":"Planejadas","concluida":"Concluídas","cancelada":"Canceladas"};
  function tripWords(value) {
    return String(value).normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().match(/[\p{L}\p{N}]+/gu) || [];
  }
  function findVisibleJourneys(items, filters) {
    const { status, query, year, region, tag, order } = filters;
    const terms = tripWords(query);
    const byName = (a, b) => a.name.localeCompare(b.name, 'pt-BR', { sensitivity: 'base', numeric: true });
    return items.filter(journey => {
      if (status && journey.status !== status) return false;
      if (year && journey.startDate.slice(0, 4) !== year) return false;
      if (region && !journey.locations.some(stop => stop.region === region)) return false;
      if (tag && !journey.tags.includes(tag)) return false;
      if (!terms.length) return true;
      const fields = [journey.name, ...journey.locations.flatMap(stop => [stop.city, stop.region, stop.country]),
        ...journey.tags, ...journey.artists, ...journey.travelers];
      const words = tripWords(fields.join(' '));
      return terms.every(term => words.some(word => word.includes(term)));
    }).sort((a, b) => {
      if (order === 'name') return byName(a, b);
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
      button.querySelector('span').textContent = status ? records.filter(journey => journey.status === status).length : records.length;
    });
    const unique = values => [...new Set(values.filter(Boolean))];
    const options = [
      ['j-year', 'Todos os anos', unique(records.map(journey => journey.startDate.slice(0, 4))).sort().reverse(), year],
      ['j-region', 'Todas as regiões', unique(records.flatMap(journey => journey.locations.map(stop => stop.region))), region],
      ['j-tag', 'Todas as tags', unique(records.flatMap(journey => journey.tags)), tag]
    ];
    for (const [id, label, values, selected] of options) {
      if (id !== 'j-year') values.sort((a, b) => a.localeCompare(b, 'pt-BR'));
      const select = $(id);
      select.replaceChildren(new Option(label, ''), ...values.map(value => new Option(value, value)));
      select.value = values.includes(selected) ? selected : '';
    }
    year = $('j-year').value;
    region = $('j-region').value;
    tag = $('j-tag').value;
  }
  function render() {
    if (!$('journeys-list')) return;
    updateJourneyFacets();
    $('journeys-status').querySelectorAll('button').forEach(button => {
      const selected = button.dataset.status === filter;
      button.classList.toggle('selected', selected);
      button.setAttribute('aria-pressed', selected);
    });
    const advancedCount = [year, region, tag].filter(Boolean).length;
    const hasFilters = Boolean(filter || query.trim() || advancedCount);
    $('j-filter-count').textContent = advancedCount || '';
    $('j-clear').hidden = !hasFilters;
    $('j-refresh').disabled = loading;
    $('j-refresh').textContent = loading ? 'Atualizando…' : 'Atualizar';
    const visible = findVisibleJourneys(records, { status: filter, query, year, region, tag, order });
    $('j-count').textContent = loaded ? `${visible.length} ${visible.length === 1 ? 'viagem' : 'viagens'}` : '';
    $('j-error').hidden = !error;
    $('j-error').textContent = error;
    const empty = loaded ? (hasFilters ? 'Nenhuma viagem com esses filtros.' : 'Nenhuma viagem cadastrada.') : 'Carregando viagens…';
    $('journeys-list').innerHTML = visible.map(journey => {
      const noticeText = notice(journey);
      const location = journey.locations.map(stop => stop.city).join(' · ') || 'Destino a definir';
      return `<article class="j-row">
        <button type="button" class="j-open" data-journey-action="detail" data-id="${esc(journey.id)}">
          <strong>${esc(journey.name)}</strong><span>${esc(location)} · ${esc(formatDateRange(journey.startDate, journey.endDate))}</span>
        </button>
        <div class="j-row-end">
          <span class="j-status ${journey.status}">${labels[journey.status]}</span>
          ${noticeText ? `<span class="j-notice">${esc(noticeText)}</span>` : ''}
          <div class="j-row-actions">${canFinish(journey) ? button('Concluir', 'complete', journey.id) : ''}${button('Editar', 'edit', journey.id)}</div>
        </div>
      </article>`;
    }).join('') || (!loaded && error ? '' : `<div class="empty-state">${empty}</div>`);
  }
  function journeyListMarkup() {
    return `<section class="j-list-controls" aria-label="Filtrar viagens">
      <div id="journeys-status" class="j-filters" role="group" aria-label="Situação da viagem">
        ${Object.entries(statusNames).map(([value, label]) => `<button type="button" class="j-filter" data-status="${value}" aria-pressed="false">${label} <span></span></button>`).join('')}
      </div>
      <div class="j-search">
        <div class="j-search-input"><i data-lucide="search" aria-hidden="true"></i><input id="j-search" type="search" class="control" placeholder="Viagem, cidade, tag…" aria-label="Buscar viagens"></div>
        <button id="j-filter-toggle" type="button" class="secondary-action" aria-expanded="false" aria-controls="j-filter-fields">
        <i data-lucide="sliders-horizontal" aria-hidden="true"></i> Filtros <span id="j-filter-count"></span>
      </button>
      <div id="j-filter-fields" class="j-filter-fields">
        <select id="j-year" class="control" aria-label="Ano"></select>
        <select id="j-region" class="control" aria-label="Região"></select>
        <select id="j-tag" class="control" aria-label="Tag"></select>
      </div>
      </div>
    </section>
    <div class="j-results-bar">
      <p id="j-count" role="status"></p>
      <button id="j-clear" type="button" class="text-action" data-journey-action="clear" hidden>Limpar filtros</button>
      <div class="j-results-actions">
        <select id="j-sort" class="control" aria-label="Ordenar viagens">
          <option value="recent">Mais recentes</option><option value="oldest">Mais antigas</option><option value="name">Nome de A a Z</option>
        </select>
        <button id="j-refresh" type="button" class="small-action" data-journey-action="refresh">Atualizar</button>
      </div>
    </div>
    <p id="j-error" role="alert" hidden></p>
    <div id="journeys-list"></div>`;
  }
  function detail(id) {
    const j=find(id);if(!j)return;
    closeModal();
    const planned=j.status==='planejada',finish=canFinish(j);
    const actions=[finish?button('Concluir viagem','complete',j.id,'primary-action'):'',button('Editar viagem','edit',j.id,planned && !finish?'primary-action':'small-action'),
      j.status==='concluida'?button('Reabrir viagem','reopen',j.id):'',planned?button('Cancelar viagem','cancel',j.id):'',j.status==='cancelada'?button('Retomar planejamento','reopen',j.id):''].join('');
    $('modal-header').innerHTML=`<span class="j-status ${j.status}">${labels[j.status]}</span><h2 class="trip-modal-title">${esc(j.name)}</h2><p>${esc(formatDateRange(j.startDate,j.endDate))}${j.startDate?` · ${formatCountLabel(M.travelDays(j),j.dayBasis==='stops'?'dia registrado':'dia',j.dayBasis==='stops'?'dias registrados':'dias')}`:''}</p><div class="j-actions">${actions}</div>`;
    const summary=(items,label)=>items.length?`<p><strong>${label}</strong> ${esc(items.join(', '))}</p>`:'';
    const several=j.locations.length>1;
    const stop=(l,i)=>{
      const n=M.destinationDays(j,l),place=[M.key(l.region)===M.key(l.city)?'':l.region,isBrazilCountry(l.country)?'':l.country].filter(Boolean).join(', ');
      const when=[several && l.startDate?RouteEditor.range(l.startDate,l.endDate):'',n==null?'':formatCountLabel(n,'dia','dias')].filter(Boolean).join(' · ');
      return `<li>${several?`<span class="rt-num">${i+1}</span>`:''}<span class="rt-text"><strong>${esc(l.city)}</strong><small>${esc(place)}</small></span><span class="j-stop-when">${esc(when)}</span></li>`;
    };
    const missing=planned && several && j.locations.some(l=>M.destinationDays(j,l)==null);
    $('modal-body').innerHTML=`${notice(j)?`<p class="j-notice">${notice(j)}</p>`:''}<ol class="j-stops">${j.locations.map(stop).join('')}</ol>${missing?button('Definir dias em cada cidade','edit',j.id,'text-action'):''}<div class="j-detail-meta">${summary(j.tags,'Tags')}${summary(j.travelers,'Acompanhantes')}${summary(j.artists,'Artistas')}</div>${itineraryMarkup(j)}${j.plannedSnapshot || j.history?.length?`<div class="j-history-link">${button('Histórico da viagem','history',j.id)}</div>`:''}`;
    $('trip-modal').classList.add('open');$('modal-body').scrollTop=0;refreshIcons();
  }
  function itineraryMarkup(j) {
    const filled=Object.values(j.itinerary?.slots || {}).some(day=>Object.values(day).some(v=>String(v || '').trim()));
    return `${filled?`<h3 class="j-section-title">Roteiro</h3>${renderItineraryTable(parseItinerary(j.itinerary,j.startDate,j.endDate),false,j.startDate,j.endDate)}`:''}${j.itinerary?.notes?`<p class="j-detail-notes">${esc(j.itinerary.notes)}</p>`:''}`;
  }
  function history(id) {
    const j=find(id);if(!j)return;
    $('modal-header').innerHTML=`<h2 class="trip-modal-title">Histórico da viagem</h2><p>${esc(j.name)}</p>${button('Voltar à viagem','detail',j.id)}`;
    const events=(j.history || []).slice().reverse().map(event=>`<li><strong>${labels[event.to] || 'Cadastro atualizado'}</strong>${event.at?`<time>${esc(formatDateShort(event.at.slice(0,10)))}</time>`:''}${event.reason?`<p>${esc(event.reason)}</p>`:''}</li>`).join('');
    const original=j.plannedSnapshot;
    $('modal-body').innerHTML=`${events?`<ol class="j-history-list">${events}</ol>`:''}${original?`<details class="j-original"><summary>Dados antes da conclusão</summary><p>${esc(formatDateRange(original.startDate,original.endDate))}</p><p>${esc(original.locations.map(l=>l.city).join(' · '))}</p>${original.travelers?.length?`<p>${esc(original.travelers.join(', '))}</p>`:''}${itineraryMarkup(original)}</details>`:''}`;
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
    closeModal();
    editorReturnView=state.activeView==='journey-editor'?'journeys':state.activeView || 'dashboard';
    resetPlanEditor({closeSheet:false});
    editor={journey:j,original:existing?M.clone(existing):null,requestId:resume && kept.requestId || uuid(),payload:resume ? kept.payload : null};
    state.editingPlanId=j.id;
    $('plan-name').value=form.name;$('plan-start').value=form.startDate;$('plan-end').value=form.endDate;
    state.formPlanTags=[...form.tags];state.formPlanArtists=[...form.artists];state.formPlanCompanions=[...form.travelers];
    state.currentPlanDraftItinerary=M.clone(form.itinerary);
    const lone=form.locations.length===1 ? form.locations[0] : null;
    RouteEditor.load(form.locations.map(location=>({...location,stopId:location.id || uuid(),stopStart:location.startDate || '',stopEnd:location.endDate || '',
      stopDateOverride:location===lone && Boolean(lone.startDate) && !(lone.startDate===form.startDate && (lone.endDate || lone.startDate)===(form.endDate || form.startDate)),
      stopMetadata:{tags:location.tags,artists:location.artists,travelers:location.travelers}})),form.startDate);
    renderPlanTaxonomies();
    $('j-editor-title').textContent=status==='concluida' && existing?.status==='planejada'?'Concluir viagem':existing?'Editar viagem':'Nova viagem';
    $('j-editor-mode').innerHTML=existing?`<span class="j-status ${j.status}">${labels[j.status]}</span>`:`<label><span>Situação</span> <select id="j-create-status"><option value="planejada" ${form.status==='planejada'?'selected':''}>Planejada</option><option value="concluida" ${form.status==='concluida'?'selected':''}>Já realizada</option></select></label>`;
    $('save-plan-btn').textContent=status==='concluida' && existing?.status==='planejada'?'Concluir viagem':'Salvar viagem';
    $('plan-editor-title').textContent='';$('plan-status').closest('.field').hidden=true;
    $('plan-editor-panel').querySelectorAll('.form-shell-header').forEach(el=>el.hidden=true);
    $('plan-editor-panel').querySelectorAll('label').forEach(el=>{if(el.textContent.trim()==='Cidades planejadas')el.textContent='Destinos';});
    $('cancel-plan-edit-btn').style.display='none';
    $('j-editor-body').appendChild($('plan-editor-panel'));
    $('j-editor-notes').value=form.itinerary.notes || '';
    const grid=$('plan-editor-panel').querySelector('.plan-form-grid');
    const basics=document.createElement('div');
    basics.id='journey-editor-basics';
    basics.appendChild($('plan-name').closest('.field'));
    const period=document.createElement('div');
    period.className='j-journey-period';
    period.innerHTML=`<button type="button" class="j-period-trigger" data-journey-action="trip-period" aria-haspopup="dialog" aria-labelledby="j-period-label" aria-describedby="j-period-value"><i data-lucide="calendar-days" aria-hidden="true"></i><span><strong id="j-period-label">Período da viagem</strong><span id="j-period-value"></span></span><span aria-hidden="true">›</span></button>`;
    basics.appendChild(period);
    ['plan-start','plan-end'].forEach(id=>{
      const field=$(id).closest('.field');field.hidden=true;basics.appendChild(field);
    });
    grid.prepend(basics);

    const side=document.createElement('div');
    side.id='journey-editor-side';
    side.innerHTML='<h3 class="journey-section-title">Detalhes</h3><div id="j-people"></div>';
    ['plan-tags-area','plan-companions-area','plan-artists-area','plan-status'].forEach(id=>{
      const field=$(id).closest('.field');field.hidden=true;side.appendChild(field);
    });
    const notesField=$('j-editor-notes').closest('label');
    notesField.classList.add('journey-field-notes');
    side.appendChild(notesField);grid.appendChild(side);
    const panel=$('plan-editor-panel'),planGrid=panel.querySelector('#plan-grid-container'),footer=document.createElement('div');
    footer.id='journey-editor-footer';footer.className='journey-editor-footer';
    footer.append(panel.querySelector('.draft-actions'),panel.querySelector('.form-actions-row'));
    planGrid.after(footer);
    $('j-editor-title').textContent=status==='concluida' && existing?.status==='planejada'?'Concluir viagem':existing?'Editar viagem':'Nova viagem';
    updatePeriodSummary();renderPeople();
    refreshIcons();
    switchView('journey-editor');
    $('j-editor-body').scrollTop=0;
    const desktopPointer=window.matchMedia('(min-width: 769px) and (pointer: fine)').matches;
    (desktopPointer ? $('plan-name') : $('j-editor-title')).focus({preventScroll:true});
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
    if(panel && footer){const planGrid=panel.querySelector('#plan-grid-container'),message=panel.querySelector('#plan-message');const draftActions=footer.querySelector('.draft-actions'),formActions=footer.querySelector('.form-actions-row');if(draftActions && planGrid)panel.insertBefore(draftActions,planGrid);if(formActions && message)panel.insertBefore(formActions,message);footer.remove();}
  }
  function closeEditor() {
    if(busy)return false;
    if(editor && editorDirty() && !confirm('Sair sem salvar esta viagem?'))return false;
    clearDraft();
    restoreJourneyFormLayout();restorePlanEditorPanel();editor=null;
    if(deferredProject){deferredProject=false;project();}
    switchView(editorReturnView || 'dashboard');
    return true;
  }
  function showTripPeriod(trigger) {
    periodPicker.open({trigger,title:'Período da viagem',startLabel:'Ida',endLabel:'Volta',
      startHint:'Escolha o dia da ida.',endHint:'Escolha o dia da volta. Para uma viagem de um dia, selecione a mesma data.',
      start:$('plan-start').value,end:$('plan-end').value,
      apply:({start,end})=>{
        $('plan-start').value=start;$('plan-end').value=end;
        message('');updatePeriodSummary();RouteEditor.periodChanged();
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
    if(display)display.textContent=start ? `${formatDateRange(start,end)} · ${formatCountLabel(JourneyRoute.span(start,end),'dia','dias')}` : 'Escolher datas';
  }
  function message(text,tone='error') { const node=$('plan-message');node.textContent=text;node.dataset.tone=tone; }
  const peopleFields={
    companions:{field:'travelers',state:'formPlanCompanions',label:'Acompanhantes',title:'Quem vai',one:'uma pessoa',empty:'Adicionar pessoas',icon:'users'},
    tags:{field:'tags',state:'formPlanTags',label:'Tags',title:'Tags',one:'uma tag',empty:'Adicionar tags',icon:'hash'},
    artists:{field:'artists',state:'formPlanArtists',label:'Artistas',title:'Artistas',one:'um artista',empty:'Adicionar artistas',icon:'music-2'}
  };
  function renderPeople() {
    const root=$('j-people');if(!root)return;
    root.innerHTML=Object.entries(peopleFields).map(([key,meta])=>{
      const values=state[meta.state];
      return `<button type="button" class="j-pick" data-journey-action="pick-names" data-id="${key}" aria-haspopup="dialog"><i data-lucide="${meta.icon}" aria-hidden="true"></i><span class="j-pick-text"><small>${meta.label}</small><span class="${values.length?'':'is-empty'}">${values.length?esc(values.join(', ')):meta.empty}</span></span>${values.length>1?`<b>${values.length}</b>`:''}<span aria-hidden="true">›</span></button>`;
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
      const inherited=applyInheritedDates && state.formPlanCities.length===1 && !l.stopDateOverride;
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
    const view=j=>({...M.snapshot(j),locations:j.locations.map(l=>['id','country','region','city','destinationDays','lat','lng','startDate','endDate'].map(k=>l[k] ?? ''))});
    return JSON.stringify(view(draft()))!==JSON.stringify(view(editor.journey));
  }
  function lock(on) {
    busy=on;const button=$('save-plan-btn');
    button.disabled=on;button.setAttribute('aria-busy',String(on));$('j-editor-back').disabled=on;
    ['j-editor-body','j-editor-mode'].forEach(id=>{$(id).inert=on;});
    if(on){button.dataset.label=button.textContent;button.textContent='Salvando…';}
    else if(button.dataset.label){button.textContent=button.dataset.label;delete button.dataset.label;}
  }
  async function save() {
    if(!editor || busy)return;
    let slow;
    try {
      const j=M.normalize(draft(true)),serial=JSON.stringify(j);
      // Reuse exactly the same request after an uncertain response, but not after editing it.
      if(editor.payload && editor.payload!==serial)editor.requestId=uuid();
      editor.payload=serial;
      message('');keepDraft();lock(true);
      slow=setTimeout(()=>message('A planilha está demorando. Seus dados estão guardados.','info'),7000);
      const persisted=await request({action:'save_journey',requestId:editor.requestId,payload:{journey:j,expectedVersion:editor.journey.version || 0}});
      records=[...records.filter(r=>r.id!==persisted.id),localize(M.normalize(persisted))];
      lock(false);message('');clearDraft();restoreJourneyFormLayout();restorePlanEditorPanel();editor=null;project();switchView(editorReturnView || 'dashboard');detail(persisted.id);showToast('Viagem salva.','success');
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
    const text=status==='cancelada'?'Cancelar esta viagem? O cadastro será preservado.':'Reabrir o planejamento desta viagem? O histórico será preservado.';
    if(!confirm(text))return;
    busy=true;
    try {
      const saved=await request({action:'save_journey',requestId:uuid(),payload:{journey:{...j,status},expectedVersion:j.version}});
      records=records.map(r=>r.id===saved.id?saved:r);project();detail(saved.id);showToast('Situação atualizada.','success');
    }catch(e){showToast(e.message,'error');}finally{busy=false;}
  }
  function install() {
    $('page-title').innerHTML='Suas <em>viagens</em>';
    document.querySelectorAll('[data-view="planejar"]').forEach(el=>{el.innerHTML='<i data-lucide="luggage"></i> Viagens';el.dataset.view='journeys';});
    document.querySelector('.brand-name span').textContent='SUAS VIAGENS';
    const container=document.createElement('section');container.id='view-journeys';container.className='view';
    container.innerHTML=journeyListMarkup();
    document.querySelector('.content').appendChild(container);
    const editorPage=document.createElement('section');editorPage.id='view-journey-editor';editorPage.className='view j-editor-page';
    editorPage.innerHTML=`<div class="j-editor-page-head"><button class="secondary-action" id="j-editor-back" type="button" data-journey-action="back"><i data-lucide="arrow-left"></i> Voltar</button><h2 id="j-editor-title" class="j-editor-page-title" tabindex="-1">Nova viagem</h2><div id="j-editor-mode"></div></div><div id="j-editor-body"></div><div id="j-editor-notes-home"><label class="j-notes">Anotações<textarea id="j-editor-notes" class="control" rows="3"></textarea></label></div>`;
    [['plan-name','journey-field-name'],['plan-city-blocks','journey-field-destinations'],['plan-start','journey-field-start'],['plan-end','journey-field-end'],['plan-tags-area','journey-field-tags'],['plan-companions-area','journey-field-companions'],['plan-artists-area','journey-field-artists'],['plan-status','journey-field-status']].forEach(([id,className])=>$(id)?.closest('.field')?.classList.add(className));
    document.querySelector('.content').appendChild(editorPage);
    periodPicker=createJourneyPeriodPicker();
    ['plan-name','plan-start','plan-end','plan-tags-input','plan-companions-input','plan-artists-input'].forEach(id=>{
      $(id).closest('.field').querySelector('label').htmlFor=id;
    });
    RouteEditor.install({onChange:()=>{if(editor)message('');},pickPeriod:editStopPeriod});
    const destinations=$('plan-city-blocks').closest('.field');
    const heading=document.createElement('h3');
    heading.className='journey-section-title';heading.textContent='Destinos';
    const destinationTitle=document.createElement('div');
    destinationTitle.className='j-destinations-title';
    const addDestination=$('plan-add-city-btn');
    addDestination.style.removeProperty('margin-top');
    destinationTitle.append(heading);
    addDestination.innerHTML='<i data-lucide="plus"></i> Adicionar cidades';
    destinations.querySelector('label').replaceWith(destinationTitle);
    $('j-search').addEventListener('input',e=>{query=e.target.value;render();});
    $('j-sort').addEventListener('change',e=>{order=e.target.value;render();});
    $('j-filter-toggle').addEventListener('click',e=>{
      const toggle=e.currentTarget;
      toggle.setAttribute('aria-expanded',toggle.getAttribute('aria-expanded')!=='true');
    });
    $('j-year').addEventListener('change',e=>{year=e.target.value;render();});$('j-region').addEventListener('change',e=>{region=e.target.value;render();});$('j-tag').addEventListener('change',e=>{tag=e.target.value;render();});
    document.addEventListener('click',e=>{
      const status=e.target.closest('#journeys-status [data-status]');if(status){filter=status.dataset.status;render();return;}
      const target=e.target.closest('[data-journey-action]');if(!target)return;
      const {journeyAction:action,id}=target.dataset;
      if(action==='back'){closeEditor();return;}
      if(action==='trip-period' && editor){showTripPeriod(target);return;}
      if(action==='pick-names' && editor){pickNames(id);return;}
      if(action==='detail')detail(id);if(action==='history')history(id);if(action==='all')switchView('journeys');if(action==='edit')open(id);if(action==='complete')open(id,'concluida');if(action==='cancel')change(id,'cancelada');if(action==='reopen')change(id,'planejada');if(action==='refresh')load();
      if(action==='clear'){
        filter='';query='';year='';region='';tag='';
        ['j-search','j-year','j-region','j-tag'].forEach(id=>{$(id).value='';});
        $('j-search').focus();render();
      }
    });
    document.addEventListener('visibilitychange',()=>{if(document.hidden)keepDraft();});window.addEventListener('pagehide',keepDraft);
    window.addEventListener('beforeunload',e=>{if(editorDirty() || busy){e.preventDefault();e.returnValue='';}});
    render();refreshIcons();
  }
  return {install,load,render,open,detail,save,find,editStopPeriod,renderPeople,showPlanned:()=>{filter='planejada';switchView('journeys');render();},records:()=>records,beginItinerary:()=>{itineraryReturn=true;},returnItinerary:()=>{if(itineraryReturn)itineraryReturn=false;},isEditing:()=>!!editor,closeEditor};
})();

// Route all visible entry points to the unified lifecycle before existing events bind.
loadData=()=>Journeys.load();
fetchTrips=()=>Journeys.load();fetchPlans=async()=>{};
salvarPlanejamento=()=>Journeys.save();
openFreshTripEditor=()=>Journeys.open();
handleTopbarPrimaryAction=()=>Journeys.open();
beginPlanEdit=id=>Journeys.open(id);beginTripEdit=id=>Journeys.open(id);
openPlanDetailModal=id=>Journeys.detail(id);openTripModal=id=>Journeys.detail(id);
startPlanConversion=id=>Journeys.open(id,'concluida');
postToAppsScript=async()=>{throw new Error('Abra o editor de viagens para salvar na planilha.');};
renderPlanningExperience=()=>Journeys.render();
const legacySwitchView=switchView;
switchView=view=>{
  if(view==='editor'){Journeys.open();return;}
  if(view==='planejar')view='journeys';
  if(Journeys.isEditing() && view!=='journey-editor' && !Journeys.closeEditor())return;
  legacySwitchView(view);
  if(view==='journeys')document.getElementById('page-title').textContent='Viagens';
  if(view==='journey-editor')document.getElementById('page-title').textContent=document.getElementById('j-editor-title').textContent;
  document.body.classList.toggle('journey-editor-open',view==='journey-editor');
};
updateTopbarPrimaryAction=()=>{const b=document.getElementById('topbar-primary-action');if(b){b.style.display=state.activeView==='journey-editor'?'none':'inline-flex';b.innerHTML='<i data-lucide="plus"></i> Nova viagem';}};
getJourneyKey=trip=>trip.journeyId || trip.id;
getJourneyGroups=trips=>{const groups=new Map();trips.forEach(t=>{const id=t.journeyId || t.id;if(!groups.has(id)){const j=Journeys.find(id);groups.set(id,{...t,id,key:id,journeyId:id,name:j?.name || t.name,trips:[],cities:[]});}const g=groups.get(id);g.trips.push(t);if(!g.cities.includes(t.city))g.cities.push(t.city);g.count=g.trips.length;});groups.forEach((g,id)=>{const order=Journeys.find(id)?.locations.map(l=>l.city) || [];const place=city=>order.indexOf(city);g.trips.sort((a,b)=>place(a.city)-place(b.city));g.cities.sort((a,b)=>place(a)-place(b));});return [...groups.values()].sort((a,b)=>b.startDate.localeCompare(a.startDate));};
const oldBuildMapCollections=buildMapCollections;
buildMapCollections=()=>{
  const collections=oldBuildMapCollections();
  [collections.countries,collections.regions,collections.cities].forEach(map=>map.forEach(item=>{item.trips=getJourneyGroups(item.trips);}));
  return collections;
};
getTripTotalDays=trip=>{const j=Journeys.find(trip.journeyId || trip.id);return j?TravelHubModel.travelDays(j):TravelHubModel.days(trip.startDate,trip.endDate).length;};
getTripDestinationDays=trip=>trip.destinationDays ?? 0;
renderTripContextChips=()=>'';
renderDashboardResults=()=>{
  const active=getActiveFilterSummary(),groups=getJourneyGroups(state.filtered),visible=active?groups:groups.slice(0,8);
  els['result-count'].innerHTML=`<span>${active?escapeHtml(formatCountLabel(groups.length,'viagem encontrada','viagens encontradas')):'Últimas viagens'}</span>${active?`<button class="filter-return" onclick="clearFilters()">Limpar filtro · ${escapeHtml(active)}</button>`:`<button class="text-action" data-journey-action="all">Ver todas (${groups.length}) <span aria-hidden="true">→</span></button>`}`;
  els['dashboard-results'].innerHTML=visible.length?`<div class="home-journeys">${visible.map(j=>`<button class="home-trip" data-journey-action="detail" data-id="${escapeHtml(j.id)}"><span class="home-trip-date">${escapeHtml(formatDateShort(j.startDate))}</span><span class="home-trip-main"><strong>${escapeHtml(j.name)}</strong><span>${escapeHtml(formatTripLocation(j))}</span></span><span class="home-trip-days">${getTripTotalDays(j)} ${getTripTotalDays(j)===1?'dia':'dias'}</span><span class="home-trip-arrow" aria-hidden="true">›</span></button>`).join('')}</div>`:`<div class="empty-state compact-empty">Nenhuma viagem nesse filtro.</div>`;
};
const oldBuildLocationDraft=buildLocationDraft;
buildLocationDraft=l=>({...oldBuildLocationDraft(l),lat:TravelHubModel.number(l?.lat),lng:TravelHubModel.number(l?.lng),stopId:l?.stopId || l?.id,stopStart:l?.stopStart || l?.startDate || '',stopEnd:l?.stopEnd || l?.endDate || '',stopDateOverride:l?.stopDateOverride===true,stopMetadata:l?.stopMetadata});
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
buildListCounts=title=>{
  const counts={};
  getJourneyGroups(state.filtered).forEach(g=>{
    const values=g.trips.flatMap(t=>title.includes('Ano')?[t.year]:title.includes('País')?[t.country]:isRegionCollectionTitle(title)?[t.region || t.uf]:isLocationCollectionTitle(title)?[getTripLocationLabel(t)]:title.includes('Motivo') || title.includes('Tag')?t.tags:title.includes('Companhia') || title.includes('Acompanhante')?t.travelers:title.includes('Artista')?t.artists:[]);
    new Set(values.filter(Boolean)).forEach(v=>counts[v]=(counts[v]||0)+1);
  });return counts;
};
normalizeDraftItineraryForDates=(source,start,end)=>{
  const dates=[...new Set([...getDaysBetween(start,end),...(source?.days || [])])].sort();
  return {days:dates,slots:Object.fromEntries(dates.map(day=>[day,{manha:'',tarde:'',noite:'',...source?.slots?.[day]}])),notes:source?.notes || ''};
};
