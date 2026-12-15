import { test } from 'node:test'
import assert from 'node:assert/strict'
import { totaisCarteira, agruparSessoes, porMes, mapaClienteTipo, ordenarClientes, classeMargem } from './rentabilidade.js'

const clientes = [
  { cliente: 'A', receita: 1000, royalties: 300, professores: 100, logistica: 50, custo_direto: 150, margem_final: 550, sessoes: 4, canceladas: 1, prof_excluido_canc: 20, log_mantida_canc: 5, fora_prazo: 0, pct_margem_final: 0.55 },
  { cliente: 'B', receita: 2000, royalties: 600, professores: 500, logistica: 100, custo_direto: 600, margem_final: 800, sessoes: 6, canceladas: 2, prof_excluido_canc: 40, log_mantida_canc: 0, fora_prazo: 1, pct_margem_final: 0.4 },
]
const s = (o) => ({ cliente: 'A', tipo: 'AGM', tema: '', mes: '2026-01', modalidade: 'Presencial', sessao: 1, cancelada: 0, horas: 2, custo_prof: 10, custo_log: 5, custo_direto: 15, ...o })
const sessoes = [
  s({}),
  s({ tipo: 'Monitoria', tema: 'Finanças e Contabilidade', mes: '2026-03', custo_prof: 30, custo_direto: 35 }),
  s({ cliente: 'B', tipo: 'Monitoria', tema: 'Finanças e Contabilidade', modalidade: 'Online', custo_log: 0, custo_direto: 10 }),
  s({ cliente: 'B', sessao: 0, cancelada: 1, custo_prof: 0, custo_direto: 5 }),
]

test('totais somam a carteira e calculam percentuais sobre a receita', () => {
  const t = totaisCarteira(clientes)
  assert.equal(t.receita, 3000)
  assert.equal(t.custo_direto, 750)
  assert.equal(t.margem_final, 1350)
  assert.equal(t.pct_margem_final, 0.45)
  assert.equal(t.pct_professores, 0.2)
  assert.equal(t.pct_margem_direta, 0.75)
  assert.equal(t.sessoes, 10)
  assert.equal(t.canceladas, 3)
  assert.equal(t.clientes, 2)
})

test('totais de carteira vazia não dividem por zero', () => {
  const t = totaisCarteira([])
  assert.equal(t.receita, 0)
  assert.equal(t.pct_margem_final, null)
})

test('agrupar por tipo conta só sessões realizadas e ordena pelo custo', () => {
  const g = agruparSessoes(sessoes, 'tipo')
  assert.deepEqual(g.map((x) => x.chave), ['Monitoria', 'AGM'])
  const agm = g[1]
  assert.equal(agm.sessoes, 1)
  assert.equal(agm.canceladas, 1)
  assert.equal(agm.custo_direto, 20)
  assert.equal(agm.custo_medio, 20) // custo total (inclui o da cancelada) ÷ sessões realizadas
})

test('agrupar aceita filtro (temas só de monitoria)', () => {
  const g = agruparSessoes(sessoes, 'tema', (x) => x.tipo === 'Monitoria')
  assert.equal(g.length, 1)
  assert.equal(g[0].chave, 'Finanças e Contabilidade')
  assert.equal(g[0].sessoes, 2)
})

test('por mês devolve os 12 meses, com zero nos vazios', () => {
  const m = porMes(sessoes, 2026)
  assert.equal(m.length, 12)
  assert.equal(m[0].mes, '2026-01')
  assert.equal(m[0].sessoes, 2)
  assert.equal(m[1].custo_direto, 0)
  assert.equal(m[2].custo_prof, 30)
})

test('mapa cliente × tipo conta sessões realizadas', () => {
  const { tipos, linhas, maximo } = mapaClienteTipo(sessoes)
  assert.deepEqual(tipos, ['AGM', 'Monitoria'])
  assert.deepEqual(linhas.find((l) => l.cliente === 'A').valores, { AGM: 1, Monitoria: 1 })
  assert.equal(linhas.find((l) => l.cliente === 'B').valores.AGM, undefined)
  assert.equal(maximo, 1)
})

test('ordenar clientes por número ou texto, nos dois sentidos', () => {
  assert.deepEqual(ordenarClientes(clientes, 'receita', 'desc').map((c) => c.cliente), ['B', 'A'])
  assert.deepEqual(ordenarClientes(clientes, 'cliente', 'desc').map((c) => c.cliente), ['B', 'A'])
  assert.deepEqual(ordenarClientes(clientes, 'pct_margem_final', 'asc').map((c) => c.cliente), ['B', 'A'])
})

test('classe da margem final segue os limites do artefato (45% e 50%)', () => {
  assert.equal(classeMargem(0.44), 'ruim')
  assert.equal(classeMargem(0.47), 'atencao')
  assert.equal(classeMargem(0.5), 'ok')
  assert.equal(classeMargem(null), '')
})
