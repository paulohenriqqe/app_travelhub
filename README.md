# TravelHub

App pessoal para guardar viagens e passeios, chamados de **momentos**: os que já aconteceram e os que vêm aí, com mapa e calendário.

**Abrir o app:** https://paulohenriqqe.github.io/app_travelhub/

## Como funciona

- O site é publicado pelo GitHub Pages. O que está na `main` é o que está no ar, sem etapa de montagem.
- Os momentos ficam na aba `Viagens` de uma planilha do Google. O app lê e grava pelo Apps Script ligado a ela, que é editado na própria planilha.
- Se essa ligação falhar, o app lê a planilha publicada em CSV e fica só para leitura até voltar.
- Cada navegador guarda uma cópia por até sete dias, para abrir rápido.

Use o app para mudar os momentos. Na planilha há colunas ocultas que ele controla.

## O que tem aqui

| Pasta ou arquivo | Para que serve |
| --- | --- |
| `index.html` | A página, os endereços da planilha e o número da versão |
| `assets/` | Visual (`app.css`), código (um arquivo por assunto), mapas (`geo/`) e cidades (`data/`) |
| `tests/` | Testes automáticos |
| `tools/` | Servidor de teste e geradores da busca de cidades, do mapa leve e dos ícones |
| `AGENTS.md` | Regras de visual e de código para quem for mexer |

## Mexer no app

```sh
node --test tests/*.cjs                       # testes
node tools/dev-server.cjs momentos.json       # abre em http://localhost:8765 com dados de teste
```

O arquivo de teste tem o formato `{"ok": true, "schemaVersion": 2, "journeys": []}`. Nada do que for salvo ali vai para a planilha. Não coloque dados pessoais no repositório.

Para incluir ou corrigir o nome de uma cidade, edite `tools/city-names-pt.txt` e rode `node tools/build-city-search.cjs`.

## Créditos

Cidades: [Countries States Cities Database](https://github.com/dr5hn/countries-states-cities-database) (ODbL v1.0), municípios do IBGE e coordenadas de [kelvins/Municipios-Brasileiros](https://github.com/kelvins/Municipios-Brasileiros) (MIT). Ícones: [Lucide](https://lucide.dev) (ISC). Mapa: [Leaflet](https://leafletjs.com).
