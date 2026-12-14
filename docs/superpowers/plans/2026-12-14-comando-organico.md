# Comando Orgânico Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Criar a página `/organico`, com um card na aba Marketing, listando todos os leads e negócios do Pipedrive com Origem "Google Orgânico".

**Architecture:** O browser lê o Pipedrive direto (padrão do Comando B2C). Os negócios vêm de `/api/v2/deals?filter_id=<filtro "Hub · Orgânico">`. Os leads vêm de `/v1/leads` filtrados no cliente pela Origem. A lógica pura (normalizar, juntar, filtrar, contar) fica em `src/lib/organico.js`, com testes `node:test`.

**Tech Stack:** React 18 + Vite, react-router-dom 7, API REST do Pipedrive, `node --test`.

**Spec:** `docs/superpowers/specs/2026-12-14-comando-organico-design.md`

## Global Constraints

- Orgânico = campo `c97837bdad4790ce74faec90894706ee98f4ad93` igual a `299` ("Google Orgânico"). Nada além disso entra.
- Leads: o endpoint é `https://api.pipedrive.com/v1/leads`. `/api/v1/leads` não funciona.
- Token: `VITE_PIPEDRIVE_TOKEN`, que já existe. Não criar variável de ambiente nova.
- Paleta: teal `#08373F`, laranja `#CB5B36`/`#FE8F20`, creme `#F5F0EB`. Títulos em `Barlow Condensed` itálico 900, corpo em `Lato`.
- Topbar com eyebrow "Pekatê Brasil · Marketing" e título "Comando *Orgânico*".
- Atualizar a cada `REFRESH_INTERVAL_MINUTES` (30), vindo de `src/config/pipedrive.js`.
- Git: trabalhar na branch `feat/comando-organico`. Fazer push para `review` e `origin`. Merge e deploy **só com confirmação explícita**.

## Review Focus

- Lead convertido em negócio (`lead.deal_id` preenchido) aparece **uma vez só**, como negócio. Teste: `mergeOrganico` deduplica.
- Lead cujo `deal_id` aponta para um negócio que não veio no filtro continua aparecendo como lead. Teste em `mergeOrganico`.
- Negócio sem pessoa ou sem dono (`person_id`/`owner_id` nulo) não quebra a lista: mostra "—". Teste em `normalizeDeal`.
- Falha da API depois de já ter carregado dados mantém os dados anteriores e mostra "⚠ falha ao atualizar" (padrão do `useEventosData`).
- Filtro "Todos" no ano mostra todas as entradas desde 2020. Teste em `filterOrganico`.

---

### Task 1: Lógica pura do orgânico

**Files:**
- Create: `src/lib/organico.js`
- Test: `src/lib/organico.test.js`

**Interfaces:**
- Produces:
  - `ORIGEM_FIELD = 'c97837bdad4790ce74faec90894706ee98f4ad93'`, `ORIGEM_ORGANICO = 299`
  - `isOrganico(item) -> boolean`: lê `item.custom_fields?.[ORIGEM_FIELD]` (negócio v2) ou `item[ORIGEM_FIELD]` (lead v1).
  - `normalizeDeal(deal, { pipelines, users }) -> Entry`
  - `normalizeLead(lead, { users, leadLabels }) -> Entry`
  - `Entry = { key, tipo: 'negocio'|'lead', id, nome, programa, entrada (ISO), ano (number), vendedor, situacao: 'caixa'|'aberto'|'ganho'|'perdido', motivoPerda, url, dealId }`
  - `mergeOrganico(dealEntries, leadEntries) -> Entry[]`: remove os leads cujo `dealId` já está entre os negócios e ordena por `entrada` desc.
  - `filterOrganico(entries, { ano: number|'todos', programa: string|'todos', situacao: string|'todos' }) -> Entry[]`
  - `countOrganico(entries) -> { total, caixa, aberto, ganho, perdido }`

- [ ] **Step 1: Escrever os testes que devem falhar.** Em `src/lib/organico.test.js` (`node:test` + `assert/strict`, mesmo estilo de `tvPrograms.test.js`):
  - `isOrganico` dá true para `{custom_fields:{[F]:299}}` e para `{[F]:299}`. Dá false para 370, null e campo ausente.
  - `normalizeDeal` com `status:'lost', lost_reason:'Sem retorno', pipeline_id:84, owner_id:1, add_time:'2026-04-02T10:00:00Z'`, `pipelines={84:'2026 - FDC - Pós-Negócios (T12)'}` e `users={1:'Fernando'}` resulta em `situacao:'perdido'`, `motivoPerda:'Sem retorno'`, `programa:'2026 - FDC - Pós-Negócios (T12)'`, `vendedor:'Fernando'`, `ano:2026` e `url:'https://pekate.pipedrive.com/deal/<id>'`. `owner_id:null` resulta em `vendedor:'—'`. O título do negócio vira `nome`.
  - `normalizeLead` resulta em `situacao:'caixa'`, `url:'https://pekate.pipedrive.com/leads/inbox/<id>'`. O programa vem do nome da primeira etiqueta. Sem etiqueta, vem de `lead.channel_id` (ex.: `'PDD'`). Sem nenhum dos dois, fica `'—'`.
  - `mergeOrganico`: um lead com `dealId:10` some quando existe um negócio de id 10. Um lead com `dealId:99` sem negócio correspondente fica. O resultado sai ordenado por `entrada` desc.
  - `filterOrganico`: `ano:'todos'` devolve tudo. `ano:2026` remove 2025. `situacao:'caixa'` só devolve leads.
  - `countOrganico` conta cada situação, e `total` é igual à soma.
- [ ] **Step 2:** `node --test src/lib/organico.test.js`. Esperado: FAIL (módulo inexistente).
- [ ] **Step 3: Implementar `src/lib/organico.js`.** As URLs usam `buildPipedriveDealUrl` de `src/config/pipedrive.js`, e para lead usam `https://${PIPEDRIVE_COMPANY_DOMAIN}.pipedrive.com/leads/inbox/${id}`. A `key` é `` `${tipo}-${id}` ``.
- [ ] **Step 4:** `node --test src/lib/organico.test.js`. Esperado: todos PASS.
- [ ] **Step 5: Commit:** `git add src/lib/organico.js src/lib/organico.test.js && git commit -m "feat: logica pura do Comando Organico"`

### Task 2: Filtro no Pipedrive + busca de dados

**Files:**
- Create: `src/config/organico.js`, `src/services/organicoApi.js`, `src/hooks/useOrganicoData.js`

**Interfaces:**
- Consumes: Task 1 (`isOrganico`, `normalizeDeal`, `normalizeLead`, `mergeOrganico`).
- Produces:
  - `ORGANICO_DEAL_FILTER_ID` (número) em `src/config/organico.js`
  - `fetchOrganicoRaw() -> Promise<{ deals, leads, pipelines: {[id]:name}, users: {[id]:name}, leadLabels: {[uuid]:name} }>`
  - `useOrganicoData() -> { data: Entry[], loading, error, lastUpdated, refresh }`

- [ ] **Step 1: Criar o filtro no Pipedrive** (aprovado pelo usuário). Fazer `POST /v1/filters` com `{ name: 'Hub · Orgânico', type: 'deals', conditions: { glue:'and', conditions:[{ glue:'and', conditions:[{ object:'deal', field_id:<id numérico do campo Origem, via GET /v1/dealFields>, operator:'=', value:299 }]}, { glue:'or', conditions:[] }]}}`. Conferir com `GET /api/v2/deals?filter_id=<id>&limit=500`. Esperado: 177 negócios no total e 50 com `add_time` em 2026, que é a contagem do levantamento. Gravar o id em `src/config/organico.js`.
- [ ] **Step 2: Implementar `fetchOrganicoRaw`.**
  - Negócios: paginar `/api/v2/deals?filter_id=` por cursor (mesmo laço de `fetchAllDealsByPipeline`).
  - Leads: paginar `/v1/leads` por `start`/`next_start` e manter só os que passam em `isOrganico`.
  - Mapas de nome: `/api/v1/pipelines`, `/api/v1/users` e `/v1/leadLabels`.
  - Tudo em paralelo com `Promise.all`.
- [ ] **Step 3: Implementar `useOrganicoData`.** Copiar o padrão de `useEventosData`: mantém os dados anteriores em caso de erro e atualiza a cada `REFRESH_INTERVAL_MINUTES`. Montar com `mergeOrganico(deals.map(normalizeDeal), leads.map(normalizeLead))`.
- [ ] **Step 4: Verificar.** Rodar um script de checagem em Node no scratchpad que importa `fetchOrganicoRaw` com o token do `.env`. Esperado: 4 leads hoje, todos com Origem 299.
- [ ] **Step 5: Commit:** `git commit -m "feat: busca de leads e negocios organicos no Pipedrive"`

### Task 3: Página, rota e card

**Files:**
- Create: `src/pages/ComandoOrganico.jsx`, `src/pages/comando-organico.css`
- Modify: `src/main.jsx` (rota `/organico`), `src/pages/PktHub.jsx:1426-1444` (card)

**Interfaces:**
- Consumes: `useOrganicoData`, `filterOrganico`, `countOrganico`.

- [ ] **Step 1: Montar a página.**
  - Topbar igual à de `ComandoEventos.jsx`: ← volta para `/pkt-hub`, botão ⟳ chama `refresh`, e "⚠ falha ao atualizar" aparece quando há `error`.
  - Contadores na topbar: total, na caixa de entrada, em aberto, ganhos e perdidos. Clicar num contador aplica o filtro de situação correspondente.
  - Barra de filtros com três `<select>`:
    - Ano: padrão = ano atual, com opção "Todos". Os anos vêm dos dados.
    - Programa: "Todos" + valores únicos de `programa`.
    - Situação: Todas, Na caixa de entrada, Aberto, Ganho, Perdido.
  - Tabela com as colunas Nome, Programa, Entrada (dd/mm/aaaa), Vendedor, Situação (badge colorido, com o motivo da perda em texto menor) e link "Abrir ↗" (`target="_blank"`).
  - Estados de tela: "Carregando..." no primeiro carregamento e "Nenhum lead orgânico nesse filtro." quando a lista vier vazia.
- [ ] **Step 2: Rota e card.**
  - Rota: `<Route path="/organico" element={<ComandoOrganico />} />`.
  - Card na seção Marketing com ícone 🌱, título "Comando Orgânico", descrição "Todos os leads que entraram pelo orgânico (formulários do site), da caixa de entrada ao fechamento." e status "Ao vivo".
- [ ] **Step 3: Verificar.**
  - `npm run build`: sem erros.
  - `npm run dev`. Com o Playwright, abrir `/pkt-hub` → Marketing (o card aparece) → `/organico`.
  - Conferir que os 4 leads atuais aparecem como "Na caixa de entrada" e que o filtro 2026 + Todas mostra 50 negócios + 4 leads.
  - Tirar screenshot. Console sem erros.
- [ ] **Step 4: Commit + push nos dois remotes:** `git commit -m "feat: Comando Organico na aba Marketing"` e `git push review feat/comando-organico && git push origin feat/comando-organico`. Depois **pedir confirmação** para o merge e o deploy (fluxo do CLAUDE.md).
