import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  ORIGEM_FIELD,
  isOrganico,
  normalizeDeal,
  normalizeLead,
  mergeOrganico,
  filterOrganico,
  countOrganico,
  buildOrganicoEntries,
  seriePorPeriodo,
  programaCurto,
  seriePorPrograma,
} from './organico.js'

const F = ORIGEM_FIELD

test('isOrganico reconhece Origem 299 no negócio (custom_fields) e no lead (raiz)', () => {
  assert.equal(isOrganico({ custom_fields: { [F]: 299 } }), true)
  assert.equal(isOrganico({ [F]: 299 }), true)
  assert.equal(isOrganico({ custom_fields: { [F]: 370 } }), false)
  assert.equal(isOrganico({ custom_fields: { [F]: null } }), false)
  assert.equal(isOrganico({ custom_fields: {} }), false)
  assert.equal(isOrganico({}), false)
})

const ctx = { pipelines: { 84: '2026 - FDC - Pós-Negócios (T12)' }, users: { 1: 'Fernando' } }

test('normalizeDeal monta a linha de um negócio perdido', () => {
  const e = normalizeDeal(
    { id: 123, title: 'PGN - Maria', status: 'lost', lost_reason: 'Sem retorno', pipeline_id: 84, owner_id: 1, add_time: '2026-04-02T10:00:00Z' },
    ctx,
  )
  assert.equal(e.key, 'negocio-123')
  assert.equal(e.tipo, 'negocio')
  assert.equal(e.nome, 'PGN - Maria')
  assert.equal(e.situacao, 'perdido')
  assert.equal(e.motivoPerda, 'Sem retorno')
  assert.equal(e.programa, 'Pós-Gestão')
  assert.equal(e.vendedor, 'Fernando')
  assert.equal(e.ano, 2026)
  assert.equal(e.entrada, '2026-04-02T10:00:00Z')
  assert.equal(e.url, 'https://pekate.pipedrive.com/deal/123')
  assert.equal(e.dealId, 123)
})

test('normalizeDeal sem dono e funil desconhecido mostra "—"; open/won viram aberto/ganho', () => {
  const base = { id: 5, title: 'X', pipeline_id: 999, owner_id: null, add_time: '2025-01-01T00:00:00Z' }
  const aberto = normalizeDeal({ ...base, status: 'open' }, ctx)
  assert.equal(aberto.vendedor, '—')
  assert.equal(aberto.programa, '—')
  assert.equal(aberto.situacao, 'aberto')
  assert.equal(aberto.motivoPerda, null)
  assert.equal(normalizeDeal({ ...base, status: 'won' }, ctx).situacao, 'ganho')
})

test('normalizeLead: caixa de entrada, programa pela etiqueta, senão pelo formulário', () => {
  const lctx = { users: { 1: 'Fernando' }, leadLabels: { 'uuid-c': 'C-Level' } }
  const lead = { id: 'abc', title: 'Bruno Arias', owner_id: 1, label_ids: ['uuid-c'], channel_id: 'C-LEVEL', add_time: '2026-12-13T02:03:43.782Z', deal_id: null }
  const e = normalizeLead(lead, lctx)
  assert.equal(e.key, 'lead-abc')
  assert.equal(e.tipo, 'lead')
  assert.equal(e.situacao, 'caixa')
  assert.equal(e.programa, 'C-Level')
  assert.equal(e.vendedor, 'Fernando')
  assert.equal(e.url, 'https://pekate.pipedrive.com/leads/inbox/abc')
  assert.equal(e.ano, 2026)
  assert.equal(e.dealId, null)
  assert.equal(normalizeLead({ ...lead, label_ids: [] }, lctx).programa, 'C-Level')
  assert.equal(normalizeLead({ ...lead, label_ids: [], channel_id: null }, lctx).programa, '—')
})

const entry = (over) => ({ key: over.tipo + '-' + over.id, dealId: null, ...over })

test('mergeOrganico tira lead já convertido, mantém lead órfão e ordena por entrada desc', () => {
  const deals = [entry({ tipo: 'negocio', id: 10, dealId: 10, entrada: '2026-01-01T00:00:00Z' })]
  const leads = [
    entry({ tipo: 'lead', id: 'a', dealId: 10, entrada: '2026-12-01T00:00:00Z' }),
    entry({ tipo: 'lead', id: 'b', dealId: 99, entrada: '2026-12-05T00:00:00Z' }),
  ]
  const out = mergeOrganico(deals, leads)
  assert.deepEqual(out.map((e) => e.key), ['lead-b', 'negocio-10'])
})

const amostra = [
  { key: '1', ano: 2026, programa: 'GECOM', situacao: 'caixa' },
  { key: '2', ano: 2026, programa: 'LDI', situacao: 'perdido' },
  { key: '3', ano: 2025, programa: 'LDI', situacao: 'ganho' },
  { key: '4', ano: 2020, programa: 'GECOM', situacao: 'aberto' },
]

test('filterOrganico filtra por ano, programa e situação; "todos" não filtra', () => {
  const todos = { ano: 'todos', programa: 'todos', situacao: 'todos' }
  assert.equal(filterOrganico(amostra, todos).length, 4)
  assert.deepEqual(filterOrganico(amostra, { ...todos, ano: 2026 }).map((e) => e.key), ['1', '2'])
  assert.deepEqual(filterOrganico(amostra, { ...todos, programa: 'LDI' }).map((e) => e.key), ['2', '3'])
  assert.deepEqual(filterOrganico(amostra, { ...todos, situacao: 'caixa' }).map((e) => e.key), ['1'])
})

test('countOrganico conta cada situação e o total é a soma', () => {
  assert.deepEqual(countOrganico(amostra), { total: 4, caixa: 1, aberto: 1, ganho: 1, perdido: 1 })
  assert.deepEqual(countOrganico([]), { total: 0, caixa: 0, aberto: 0, ganho: 0, perdido: 0 })
})

test('buildOrganicoEntries descarta negócio não orgânico mesmo que o filtro do Pipedrive traga', () => {
  const raw = {
    deals: [
      { id: 1, title: 'A', status: 'open', pipeline_id: 84, owner_id: 1, add_time: '2026-01-01T00:00:00Z', custom_fields: { [F]: 299 } },
      { id: 2, title: 'B', status: 'open', pipeline_id: 84, owner_id: 1, add_time: '2026-01-02T00:00:00Z', custom_fields: { [F]: 370 } },
    ],
    leads: [
      { id: 'x', title: 'L', owner_id: 1, add_time: '2026-12-01T00:00:00Z', [F]: 299 },
      { id: 'y', title: 'M', owner_id: 1, add_time: '2026-12-02T00:00:00Z', [F]: 274 },
    ],
    pipelines: {}, users: {}, leadLabels: {},
  }
  assert.deepEqual(buildOrganicoEntries(raw).map((e) => e.key), ['lead-x', 'negocio-1'])
})

test('seriePorPeriodo com ano: 12 meses, cada um com as situações e o total', () => {
  const es = [
    { ano: 2026, entrada: '2026-01-10T12:00:00Z', situacao: 'perdido' },
    { ano: 2026, entrada: '2026-01-20T12:00:00Z', situacao: 'ganho' },
    { ano: 2026, entrada: '2026-12-06T12:00:00Z', situacao: 'caixa' },
    { ano: 2025, entrada: '2025-03-01T12:00:00Z', situacao: 'aberto' },
  ]
  const s = seriePorPeriodo(es, 2026)
  assert.equal(s.length, 12)
  assert.deepEqual(s[0], { periodo: 'jan', caixa: 0, aberto: 0, ganho: 1, perdido: 1, total: 2 })
  assert.deepEqual(s[11], { periodo: 'dez', caixa: 1, aberto: 0, ganho: 0, perdido: 0, total: 1 })
  assert.equal(s[5].total, 0)
})

test('seriePorPeriodo com "todos": uma barra por ano, do primeiro ao último, sem pular ano vazio', () => {
  const es = [
    { ano: 2020, entrada: '2020-05-01T12:00:00Z', situacao: 'perdido' },
    { ano: 2023, entrada: '2023-05-01T12:00:00Z', situacao: 'ganho' },
  ]
  const s = seriePorPeriodo(es, 'todos')
  assert.deepEqual(s.map((p) => p.periodo), ['2020', '2021', '2022', '2023'])
  assert.equal(s[1].total, 0)
  assert.equal(s[3].ganho, 1)
  assert.deepEqual(seriePorPeriodo([], 'todos'), [])
})

test('programaCurto junta os nomes de lead e de funil no nome curto do hub', () => {
  assert.equal(programaCurto('C-LEVEL'), 'C-Level')
  assert.equal(programaCurto('LP - C-LEVEL'), 'C-Level')
  assert.equal(programaCurto('C-Level'), 'C-Level')
  assert.equal(programaCurto('PDD Avulso'), 'PDD')
  assert.equal(programaCurto('PÓS GRADUAÇÃO'), 'Pós-Gestão')
  assert.equal(programaCurto('PGN'), 'Pós-Gestão')
  assert.equal(programaCurto('GECOM'), 'GECOM')
  assert.equal(programaCurto('Soluções FDC'), 'Soluções FDC')
  assert.equal(programaCurto(null), null)
})

test('normalizeDeal e normalizeLead usam o nome curto do programa', () => {
  const d = normalizeDeal({ id: 1, title: 'X', status: 'lost', pipeline_id: 43, owner_id: null, add_time: '2026-05-01T12:00:00Z' }, { pipelines: { 43: 'FDC - PDD Avulso (médias empresas)' } })
  assert.equal(d.programa, 'PDD')
  const pgn = normalizeDeal({ id: 2, title: 'Y', status: 'lost', pipeline_id: 74, owner_id: null, add_time: '2025-05-01T12:00:00Z' }, { pipelines: { 74: 'FDC Pós Graduação - Gestão de Negócios (PGN)' } })
  assert.equal(pgn.programa, 'Pós-Gestão')
  const outro = normalizeDeal({ id: 3, title: 'Z', status: 'open', pipeline_id: 4, owner_id: null, add_time: '2025-05-01T12:00:00Z' }, { pipelines: { 4: 'FDC - Abertos Nacionais' } })
  assert.equal(outro.programa, 'FDC - Abertos Nacionais')
  const l = normalizeLead({ id: 'a', title: 'L', label_ids: [], channel_id: 'PDD', add_time: '2026-12-06T12:00:00Z' }, {})
  assert.equal(l.programa, 'PDD')
})

test('seriePorPrograma conta por programa e situação, maior total primeiro', () => {
  const es = [
    { programa: 'PDD', situacao: 'caixa' },
    { programa: 'Pós-Gestão', situacao: 'perdido' },
    { programa: 'Pós-Gestão', situacao: 'perdido' },
    { programa: 'Pós-Gestão', situacao: 'ganho' },
  ]
  assert.deepEqual(seriePorPrograma(es), [
    { programa: 'Pós-Gestão', caixa: 0, aberto: 0, ganho: 1, perdido: 2, total: 3 },
    { programa: 'PDD', caixa: 1, aberto: 0, ganho: 0, perdido: 0, total: 1 },
  ])
  assert.deepEqual(seriePorPrograma([]), [])
})
