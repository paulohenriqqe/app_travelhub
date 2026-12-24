/* Aba "Cadastros": uma lista única de pessoas, tags e artistas.
   Arquivo independente: some ao projeto do Apps Script, sem substituir o que já está publicado.
   1. criarCadastros        cria ou atualiza a aba, separando os nomes que estão juntos.
   2. corrigirNomesViagens  faz uma cópia da planilha e aplica os nomes da aba em todas as viagens. */
const CADASTRO_COLUNAS = ['Tipo', 'Nome', 'Outros nomes', 'Viagens', 'Mostrar no app'];
const CADASTRO_TIPOS = [
  { tipo: 'Pessoa', coluna: 'Acompanhantes', campo: 'travelers', lista: 'companions' },
  { tipo: 'Tag', coluna: 'Tags', campo: 'tags', lista: 'tags' },
  { tipo: 'Artista', coluna: 'Artistas', campo: 'artists', lista: 'artists' }
];
const CADASTRO_NOMES_COM_VIRGULA = ['Tyler, The Creator', 'Earth, Wind & Fire', 'Crosby, Stills & Nash', 'Emerson, Lake & Palmer', 'Peter, Paul and Mary'];

function cadastroChave_(nome) { return String(nome == null ? '' : nome).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ').trim(); }
function cadastroSeparar_(valor) {
  const partes = [];
  (Array.isArray(valor) ? valor : [valor]).forEach(item => {
    let texto = String(item == null ? '' : item);
    CADASTRO_NOMES_COM_VIRGULA.forEach((nome, i) => { texto = texto.split(nome).join(`\u0001${i}\u0001`); });
    texto.split(/[;,\n]+/).forEach(parte => {
      const nome = parte.replace(/\u0001(\d+)\u0001/g, (_, i) => CADASTRO_NOMES_COM_VIRGULA[i]).replace(/\s+/g, ' ').trim();
      if (nome) partes.push(nome);
    });
  });
  return partes;
}
function cadastroLer_(ss) {
  const aba = ss.getSheetByName('Cadastros');
  if (!aba) return [];
  const linhas = aba.getDataRange().getValues(), titulos = linhas[0].map(String);
  if (CADASTRO_COLUNAS.some(coluna => !titulos.includes(coluna))) throw new Error('A aba Cadastros perdeu alguma coluna. Confira os títulos: ' + CADASTRO_COLUNAS.join(', ') + '.');
  const valor = (linha, coluna) => linha[titulos.indexOf(coluna)];
  return linhas.slice(1).filter(linha => String(valor(linha, 'Nome')).trim()).map(linha => ({
    tipo: String(valor(linha, 'Tipo')).trim(), nome: String(valor(linha, 'Nome')).trim(), outros: cadastroSeparar_(valor(linha, 'Outros nomes')), viagens: 0,
    mostrar: !/^n/i.test(String(valor(linha, 'Mostrar no app')).trim())
  }));
}
/* Chave de qualquer grafia -> cadastro correspondente. */
function cadastroIndice_(itens) {
  const indice = new Map();
  itens.forEach(item => [item.nome].forEach(nome => indice.set(`${item.tipo}|${cadastroChave_(nome)}`, item)));
  itens.forEach(item => item.outros.forEach(nome => { const chave = `${item.tipo}|${cadastroChave_(nome)}`; if (!indice.has(chave)) indice.set(chave, item); }));
  return indice;
}
function cadastroViagens_(ss) {
  const aba = ss.getSheetByName('Viagens');
  if (!aba) throw new Error('A aba Viagens não foi encontrada.');
  const linhas = aba.getDataRange().getValues(), titulos = linhas[0].map(String);
  ['Id', 'Localizacoes', 'Versao', 'Atualizado em', ...CADASTRO_TIPOS.map(t => t.coluna)].forEach(coluna => { if (!titulos.includes(coluna)) throw new Error(`A coluna ${coluna} não foi encontrada na aba Viagens.`); });
  return { aba, linhas, coluna: nome => titulos.indexOf(nome) };
}
function criarCadastros() {
  const trava = LockService.getScriptLock(); trava.waitLock(20000);
  try {
    const ss = SpreadsheetApp.getActiveSpreadsheet(), { linhas, coluna } = cadastroViagens_(ss), itens = cadastroLer_(ss), indice = cadastroIndice_(itens);
    linhas.slice(1).filter(linha => linha[0]).forEach(linha => CADASTRO_TIPOS.forEach(({ tipo, coluna: titulo }) => {
      const contados = new Set();
      cadastroSeparar_(linha[coluna(titulo)]).forEach(nome => {
        const chave = `${tipo}|${cadastroChave_(nome)}`;
        if (!indice.has(chave)) { const novo = { tipo, nome, outros: [], viagens: 0, mostrar: true }; itens.push(novo); indice.set(chave, novo); }
        const item = indice.get(chave);
        if (!contados.has(item)) { contados.add(item); item.viagens++; }
      });
    }));
    const ordem = CADASTRO_TIPOS.map(t => t.tipo);
    itens.sort((a, b) => ordem.indexOf(a.tipo) - ordem.indexOf(b.tipo) || b.viagens - a.viagens || a.nome.localeCompare(b.nome));
    const aba = ss.getSheetByName('Cadastros') || ss.insertSheet('Cadastros');
    const tabela = [CADASTRO_COLUNAS, ...itens.map(item => [item.tipo, item.nome, item.outros.join('; '), item.viagens, item.mostrar ? 'Sim' : 'Não'])];
    aba.clearContents();
    aba.getRange(1, 1, tabela.length, CADASTRO_COLUNAS.length).setValues(tabela);
    aba.setFrozenRows(1);
    aba.getRange(1, 1, 1, CADASTRO_COLUNAS.length).setFontWeight('bold').setBackground('#0A2F4C').setFontColor('#ffffff');
    const lista = valores => SpreadsheetApp.newDataValidation().requireValueInList(valores, true).setAllowInvalid(false).build();
    aba.getRange(2, 1, Math.max(aba.getMaxRows() - 1, 1), 1).setDataValidation(lista(ordem));
    aba.getRange(2, 5, Math.max(aba.getMaxRows() - 1, 1), 1).setDataValidation(lista(['Sim', 'Não']));
    SpreadsheetApp.flush();
    console.log(`${itens.length} nomes na aba Cadastros.`);
    return itens.length;
  } finally { trava.releaseLock(); }
}
function corrigirNomesViagens() {
  const trava = LockService.getScriptLock(); trava.waitLock(20000);
  try {
    const ss = SpreadsheetApp.getActiveSpreadsheet(), itens = cadastroLer_(ss);
    if (!itens.length) throw new Error('Execute criarCadastros antes.');
    const indice = cadastroIndice_(itens), { aba, linhas, coluna } = cadastroViagens_(ss), agora = new Date().toISOString();
    const corrigir = (tipo, valor) => [...new Set(cadastroSeparar_(valor).map(nome => (indice.get(`${tipo}|${cadastroChave_(nome)}`) || { nome }).nome))];
    const mudancas = [];
    linhas.slice(1).forEach((linha, i) => {
      if (!linha[0]) return;
      const nova = linha.slice(), locais = JSON.parse(linha[coluna('Localizacoes')] || '[]');
      CADASTRO_TIPOS.forEach(({ tipo, coluna: titulo, campo }) => {
        nova[coluna(titulo)] = corrigir(tipo, linha[coluna(titulo)]).join('; ');
        locais.forEach(local => { if (local[campo]) local[campo] = corrigir(tipo, local[campo]); });
      });
      nova[coluna('Localizacoes')] = JSON.stringify(locais);
      const alteradas = ['Localizacoes', ...CADASTRO_TIPOS.map(t => t.coluna)].filter(titulo => nova[coluna(titulo)] !== linha[coluna(titulo)]);
      if (alteradas.length) mudancas.push({ linha: i + 2, valores: [...alteradas.map(titulo => [coluna(titulo), nova[coluna(titulo)]]), [coluna('Versao'), Number(linha[coluna('Versao')]) + 1], [coluna('Atualizado em'), agora]] });
    });
    if (!mudancas.length) { console.log('Todos os nomes já estão corretos.'); return 0; }
    const copia = ss.copy('TravelHub: cópia antes de corrigir nomes');
    mudancas.forEach(({ linha, valores }) => valores.forEach(([indiceColuna, valor]) => aba.getRange(linha, indiceColuna + 1, 1, 1).setValues([[valor]])));
    SpreadsheetApp.flush();
    console.log(`${mudancas.length} viagens corrigidas. Cópia de segurança: ${copia.getUrl()}`);
    return mudancas.length;
  } finally { trava.releaseLock(); }
}
/* Opcional: acrescente "catalog: listarCadastros_()" à resposta de list_journeys para o app sugerir estes nomes. */
function listarCadastros_() {
  return cadastroLer_(SpreadsheetApp.getActiveSpreadsheet()).filter(item => item.mostrar).map(item => ({ list: (CADASTRO_TIPOS.find(t => t.tipo === item.tipo) || {}).lista, name: item.nome })).filter(item => item.list);
}
