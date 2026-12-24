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
  function acceptData(data) {
    if(data.ok!==true || ![2,3].includes(data.schemaVersion) || !Array.isArray(data.journeys))throw new Error('Não foi possível carregar as viagens.');
    const ids=new Set();
    const incoming=data.journeys.map(raw=>{
      const {requests,lastRequestId,sourceRefs,...value}=raw,j=M.normalize(value);
      if(ids.has(j.id))throw new Error('A base contém identificadores duplicados.');
      ids.add(j.id);return j;
    });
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
          <div class="j-row-actions">${journey.status === 'planejada' ? button('Concluir', 'complete', journey.id) : ''}${button('Editar', 'edit', journey.id)}</div>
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
    $('modal-header').innerHTML=`<span class="j-status ${j.status}">${labels[j.status]}</span><h2 class="trip-modal-title">${esc(j.name)}</h2><p>${esc(formatDateRange(j.startDate,j.endDate))}${j.startDate?` · ${M.travelDays(j)} ${j.dayBasis==='stops'?'dias registrados':'dias'}`:''}</p><div class="j-actions">${j.status==='planejada'?button('Concluir viagem','complete',j.id,'primary-action'):''}${button('Editar viagem','edit',j.id)}${j.status==='concluida'?button('Reabrir viagem','reopen',j.id):''}${j.status==='planejada'?button('Reagendar','edit',j.id)+button('Cancelar viagem','cancel',j.id):''}${j.status==='cancelada'?button('Retomar planejamento','reopen',j.id):''}</div>`;
    const summary=(items,label)=>items.length?`<p><strong>${label}</strong> ${esc(items.join(', '))}</p>`:'';
    const dayLabel=n=>n==null?'Dias a definir':`${n} ${n===1?'dia':'dias'}`;
    $('modal-body').innerHTML=`${notice(j)?`<p class="j-notice">${notice(j)}</p>`:''}<div class="j-stops">${j.locations.map(l=>`<div><strong>${esc(l.city)}</strong><span>${esc([l.region,l.country].filter(Boolean).join(', '))}</span><span>${dayLabel(M.destinationDays(j,l))}${l.startDate?` · ${esc(formatDateRange(l.startDate,l.endDate))}`:''}</span></div>`).join('')}</div><div class="j-detail-meta">${summary(j.tags,'Tags')}${summary(j.travelers,'Acompanhantes')}${summary(j.artists,'Artistas')}</div>${itineraryMarkup(j)}${j.plannedSnapshot || j.history?.length?`<div class="j-history-link">${button('Histórico da viagem','history',j.id)}</div>`:''}`;
    $('trip-modal').classList.add('open');refreshIcons();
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
    closeModal();
    editorReturnView=state.activeView==='journey-editor'?'journeys':state.activeView || 'dashboard';
    resetPlanEditor({closeSheet:false});
    editor={journey:j,original:existing?M.clone(existing):null,requestId:uuid(),payload:null};
    state.editingPlanId=j.id;
    $('plan-name').value=j.name;$('plan-start').value=j.startDate;$('plan-end').value=j.endDate;
    state.formPlanTags=[...j.tags];state.formPlanArtists=[...j.artists];state.formPlanCompanions=[...j.travelers];
    state.currentPlanDraftItinerary=M.clone(j.itinerary);
    state.formPlanCities=[];planCityBlockCounter=0;$('plan-city-blocks').innerHTML='';
    (j.locations.length?j.locations:[{}]).forEach(location=>{
      const stopStart=location.startDate || '',stopEnd=location.endDate || '';
      const matchesTrip=j.locations.length===1 && stopStart===j.startDate && (stopEnd || stopStart)===(j.endDate || j.startDate);
      addPlanCityBlock({...location,stopId:location.id || uuid(),stopStart,stopEnd,
        stopDateOverride:Boolean(stopStart || stopEnd) && !matchesTrip,
        stopMetadata:{tags:location.tags,artists:location.artists,travelers:location.travelers}});
    });
    renderPlanTaxonomies();
    $('j-editor-title').textContent=status==='concluida' && existing?.status==='planejada'?'Concluir viagem':existing?'Editar viagem':'Nova viagem';
    $('j-editor-mode').innerHTML=existing?`<span class="j-status ${j.status}">${labels[j.status]}</span>`:`<label>Situação <select id="j-create-status"><option value="planejada" ${j.status==='planejada'?'selected':''}>Planejar viagem</option><option value="concluida" ${j.status==='concluida'?'selected':''}>Já realizada</option></select></label>`;
    $('save-plan-btn').textContent=status==='concluida' && existing?.status==='planejada'?'Concluir viagem':'Salvar viagem';
    $('plan-editor-title').textContent='';$('plan-status').closest('.field').hidden=true;
    $('plan-editor-panel').querySelectorAll('.form-shell-header').forEach(el=>el.hidden=true);
    $('plan-editor-panel').querySelectorAll('label').forEach(el=>{if(el.textContent.trim()==='Cidades planejadas')el.textContent='Destinos';});
    $('cancel-plan-edit-btn').style.display='none';
    $('j-editor-body').appendChild($('plan-editor-panel'));
    $('j-editor-notes').value=j.itinerary.notes || '';
    const grid=$('plan-editor-panel').querySelector('.plan-form-grid');
    const basics=document.createElement('div');
    basics.id='journey-editor-basics';
    basics.appendChild($('plan-name').closest('.field'));
    const period=document.createElement('div');
    period.className='j-journey-period';
    period.innerHTML=`<button type="button" class="j-period-trigger" data-journey-action="trip-period" aria-haspopup="dialog" aria-labelledby="j-period-label" aria-describedby="j-period-value"><i data-lucide="calendar-days" aria-hidden="true"></i><span><strong id="j-period-label">Período da viagem</strong><span id="j-period-value"></span></span><span aria-hidden="true">›</span></button><span id="j-period-inheritance" class="j-period-inheritance" hidden>Este período vale para o destino.</span>`;
    basics.appendChild(period);
    ['plan-start','plan-end'].forEach(id=>{
      const field=$(id).closest('.field');field.hidden=true;basics.appendChild(field);
    });
    grid.prepend(basics);

    const side=document.createElement('div');
    side.id='journey-editor-side';
    side.innerHTML='<h3 class="journey-section-title">Detalhes</h3>';
    ['plan-tags-area','plan-companions-area','plan-artists-area','plan-status'].forEach(id=>{
      side.appendChild($(id).closest('.field'));
    });
    const notesField=$('j-editor-notes').closest('label');
    notesField.classList.add('journey-field-notes');
    side.appendChild(notesField);grid.appendChild(side);
    const panel=$('plan-editor-panel'),planGrid=panel.querySelector('#plan-grid-container'),footer=document.createElement('div');
    footer.id='journey-editor-footer';footer.className='journey-editor-footer';
    footer.append(panel.querySelector('.draft-actions'),panel.querySelector('.form-actions-row'));
    planGrid.after(footer);
    $('j-editor-title').textContent=status==='concluida' && existing?.status==='planejada'?'Concluir viagem':existing?'Editar viagem':'Nova viagem';
    updatePeriodSummary();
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
      grid.append(...dates,...side.querySelectorAll(':scope > .field'));
      basics.remove();side.remove();
    }
    const statusField=$('plan-status')?.closest('.field');if(statusField)statusField.hidden=false;
    const panel=$('plan-editor-panel'),footer=$('journey-editor-footer');
    if(panel && footer){const planGrid=panel.querySelector('#plan-grid-container'),message=panel.querySelector('#plan-message');const draftActions=footer.querySelector('.draft-actions'),formActions=footer.querySelector('.form-actions-row');if(draftActions && planGrid)panel.insertBefore(draftActions,planGrid);if(formActions && message)panel.insertBefore(formActions,message);footer.remove();}
  }
  function closeEditor() {
    if(busy)return false;
    if(editor && editorDirty() && !confirm('Descartar as alterações desta viagem?'))return false;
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
        $('plan-message').textContent='';updatePeriodSummary();
      }});
  }
  function editStopPeriod(id,trigger) {
    const stop=state.formPlanCities.find(item=>String(item.id)===String(id));
    if(!editor || !stop)return;
    periodPicker.open({trigger,title:'Datas do destino',startLabel:'Chegada',endLabel:'Saída',
      startHint:'Escolha o dia da chegada.',endHint:'Escolha o dia da saída.',
      start:stop.stopStart,end:stop.stopEnd,min:$('plan-start').value,max:$('plan-end').value,
      apply:({start,end})=>{
        stop.stopStart=start;stop.stopEnd=end;stop.stopDateOverride=Boolean(start || end);
        $('plan-message').textContent='';updatePeriodSummary();
      }});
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
  async function save() {
    if(!editor || busy)return;
    try {
      const j=M.normalize(draft(true)),serial=JSON.stringify(j);
      // Reuse exactly the same request after an uncertain response, but not after editing it.
      if(editor.payload && editor.payload!==serial)editor.requestId=uuid();
      editor.payload=serial;
      busy=true;$('save-plan-btn').disabled=true;$('j-editor-back').disabled=true;$('j-editor-body').inert=true;$('j-editor-mode').inert=true;$('j-editor-notes').disabled=true;$('plan-message').textContent='Salvando…';
      const persisted=await request({action:'save_journey',requestId:editor.requestId,payload:{journey:j,expectedVersion:editor.journey.version || 0}});
      records=[...records.filter(r=>r.id!==persisted.id),M.normalize(persisted)];
      busy=false;restoreJourneyFormLayout();restorePlanEditorPanel();editor=null;project();switchView(editorReturnView || 'dashboard');detail(persisted.id);showToast('Viagem salva.','success');
    } catch(e) {$('plan-message').textContent=e.message;showToast(e.message,'error');}
    finally {busy=false;$('save-plan-btn').disabled=false;$('j-editor-back').disabled=false;$('j-editor-body').inert=false;$('j-editor-mode').inert=false;$('j-editor-notes').disabled=false;}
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
    const destinations=$('plan-city-blocks').closest('.field');
    const heading=document.createElement('h3');
    heading.className='journey-section-title';heading.textContent='Destinos';
    const destinationTitle=document.createElement('div');
    destinationTitle.className='j-destinations-title';
    const addDestination=$('plan-add-city-btn');
    addDestination.style.removeProperty('margin-top');
    destinationTitle.append(heading,addDestination);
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
      if(action==='detail')detail(id);if(action==='history')history(id);if(action==='all')switchView('journeys');if(action==='edit')open(id);if(action==='complete')open(id,'concluida');if(action==='cancel')change(id,'cancelada');if(action==='reopen')change(id,'planejada');if(action==='refresh')load();
      if(action==='clear'){
        filter='';query='';year='';region='';tag='';
        ['j-search','j-year','j-region','j-tag'].forEach(id=>{$(id).value='';});
        $('j-search').focus();render();
      }
    });
    window.addEventListener('beforeunload',e=>{if(editorDirty() || busy){e.preventDefault();e.returnValue='';}});
    render();refreshIcons();
  }
  return {install,load,render,open,detail,save,find,editStopPeriod,records:()=>records,beginItinerary:()=>{itineraryReturn=true;},returnItinerary:()=>{if(itineraryReturn)itineraryReturn=false;},isEditing:()=>!!editor,closeEditor};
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
getJourneyGroups=trips=>{const groups=new Map();trips.forEach(t=>{const id=t.journeyId || t.id;if(!groups.has(id)){const j=Journeys.find(id);groups.set(id,{...t,id,key:id,journeyId:id,name:j?.name || t.name,trips:[],cities:[]});}const g=groups.get(id);g.trips.push(t);if(!g.cities.includes(t.city))g.cities.push(t.city);g.count=g.trips.length;});return [...groups.values()].sort((a,b)=>b.startDate.localeCompare(a.startDate));};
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
const planCityAccordionRoot=document.getElementById('plan-city-blocks');
function getPlanCityWorkspace() {
  const root=planCityAccordionRoot;if(!root)return null;
  let tabs=root.querySelector('.j-stop-tabs'),editor=root.querySelector('.j-stop-editor'),pool=root.querySelector('.j-stop-pool');
  if(!tabs){
    const existing=[...root.querySelectorAll(':scope > .city-block')];
    tabs=document.createElement('div');tabs.className='j-stop-tabs';tabs.setAttribute('role','tablist');tabs.setAttribute('aria-label','Destinos da viagem');
    editor=document.createElement('div');editor.className='j-stop-editor';
    pool=document.createElement('div');pool.className='j-stop-pool';pool.hidden=true;
    root.append(tabs,editor,pool);existing.forEach(block=>pool.appendChild(block));
  }
  return {root,tabs,editor,pool};
}
function planCitySummaryText(id) {
  const block=document.getElementById(`plan-city-block-${id}`),cityObj=state.formPlanCities.find(city=>String(city.id)===String(id));
  if(!block || !cityObj)return 'Destino a definir';
  const country=normalizeCountryValue(block.querySelector(`#plan-country-${id}`)?.value || cityObj.country || 'Brasil');
  const region=block.querySelector(`#plan-region-${id}`)?.value || cityObj.region || '';
  const city=block.querySelector(`#plan-city-${id}`)?.value || cityObj.city || '';
  const parts=[city,region,country==='Brasil'?'':country].filter(Boolean);
  return parts.join(', ');
}
function refreshPlanCityTab(id) {
  const workspace=getPlanCityWorkspace(),block=document.getElementById(`plan-city-block-${id}`),index=state.formPlanCities.findIndex(city=>String(city.id)===String(id));
  if(!workspace || !block || index<0)return;
  let tab=workspace.tabs.querySelector(`[data-stop-tab="${id}"]`);
  if(!tab){tab=document.createElement('button');tab.type='button';tab.className='j-stop-tab';tab.dataset.stopTab=String(id);tab.setAttribute('role','tab');workspace.tabs.appendChild(tab);}
  const number=index+1,summary=planCitySummaryText(id);
  tab.id=`plan-city-tab-${id}`;tab.setAttribute('aria-controls',block.id);tab.setAttribute('aria-label',summary?`Destino ${number}: ${summary}`:`Destino ${number}`);
  tab.innerHTML=`<span class="j-stop-ordinal">${number}º</span>`;
}
function syncPlanCityAccordion(selectedId,reveal=false) {
  const workspace=getPlanCityWorkspace();if(!workspace)return;
  const blocks=[...workspace.root.querySelectorAll('.city-block')];
  if(selectedId===undefined)selectedId=workspace.root.dataset.selectedCityId || blocks[0]?.id?.replace('plan-city-block-','') || '';
  selectedId=String(selectedId || '');workspace.root.dataset.selectedCityId=selectedId;
  blocks.forEach(block=>{
    const id=block.id.replace('plan-city-block-',''),selected=Boolean(selectedId) && id===selectedId,tab=workspace.tabs.querySelector(`[data-stop-tab="${id}"]`);
    if(selected){workspace.editor.appendChild(block);block.hidden=false;block.setAttribute('role','tabpanel');block.setAttribute('aria-labelledby',`plan-city-tab-${id}`);}
    else {workspace.pool.appendChild(block);block.hidden=true;block.removeAttribute('role');block.removeAttribute('aria-labelledby');}
    block.classList.toggle('is-selected',selected);
    if(tab){tab.setAttribute('aria-selected',String(selected));tab.tabIndex=selected?0:-1;}
  });
  if(reveal && selectedId){
    const tab=workspace.tabs.querySelector(`[data-stop-tab="${selectedId}"]`);
    if(tab){const navRect=workspace.tabs.getBoundingClientRect(),tabRect=tab.getBoundingClientRect();if(tabRect.left<navRect.left)workspace.tabs.scrollLeft-=navRect.left-tabRect.left;else if(tabRect.right>navRect.right)workspace.tabs.scrollLeft+=tabRect.right-navRect.right;}
  }
}
function refreshPlanCitySummary(id) {
  refreshPlanCityTab(id);
}
function updatePeriodSummary() {
  const start=document.getElementById('plan-start').value,end=document.getElementById('plan-end').value;
  const display=document.getElementById('j-period-value'),note=document.getElementById('j-period-inheritance');
  if(display)display.textContent=formatJourneyPeriod(start,end);
  const single=state.formPlanCities.length===1;
  if(note)note.hidden=!start || !single || state.formPlanCities[0].stopDateOverride;
  state.formPlanCities.forEach(stop=>{
    const button=document.querySelector(`[data-stop-period="${stop.id}"]`);
    if(!button)return;
    button.hidden=single && !stop.stopDateOverride;
    button.textContent=stop.stopStart ? formatJourneyPeriod(stop.stopStart,stop.stopEnd) : 'Datas do destino (opcional)';
    button.setAttribute('aria-label',stop.stopStart ? `Datas do destino: ${button.textContent}` : button.textContent);
  });
}
if(planCityAccordionRoot && !planCityAccordionRoot.dataset.workspaceBound){
  planCityAccordionRoot.dataset.workspaceBound='true';
  planCityAccordionRoot.addEventListener('click',event=>{
    const period=event.target.closest('[data-stop-period]');
    if(period){Journeys.editStopPeriod(period.dataset.stopPeriod,period);return;}
    const remove=event.target.closest('[data-stop-remove]');if(remove){removePlanCityBlock(Number(remove.dataset.stopRemove));return;}
    const tab=event.target.closest('[data-stop-tab]');if(!tab)return;
    syncPlanCityAccordion(tab.dataset.stopTab,true);
  });
  planCityAccordionRoot.addEventListener('keydown',event=>{
    const tab=event.target.closest('[data-stop-tab]');
    if(!tab || !['ArrowLeft','ArrowRight','Home','End'].includes(event.key))return;
    const tabs=[...planCityAccordionRoot.querySelectorAll('[data-stop-tab]')];
    const index=tabs.indexOf(tab);
    const targets={ArrowLeft:(index-1+tabs.length)%tabs.length,ArrowRight:(index+1)%tabs.length,Home:0,End:tabs.length-1};
    const next=tabs[targets[event.key]];
    event.preventDefault();syncPlanCityAccordion(next.dataset.stopTab,true);next.focus();
  });
}
function ensurePlanCityRemoveButtons() {
  const root=planCityAccordionRoot;if(!root)return;
  const blocks=[...root.querySelectorAll('.city-block')];
  if(blocks.length<2){blocks.forEach(block=>block.querySelector('.remove-city-btn')?.remove());return;}
  blocks.forEach((block,index)=>{
    const header=block.querySelector('.city-block-header');if(!header)return;
    let remove=header.querySelector('.remove-city-btn');
    if(!remove){remove=document.createElement('button');remove.type='button';remove.className='remove-city-btn';remove.innerHTML='<i data-lucide="x"></i>';header.appendChild(remove);}
    const id=block.id.replace('plan-city-block-','');remove.onclick=null;remove.dataset.stopRemove=id;remove.setAttribute('aria-label',`Remover destino (${index+1})`);
  });
  refreshIcons();
}
const oldAddPlanCityBlock=addPlanCityBlock;
addPlanCityBlock=l=>{
  oldAddPlanCityBlock({...l,stopId:l?.stopId || crypto.randomUUID()});
  ensurePlanCityRemoveButtons();
  const added=state.formPlanCities.at(-1);if(added)syncPlanCityAccordion(added.id,true);
  updatePeriodSummary();
};
const oldRemovePlanCityBlock=removePlanCityBlock;
removePlanCityBlock=id=>{
  const wasSelected=planCityAccordionRoot?.dataset.selectedCityId===String(id);
  planCityAccordionRoot?.querySelector(`[data-stop-tab="${id}"]`)?.remove();
  oldRemovePlanCityBlock(id);
  ensurePlanCityRemoveButtons();
  state.formPlanCities.forEach(city=>refreshPlanCityTab(city.id));
  if(wasSelected)syncPlanCityAccordion(state.formPlanCities[0]?.id || '',true);else syncPlanCityAccordion();
  updatePeriodSummary();
};
const oldRenderPlanCityBlock=renderPlanCityBlock;
renderPlanCityBlock=id=>{
  oldRenderPlanCityBlock(id);
  const l=state.formPlanCities.find(l=>l.id===id),block=document.getElementById(`plan-city-block-${id}`);if(!l || !block)return;
  const header=block.querySelector('.city-block-header'),label=header?.querySelector('.city-block-label'),remove=header?.querySelector('.remove-city-btn'),grid=block.querySelector('.city-block-grid');
  if(header && label && grid){
    const period=document.createElement('button');
    period.type='button';period.className='secondary-action j-stop-period';
    period.dataset.stopPeriod=String(id);period.setAttribute('aria-haspopup','dialog');
    const number=label.textContent.replace(/\D/g,'') || '1';
    header.replaceChildren(...(remove ? [remove] : []));
    if(remove){remove.onclick=null;remove.dataset.stopRemove=String(id);remove.setAttribute('aria-label',`Remover destino (${number})`);}
    grid.querySelectorAll('.field').forEach(field=>{
      const control=field.querySelector('input,select'),fieldLabel=field.querySelector('label');
      if(control?.id && fieldLabel)fieldLabel.htmlFor=control.id;
    });
    const fields=document.createElement('div');fields.className='j-stop-fields';fields.id=`plan-city-fields-${id}`;grid.before(fields);fields.append(grid,period);
    const updateSummary=()=>refreshPlanCitySummary(id);
    [block.querySelector(`#plan-country-${id}`),block.querySelector(`#plan-region-${id}`),block.querySelector(`#plan-city-${id}`)].filter(Boolean).forEach(input=>{
      input.addEventListener('input',updateSummary);input.addEventListener('change',updateSummary);
    });
    updateSummary();
  }
  getPlanCityWorkspace();refreshPlanCityTab(id);
  syncPlanCityAccordion();updatePeriodSummary();
  refreshIcons();
};
const oldJourneyOpen=Journeys.open;
Journeys.open=(...args)=>{
  const result=oldJourneyOpen(...args);
  syncPlanCityAccordion(state.formPlanCities[0]?.id || '',true);
  return result;
};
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
