// Lógica pura do Cronograma 2027 (aba Operação). Sem React, testável com node --test.
// Um "encontro" vem do webhook do n8n: { id, programa, atividade, data 'YYYY-MM-DD',
// inicio 'HH:MM', fim 'HH:MM', formato, status, professor, cidade, quadro, grupo, link }.

const DIAS_SEMANA = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb']

// Sem hora de início = 08:00; sem hora de término = 18:00 (regra do artefato original).
const INICIO_PADRAO = 8 * 60
const FIM_PADRAO = 18 * 60

export function paraMinutos(hora, padrao) {
  const m = /^(\d{1,2})[:;h](\d{2})/.exec(String(hora || ''))
  return m ? Number(m[1]) * 60 + Number(m[2]) : padrao
}

function agruparPorData(encontros) {
  const porData = new Map()
  for (const e of encontros) {
    if (!porData.has(e.data)) porData.set(e.data, [])
    porData.get(e.data).push(e)
  }
  return porData
}

function horarioTexto(e) {
  return (e.inicio || '?') + (e.fim ? '–' + e.fim : '')
}

// Datas em que há mais de um programa. "Sobreposto" quando os horários de programas
// diferentes se cruzam; "Mesmo dia" quando acontecem em turnos distintos.
export function calcularConflitos(encontros) {
  const out = []
  for (const [data, evs] of agruparPorData(encontros)) {
    const programas = [...new Set(evs.map((e) => e.programa))]
    if (programas.length < 2) continue
    let sobreposto = false
    for (let i = 0; i < evs.length && !sobreposto; i++) {
      for (let j = i + 1; j < evs.length; j++) {
        const a = evs[i]
        const b = evs[j]
        if (a.programa === b.programa) continue
        const ai = paraMinutos(a.inicio, INICIO_PADRAO)
        const af = paraMinutos(a.fim, FIM_PADRAO)
        const bi = paraMinutos(b.inicio, INICIO_PADRAO)
        const bf = paraMinutos(b.fim, FIM_PADRAO)
        if (ai < bf && bi < af) { sobreposto = true; break }
      }
    }
    const vistos = new Set()
    const detalhe = []
    for (const e of evs) {
      const k = `${e.programa}|${e.atividade}|${e.inicio}`
      if (vistos.has(k)) continue
      vistos.add(k)
      detalhe.push(`${e.programa} ${horarioTexto(e)}`)
    }
    out.push({ data, programas, sobreposicao: sobreposto ? 'Sobreposto' : 'Mesmo dia', detalhe: detalhe.join(' | ') })
  }
  return out.sort((x, y) => x.data.localeCompare(y.data))
}

export function resumoCronograma(encontros, conflitos) {
  return {
    encontros: encontros.length,
    diasComEvento: new Set(encontros.map((e) => e.data)).size,
    datasConflito: conflitos.length,
    datasSobreposicao: conflitos.filter((c) => c.sobreposicao === 'Sobreposto').length,
  }
}

export function filtrarEncontros(encontros, { ativos, soConflitos, conflitos }) {
  let rows = encontros.filter((e) => ativos.has(e.programa))
  if (soConflitos) {
    const datas = new Set(conflitos.map((c) => c.data))
    rows = rows.filter((e) => datas.has(e.data))
  }
  return rows
}

const pad = (n) => String(n).padStart(2, '0')

// Grade de um mês para o calendário: quantos espaços vazios antes do dia 1 e as datas do mês.
export function gradeDoMes(ano, mes) {
  const vazios = new Date(ano, mes, 1).getDay()
  const total = new Date(ano, mes + 1, 0).getDate()
  const dias = []
  for (let d = 1; d <= total; d++) dias.push(`${ano}-${pad(mes + 1)}-${pad(d)}`)
  return { vazios, dias }
}

function paraDate(data) {
  const [y, m, d] = data.split('-').map(Number)
  return new Date(y, m - 1, d)
}

export function diaDaSemana(data) {
  return DIAS_SEMANA[paraDate(data).getDay()]
}

export function formatarData(data) {
  const [y, m, d] = data.split('-')
  return `${d}/${m}/${y}`
}

// Posição (0..1) de uma data dentro do ano, para a linha do tempo.
export function fracaoDoAno(data, ano) {
  const ini = new Date(ano, 0, 1).getTime()
  const fim = new Date(ano + 1, 0, 1).getTime()
  return (paraDate(data).getTime() - ini) / (fim - ini)
}
