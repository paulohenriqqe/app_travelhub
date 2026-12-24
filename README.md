# TravelHub

No aplicativo, cada viagem se chama **momento**; a planilha continua usando a aba `Viagens`.

Viagens planejadas, concluídas e canceladas compartilham um cadastro. O aplicativo lê e grava a aba `Viagens` pelo Apps Script. Home, mapas e gráficos usam apenas viagens concluídas.

Se a leitura da integração estiver indisponível, o aplicativo pode consultar a mesma aba `Viagens` pelo CSV já publicado da planilha. Esse modo aparece como **Conexão instável**. As gravações continuam apontadas exclusivamente para a integração v2 publicada e exigem confirmação; nenhuma ação grava nas abas antigas.

Se a resposta de gravação se perder, a confirmação alternativa exige que a planilha contenha o identificador exato da solicitação, a versão esperada e todos os dados enviados. Uma leitura antiga, outro pedido ou uma edição concorrente não confirmam sucesso. Enquanto esse recibo não estiver disponível, o formulário preserva os dados e permite repetir o mesmo pedido.

A interface abre antes das consultas. Os dados confirmados ficam em cache neste navegador por até sete dias, sem as linhas brutas de origem nem os recibos. As duas leituras da base são iniciadas em paralelo; dados mais antigos não substituem versões já salvas. O histórico do planejamento permanece preservado e é acessado nos detalhes em **Histórico da viagem**.

## Cidades e nomes

- A busca usa os nomes em português de `tools/city-names-pt.txt` e a base mundial em `assets/data/cities`. Para incluir ou corrigir uma cidade, edite o arquivo e execute `node tools/build-city-search.cjs`.
- Cidades antigas gravadas em inglês, como "Florence", aparecem como "Florença" e são regravadas assim quando a viagem é editada.
- `tools/simplify-geo.cjs` gera as versões leves dos mapas a partir dos arquivos originais.

### Aba Cadastros

`apps-script/cadastros.js` é independente do código publicado. No projeto do Apps Script, crie um arquivo novo, cole o conteúdo e execute:

1. `criarCadastros`: cria a aba **Cadastros**, com um nome por linha e a quantidade de viagens. Pode ser executada de novo; as edições são mantidas.
2. Revise a aba. Para juntar duas grafias, deixe o nome certo em **Nome**, escreva a outra em **Outros nomes** e apague a linha repetida.
3. `corrigirNomesViagens`: cria uma cópia da planilha e aplica os nomes em todas as viagens.

O app funciona sem essa aba. Para que ele também sugira os nomes dela, acrescente `catalog: listarCadastros_()` à resposta de `list_journeys` e publique uma nova versão da implantação.

## Validação

```sh
node --test tests/*.test.cjs
node tools/build-apps-script.cjs ../TravelHub-v2.gs
```

Para verificar a migração com uma cópia local das duas bases, mantenha os dados pessoais fora do repositório:

```sh
node tools/validate-migration.cjs ../legacy-fixture.json ../migrated-fixture.json
node tools/dev-server.cjs ../migrated-fixture.json
```

O servidor de teste abre em `http://localhost:8765`. Ele substitui a integração somente na resposta local, sem alterar a configuração publicada. Os dados de teste ficam em memória.

## Publicação da base única

1. Salvar uma cópia do código original do Apps Script e da planilha.
2. Colar o arquivo produzido por `build-apps-script.cjs` no projeto vinculado à planilha.
3. Executar `validarMigracao`: cria uma cópia da planilha, migra e repete a operação para verificar idempotência. O resultado esperado é 33 viagens e 37 paradas. O endereço da cópia aparece no registro de execução.
4. Executar `publicarMigracao` somente após a validação. A função verifica que a origem não mudou, cria um backup integral e ativa `Viagens`. As abas antigas permanecem recuperáveis no backup e no histórico da planilha.
5. Atualizar a implantação existente do Apps Script para uma nova versão, preservando endereço e permissões. Conferir a resposta de `?action=list_journeys` com `schemaVersion: 2`.
6. Publicar a versão do aplicativo no GitHub Pages, mantendo `GOOGLE_SCRIPT_URL` apontado para a implantação existente.

As propriedades `MIGRATION_TEST_URL` e `MIGRATION_BACKUP_URL` do projeto registram os endereços das cópias. O arquivo `Origem` de cada viagem guarda todas as linhas históricas correspondentes. A migração interrompe a execução se os totais da origem mudarem e não deve ser reaplicada sobre uma base diferente sem revisão.

## Reversão

Restaurar as duas abas da cópia integral, voltar a implantação anterior do Apps Script e reverter a alteração do aplicativo. Não restaurar apenas o aplicativo enquanto a base única estiver ativa. Preservar e reconciliar qualquer viagem criada após a migração antes de reverter dados.

## Contrato

- `GET ?action=list_journeys`: retorna `ok`, `schemaVersion: 2` e `journeys`.
- `POST save_journey`: recebe `schemaVersion: 2`, `requestId` e `payload: { journey, expectedVersion }`. Retorna o cadastro persistido e sua versão.
- IDs de viagens e paradas são independentes e permanentes. A gravação usa bloqueio e controle de versão; repetir o mesmo pedido devolve o cadastro já salvo.
- Concluir mantém o planejamento original. Reabrir ou cancelar preserva o histórico. Datas passadas nunca concluem uma viagem automaticamente.
- A duração do MSC Seaside considera somente as datas das paradas registradas. Dias sem evidência não são preenchidos.
- Use o editor do aplicativo para alterar viagens e paradas. As colunas estruturadas da planilha ficam ocultas para reduzir alterações acidentais.

Não publicar cópias de planilhas, respostas da integração ou arquivos com dados pessoais no repositório.
