const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const M=require('../assets/journey-model.js'),R=require('../assets/journey-route.js'),C=require('../assets/city-search.js'),CITIES=require('../assets/cities-pt.js');
const search=(query,extra={})=>{const file=path.join('assets/data/cities',C.cityKey(query).slice(0,2)+'.json');return C.rankCities(query,{curated:CITIES,shard:fs.existsSync(file)?JSON.parse(fs.readFileSync(file)):{},...extra});};

test('cities are found by their Portuguese, local and English names',()=>{
 for(const [query,city,iso] of [['roma','Roma','IT'],['Veneza','Veneza','IT'],['venezia','Veneza','IT'],['florenca','Florença','IT'],['firenze','Florença','IT'],['Milão','Milão','IT'],['londres','Londres','GB'],['nova york','Nova York','US'],['buenos aires','Buenos Aires','AR'],['bogotá','Bogotá','CO'],['dubrovnik','Dubrovnik','HR'],['cracovia','Cracóvia','PL'],['porto de galinhas','Ipojuca','BR'],['são paulo','São Paulo','BR']]){
  const [first]=search(query);assert.equal(first?.city,city,query);assert.equal(first.iso,iso,query);assert.ok(Number.isFinite(first.lat) && Number.isFinite(first.lng),query);
 }
});
test('towns outside the curated list are found and a country narrows the search',()=>{
 assert.ok(search('abaetetuba').some(row=>row.city==='Abaetetuba' && row.region==='PA'));
 assert.ok(search('valencia',{country:'VE'}).every(row=>row.iso==='VE'));
});
test('names saved in English become Portuguese without moving namesakes',()=>{
 const names=C.createCityNames(CITIES);
 assert.equal(names.localize('IT',{city:'Florence',region:'Florence',lat:43.77,lng:11.25}).city,'Florença');
 assert.equal(names.localize('US',{city:'Florence',region:'Alabama',lat:34.8,lng:-87.7}).city,'Florence');
 assert.equal(names.localize('ES',{city:'Valencia',region:'Teruel',lat:43.5,lng:-8}).city,'Valencia');
 assert.equal(C.countryIso('Holanda'),'NL');assert.equal(C.countryIso('Itália'),'IT');
});
test('names joined by commas are separate people and appear once',()=>{
 assert.deepEqual(M.list('Ana Lima,Bia Souza,joao lucas;João Lucas'),['Ana Lima','Bia Souza','João Lucas']);
 assert.deepEqual(M.list(['Ana Lima, Bia Souza','ana lima']),['Ana Lima','Bia Souza']);
 assert.deepEqual(M.list('Tyler, The Creator, Dua Lipa'),['Tyler, The Creator','Dua Lipa']);
});
const euro=()=>[{city:'Madrid',destinationDays:3},{city:'Paris'},{city:'Nice'},{city:'Barcelona',destinationDays:2}];
test('days flow from one city to the next and fill the whole trip',()=>{
 const route=R.distribute(euro(),'2027-06-17','2027-07-07'),sum=R.summary(route,'2027-06-17','2027-07-07');
 assert.deepEqual([route[0].stopStart,route.at(-1).stopEnd],['2027-06-17','2027-07-07']);
 route.slice(1).forEach((stop,i)=>assert.equal(stop.stopStart,R.shift(route[i].stopEnd,1)));
 assert.equal(sum.used,21);assert.equal(sum.over,0);assert.equal(sum.open,0);
});
test('too many days are reported with the date that would fit',()=>{
 const route=R.chain([{destinationDays:5},{destinationDays:4}],'2027-06-17'),sum=R.summary(route,'2027-06-17','2027-06-22');
 assert.equal(sum.over,3);assert.equal(sum.last,'2027-06-25');
});
test('dates chosen by hand stay fixed when other cities change',()=>{
 const saved=R.markFixedDates([{stopStart:'2025-12-07',stopEnd:'2025-12-07'},{stopStart:'2025-12-09',stopEnd:'2025-12-09'},{stopStart:'2025-12-10',stopEnd:'2025-12-10'}],'2025-12-07');
 assert.deepEqual(saved.map(stop=>stop.stopDateOverride),[false,true,false]);
 const changed=R.chain(saved.map((stop,i)=>i?stop:{...stop,destinationDays:2}),'2025-12-07');
 assert.deepEqual(changed.map(stop=>stop.stopStart),['2025-12-07','2025-12-09','2025-12-10']);
});
test('a route built in the app is accepted by the server rules',()=>{
 const route=R.distribute(euro(),'2027-06-17','2027-07-07');
 const j=M.normalize({id:'x',name:'Euro',status:'planejada',startDate:'2027-06-17',endDate:'2027-07-07',locations:route.map((stop,i)=>({id:String(i),city:stop.city,country:'Espanha',startDate:stop.stopStart,endDate:stop.stopEnd,destinationDays:stop.destinationDays}))});
 assert.equal(j.locations.reduce((sum,stop)=>sum+M.destinationDays(j,stop),0),M.travelDays(j));
});

function spreadsheet(){
 const titles=['Id','Tags','Acompanhantes','Artistas','Localizacoes','Versao','Atualizado em'];
 const sheets={Viagens:[titles,['a','Show','Ana Lima,Bia Souza,joao lucas','Dua Lipa',JSON.stringify([{city:'Rio',travelers:['Ana Lima,Bia Souza,joao lucas']}]),1,''],['','','','','','',''],['b','Praia; Show','João Lucas','','[]',4,'']]};
 let copies=0;
 const chain=()=>new Proxy({}, {get:(_,name)=>name==='build'?()=>({}):()=>chain()});
 const sheet=name=>({getDataRange:()=>({getValues:()=>sheets[name].map(row=>row.slice())}),clearContents:()=>{sheets[name]=[];},setFrozenRows(){},getMaxRows:()=>100,
  getRange:(r,c)=>({setValues:rows=>{rows.forEach((row,i)=>{sheets[name][r-1+i]??=[];row.forEach((value,k)=>{sheets[name][r-1+i][c-1+k]=value;});});return chain();},setFontWeight:()=>chain(),setDataValidation(){}})});
 const ss={getSheetByName:name=>sheets[name]?sheet(name):null,insertSheet:name=>{sheets[name]=[];return sheet(name);},copy:()=>{copies++;return {getUrl:()=>'copia'};}};
 const context=vm.createContext({console:{log(){}},SpreadsheetApp:{getActiveSpreadsheet:()=>ss,flush(){},newDataValidation:chain},LockService:{getScriptLock:()=>({waitLock(){},releaseLock(){}})}});
 vm.runInContext(fs.readFileSync('apps-script/cadastros.js','utf8'),context);
 return {sheets,context,copies:()=>copies};
}
test('the Cadastros tab lists each name once, keeps edits and corrects every trip after a backup',()=>{
 const s=spreadsheet();s.context.criarCadastros();
 const people=()=>s.sheets.Cadastros.filter(row=>row[0]==='Pessoa').map(row=>[row[1],row[3]]);
 assert.deepEqual(people(),[['joao lucas',2],['Ana Lima',1],['Bia Souza',1]]);
 const row=s.sheets.Cadastros.find(item=>item[1]==='joao lucas');row[1]='João Lucas Reis';row[2]='joao lucas';
 s.context.criarCadastros();assert.equal(people().length,3);assert.deepEqual(people()[0],['João Lucas Reis',2]);
 assert.equal(s.context.corrigirNomesViagens(),2);assert.equal(s.copies(),1);
 assert.equal(s.sheets.Viagens[1][2],'Ana Lima; Bia Souza; João Lucas Reis');
 assert.deepEqual(JSON.parse(s.sheets.Viagens[1][4])[0].travelers,['Ana Lima','Bia Souza','João Lucas Reis']);
 assert.equal(s.sheets.Viagens[1][5],2);assert.equal(s.sheets.Viagens[3][1],'Praia; Show');
 assert.equal(s.context.corrigirNomesViagens(),0);assert.equal(s.copies(),1);
});
test('a connection counts as visited, takes no day and survives the fields of the sheet',()=>{
 const stop=(id,city,region,extra={})=>({id,city,region,country:'Brasil',...extra});
 const journey=locations=>({id:'j1',name:'Natal',status:'concluida',startDate:'2026-08-30',endDate:'2026-09-06',locations});
 const saved=M.normalize(journey([stop('a','Natal','RN'),stop('b','Brasília','DF',{connection:true,destinationDays:1,startDate:'2026-09-06',tags:['Praia']})]));
 assert.deepEqual([saved.locations[1].tags,saved.locations[1].destinationDays,saved.locations[1].startDate],[['Praia','Conexão'],null,'']);
 const {connection,...kept}=saved.locations[1];assert.equal(connection,true);
 const back=M.normalize(journey([saved.locations[0],kept]));
 assert.deepEqual(back,saved);
 assert.deepEqual(back.locations.map(l=>M.destinationDays(back,l)),[8,0]);
 const stay=M.normalize(journey([saved.locations[0],{...back.locations[1],connection:false}])).locations[1];
 assert.deepEqual([stay.tags,'connection' in stay],[['Praia'],false]);
});
test('the days of a route run past a connection',()=>{
 const route=R.chain([{city:'Natal',destinationDays:3},{city:'Brasília',connection:true},{city:'Recife',destinationDays:2}],'2026-08-30');
 assert.deepEqual(route.map(stop=>stop.stopStart),['2026-08-30','','2026-09-02']);
 const sum=R.summary(route,'2026-08-30','2026-09-03');assert.deepEqual([sum.used,sum.open,sum.over],[5,0,0]);
 assert.deepEqual(R.markFixedDates(route,'2026-08-30').map(stop=>stop.stopDateOverride),[false,false,false]);
 assert.deepEqual(R.distribute([{city:'A'},{city:'B',connection:true},{city:'C'}],'2026-01-01','2026-01-04').map(stop=>stop.destinationDays),[2,null,2]);
});
