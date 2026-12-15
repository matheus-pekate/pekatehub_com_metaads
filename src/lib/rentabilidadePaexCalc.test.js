import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

// O cálculo vive em n8n/rentabilidade-paex-calc.js (copiado para o nó Code do n8n).
const codigo = readFileSync(new URL('../../n8n/rentabilidade-paex-calc.js', import.meta.url), 'utf8')
const calcularRentabilidadePaex = new Function('module', codigo + '\nreturn calcularRentabilidadePaex')(undefined)

const empresa = (id, name, { situacao = 'ATIVA PAEX', programa = 'PAEX', mensalidade = '', entrada = '', renovacao = '' } = {}) => ({
  id, name,
  column_values: [
    { id: 'status_14', text: situacao },
    { id: 'dup__of_situa__o', text: programa },
    { id: 'numeric_mm8329xq', text: mensalidade },
    { id: 'data', text: entrada },
    { id: 'date__1', text: renovacao },
  ],
})

const logi = (name, { empresa: emp, datas, links = [], modos = '', aula = '0', tec = '0', ht = '', log = '', aereo = '', horas = '0', prof = 'PROF X' }) => ({
  id: name, name,
  column_values: [
    { id: 'empresa', display_value: emp },
    { id: 'm_cronograma', display_value: datas.map((d) => `${d} - ${d}`).join(', ') },
    { id: 'atividade', linked_item_ids: links },
    { id: 'm_presencial', display_value: modos },
    { id: 'custo_hora_aula', display_value: aula },
    { id: 'custo_hora_tec', display_value: tec },
    { id: 'm_hora_tecnica', display_value: ht },
    { id: 'custo_logistica', text: log },
    { id: 'valor_aereo', text: aereo },
    { id: 'valor_hospedagem', text: '' },
    { id: 'valor_transporte', text: '' },
    { id: 'horas_totais', display_value: horas },
    { id: 'professor', display_value: prof },
  ],
})

const base = () => ({
  ano: 2026,
  empresas: [
    empresa('1', 'CIPATEX', { mensalidade: '33000', entrada: '2026-02-01' }),
    empresa('2', 'NHS', { mensalidade: '20000', entrada: '2025-01-01' }),
    empresa('3', 'INATIVA LTDA', { situacao: 'INATIVA', mensalidade: '1' }),
  ],
  logistica: [
    logi('MONITORIA - FINANÇAS · 2026-03-10', { empresa: 'CIPATEX', datas: ['2026-03-10', '2026-04-10'], links: ['a1', 'a2'], modos: 'PRESENCIAL, ONLINE', aula: '1000', log: '12,5', horas: '8' }),
    logi('AGM', { empresa: 'CIPATEX', datas: ['2025-12-10'], links: ['a3'], aula: '999' }),
    logi('TESTE AGM', { empresa: 'CIPATEX', datas: ['2026-05-10'], aula: '5000' }),
    logi('PE', { empresa: 'CIPATEX', datas: ['2026-06-10'], links: ['a4'], aula: '300', tec: '700', ht: '50' }),
    logi('KICK OFF', { empresa: 'CIPATEX', datas: ['2026-07-10'], links: ['a5'], aereo: '250' }),
  ],
  status: { a1: 'CONFIRMADO', a2: 'CANCELADO', a4: 'CONFIRMADO', a5: 'CANCELADO FORA DO PRAZO' },
})

test('receita = mensalidade × meses no ano e royalties de 30%', () => {
  const { clientes } = calcularRentabilidadePaex(base())
  assert.equal(clientes.length, 1)
  const c = clientes[0]
  assert.equal(c.cliente, 'Cipatex')
  assert.equal(c.meses, 11)
  assert.equal(c.receita, 363000)
  assert.equal(c.royalties, 108900)
})

test('cancelada tira o professor, mantém a logística; divide item entre as datas', () => {
  const { clientes, sessoes } = calcularRentabilidadePaex(base())
  const c = clientes[0]
  // monitoria: 1000/2 por data, a de abril cancelada; PE: hora técnica > 40 zera custo técnico (fica só 300)
  assert.equal(c.professores, 500 + 300)
  assert.equal(c.prof_excluido_canc, 500)
  assert.equal(c.canceladas, 1)
  assert.equal(c.log_mantida_canc, 6.25)
  // logística: 12,5 da monitoria + 250 do kick off lido dos componentes
  assert.equal(c.logistica, 262.5)
  assert.equal(c.fora_prazo, 1)
  assert.equal(c.sessoes, 3)
  assert.equal(c.presenciais, 1)
  assert.equal(c.online, 0) // a data online foi a cancelada
  assert.equal(sessoes.length, 4)
  const abril = sessoes.find((s) => s.mes === '2026-04')
  assert.equal(abril.cancelada, 1)
  assert.equal(abril.tema, 'Finanças e Contabilidade')
  assert.equal(abril.modalidade, 'Online')
})

test('ignora outro ano, itens de teste e empresas fora da carteira', () => {
  const { sessoes } = calcularRentabilidadePaex(base())
  assert.ok(sessoes.every((s) => s.mes.startsWith('2026')))
  assert.ok(!sessoes.some((s) => s.atividade.includes('TESTE')))
})

test('alertas: sem atividade, hora técnica > 40h só do ano e logística por componentes', () => {
  const { alertas } = calcularRentabilidadePaex(base())
  const tipos = alertas.map((a) => a.tipo)
  assert.ok(tipos.includes('ATIVA PAEX sem atividades lançadas em 2026 (fora do cálculo)'))
  assert.equal(alertas.find((a) => a.tipo.startsWith('ATIVA PAEX')).cliente, 'NHS')
  // o item "PE" não tem 2026 no nome: o calc.py só alerta hora técnica de itens com o ano no nome
  assert.ok(!tipos.some((t) => t.startsWith('Hora técnica')))
  assert.equal(alertas.at(-1).detalhe, '1 itens com aéreo/hospedagem/transporte preenchidos e total vazio')
})

test('nome curto segue as regras do calc.py', () => {
  const entrada = base()
  entrada.empresas.push(empresa('9', 'PPE FIOS ESMALTADOS S.A - ASTA', { mensalidade: '10' }))
  entrada.logistica.push(logi('AGM', { empresa: 'PPE FIOS ESMALTADOS S.A - ASTA', datas: ['2026-02-02'], links: ['z'] }))
  const { clientes } = calcularRentabilidadePaex(entrada)
  assert.ok(clientes.some((c) => c.cliente === 'PPE (Asta)'))
})
