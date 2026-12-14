import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  paraMinutos,
  calcularConflitos,
  resumoCronograma,
  filtrarEncontros,
  gradeDoMes,
  diaDaSemana,
  formatarData,
} from './cronograma.js'

const ev = (over) => ({ id: Math.random().toString(36).slice(2), programa: 'PDD', atividade: 'A', data: '2027-03-10', inicio: '08:00', fim: '12:00', ...over })

test('paraMinutos lê HH:MM, HH;MM e HHhMM; vazio usa o padrão', () => {
  assert.equal(paraMinutos('08:30', 0), 510)
  assert.equal(paraMinutos('8;05', 0), 485)
  assert.equal(paraMinutos('19h00', 0), 1140)
  assert.equal(paraMinutos('', 480), 480)
  assert.equal(paraMinutos(undefined, 1080), 1080)
})

test('mesma data com um só programa não é conflito (vários itens do PDC contam como um)', () => {
  const out = calcularConflitos([
    ev({ programa: 'PDC', inicio: '08:00', fim: '12:00' }),
    ev({ programa: 'PDC', inicio: '09:00', fim: '11:00' }),
  ])
  assert.deepEqual(out, [])
})

test('programas diferentes com horários que se cruzam = Sobreposto', () => {
  const [c] = calcularConflitos([
    ev({ programa: 'PDD', inicio: '08:00', fim: '12:00' }),
    ev({ programa: 'PDC', inicio: '11:00', fim: '13:00' }),
  ])
  assert.equal(c.data, '2027-03-10')
  assert.deepEqual(c.programas, ['PDD', 'PDC'])
  assert.equal(c.sobreposicao, 'Sobreposto')
})

test('programas diferentes em turnos distintos = Mesmo dia (encostar não sobrepõe)', () => {
  const [c] = calcularConflitos([
    ev({ programa: 'PDD', inicio: '08:00', fim: '12:00' }),
    ev({ programa: 'PÓS T12', inicio: '12:00', fim: '14:00' }),
  ])
  assert.equal(c.sobreposicao, 'Mesmo dia')
})

test('comitê sem término é considerado até 18:00', () => {
  const [c] = calcularConflitos([
    ev({ programa: 'COMITÊ', inicio: '14:00', fim: '' }),
    ev({ programa: 'PDD', inicio: '17:00', fim: '19:00' }),
  ])
  assert.equal(c.sobreposicao, 'Sobreposto')
})

test('conflitos saem em ordem de data e com o detalhe sem repetição', () => {
  const out = calcularConflitos([
    ev({ data: '2027-05-02', programa: 'PDD' }),
    ev({ data: '2027-05-02', programa: 'LDI', inicio: '19:00', fim: '21:00' }),
    ev({ data: '2027-02-01', programa: 'PDD' }),
    ev({ data: '2027-02-01', programa: 'GECOM' }),
    ev({ data: '2027-02-01', programa: 'GECOM' }),
  ])
  assert.deepEqual(out.map((c) => c.data), ['2027-02-01', '2027-05-02'])
  assert.equal(out[0].detalhe, 'PDD 08:00–12:00 | GECOM 08:00–12:00')
})

test('resumoCronograma conta encontros, dias distintos, datas com conflito e sobrepostas', () => {
  const encontros = [
    ev({ data: '2027-01-05', programa: 'PDD' }),
    ev({ data: '2027-01-05', programa: 'PDC' }),
    ev({ data: '2027-01-06', programa: 'PDD', inicio: '08:00', fim: '10:00' }),
    ev({ data: '2027-01-06', programa: 'LDI', inicio: '19:00', fim: '21:00' }),
    ev({ data: '2027-01-07', programa: 'PDD' }),
  ]
  const r = resumoCronograma(encontros, calcularConflitos(encontros))
  assert.deepEqual(r, { encontros: 5, diasComEvento: 3, datasConflito: 2, datasSobreposicao: 1 })
})

test('filtrarEncontros respeita os programas ativos e "só datas com conflito"', () => {
  const encontros = [
    ev({ data: '2027-01-05', programa: 'PDD' }),
    ev({ data: '2027-01-05', programa: 'PDC' }),
    ev({ data: '2027-01-09', programa: 'PDD' }),
  ]
  const conflitos = calcularConflitos(encontros)
  const soPdd = filtrarEncontros(encontros, { ativos: new Set(['PDD']), soConflitos: false, conflitos })
  assert.equal(soPdd.length, 2)
  const soConf = filtrarEncontros(encontros, { ativos: new Set(['PDD', 'PDC']), soConflitos: true, conflitos })
  assert.deepEqual(soConf.map((e) => e.data), ['2027-01-05', '2027-01-05'])
})

test('gradeDoMes começa no dia da semana certo e tem todos os dias', () => {
  const jan = gradeDoMes(2027, 0) // 01/01/2027 é sexta
  assert.equal(jan.vazios, 5)
  assert.equal(jan.dias.length, 31)
  assert.equal(jan.dias[0], '2027-01-01')
  assert.equal(gradeDoMes(2027, 1).dias.length, 28)
})

test('diaDaSemana e formatarData', () => {
  assert.equal(diaDaSemana('2027-01-01'), 'sex')
  assert.equal(formatarData('2027-03-09'), '09/03/2027')
})
