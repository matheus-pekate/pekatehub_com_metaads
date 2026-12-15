import { test } from 'node:test'
import assert from 'node:assert/strict'
import { totais, porTipo, porTema, porMes, porModalidade, cancelamentos, mapa, ordenar, classeMargem, ticks, nice } from './rentabilidade.js'

const clientes = [
  { cliente: 'A', receita: 1000, royalties: 300, professores: 100, logistica: 50, pct_margem_final: 0.55 },
  { cliente: 'B', receita: 2000, royalties: 600, professores: 500, logistica: 100, pct_margem_final: 0.4 },
]
const s = (o) => ({ cliente: 'A', tipo: 'AGM', tema: '', mes: '2026-01', modalidade: 'Presencial', sessao: 1, cancelada: 0, fora_prazo: 0, prof_excluido: 0, horas: 2, custo_prof: 10, custo_log: 5, custo_direto: 15, ...o })
const sessoes = [
  s({}),
  s({ tipo: 'Monitoria', tema: 'Finanças', mes: '2026-03', custo_prof: 30, custo_direto: 35 }),
  s({ cliente: 'B', tipo: 'Monitoria', tema: 'Finanças', modalidade: 'Online', custo_log: 0, custo_direto: 10 }),
  s({ cliente: 'B', sessao: 0, cancelada: 1, prof_excluido: 40, custo_prof: 0, custo_direto: 5 }),
  s({ cliente: 'B', tipo: 'Monitoria', tema: '', fora_prazo: 1 }),
]

test('totais da carteira como no artefato', () => {
  const t = totais(clientes)
  assert.equal(t.clientes, 2)
  assert.equal(t.custo_direto, 750)
  assert.equal(t.margem_final, 3000 - 900 - 750)
  assert.equal(t.pct_margem_direta, (3000 - 750) / 3000)
  assert.equal(t.pct_professores, 600 / 3000)
})

test('porTipo soma sessao, horas e custo de todas as linhas e ordena por custo', () => {
  const g = porTipo(sessoes)
  assert.deepEqual(g.map((x) => x.tipo), ['Monitoria', 'AGM'])
  const agm = g[1]
  assert.equal(agm.sessoes, 1)
  assert.equal(agm.horas, 4)
  assert.equal(agm.custo_direto, 20)
  assert.equal(agm.custo_medio, 20)
  assert.equal(g[0].pct_custo, 60 / 80)
})

test('porTema só monitorias, tema vazio vira Não especificado', () => {
  const g = porTema(sessoes)
  assert.deepEqual(g.map((x) => [x.tema, x.sessoes]), [['Finanças', 2], ['Não especificado', 1]])
})

test('porMes ordena por mês e separa professores e logística', () => {
  const g = porMes(sessoes)
  assert.deepEqual(g.map((x) => x.mes), ['2026-01', '2026-03'])
  assert.equal(g[0].professores, 30)
  assert.equal(g[0].logistica, 15)
  assert.equal(g[0].sessoes, 3)
})

test('porModalidade ignora canceladas', () => {
  const g = porModalidade(sessoes)
  assert.deepEqual(g.map((x) => [x.modalidade, x.sessoes]), [['Presencial', 3], ['Online', 1]])
})

test('cancelamentos soma canceladas, professor excluído, logística mantida e fora do prazo', () => {
  assert.deepEqual(cancelamentos(sessoes), { canceladas: 1, prof_excluido: 40, log_mantida: 5, fora_prazo: 1 })
})

test('mapa agrupa custo por cliente e tipo, ordenando por custo total', () => {
  const m = mapa(sessoes)
  assert.deepEqual(m.tipos, ['Monitoria', 'AGM'])
  assert.deepEqual(m.clientes, ['A', 'B'])
  assert.equal(m.valor('B', 'AGM'), 5)
  assert.equal(m.max, 35)
})

test('ordenar alterna texto e número', () => {
  assert.deepEqual(ordenar(clientes, 'pct_margem_final', true).map((c) => c.cliente), ['B', 'A'])
  assert.deepEqual(ordenar(clientes, 'cliente', false).map((c) => c.cliente), ['B', 'A'])
})

test('classeMargem usa os cortes do artefato', () => {
  assert.equal(classeMargem(0.44), 'bad')
  assert.equal(classeMargem(0.49), 'warn')
  assert.equal(classeMargem(0.5), '')
})

test('ticks e nice seguem o d3', () => {
  assert.deepEqual(ticks(0, 1, 20).slice(0, 3), [0, 0.05, 0.1])
  assert.equal(ticks(0, 1, 20).length, 21)
  assert.deepEqual(ticks(0, 81400, 15).slice(0, 3), [0, 5000, 10000])
  assert.deepEqual(nice(0, 4.62), [0, 5])
  assert.deepEqual(nice(0, 196000, 10), [0, 200000])
})
