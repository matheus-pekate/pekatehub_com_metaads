// Agregações da Rentabilidade PAEX — as mesmas contas do artefato "Rentabilidade PAEX 2026 — Carteira ativa"
// (dash.calc totais/por_tipo/por_tema/por_mes/por_modalidade/canc/mapa), sobre o que o n8n grava no Supabase.

const soma = (lista, f) => lista.reduce((s, r) => s + (+f(r) || 0), 0)

function agrupar(lista, chave, valores) {
  const m = new Map()
  for (const r of lista) {
    const k = chave(r)
    if (!m.has(k)) m.set(k, [])
    m.get(k).push(r)
  }
  return [...m].map(([k, v]) => ({ k, ...valores(v) }))
}

export function totais(clientes) {
  const r = soma(clientes, (c) => c.receita)
  const p = soma(clientes, (c) => c.professores)
  const l = soma(clientes, (c) => c.logistica)
  const ro = soma(clientes, (c) => c.royalties)
  const d = p + l
  return {
    clientes: clientes.length, receita: r, royalties: ro, professores: p, logistica: l, custo_direto: d, margem_final: r - ro - d,
    pct_professores: p / r, pct_logistica: l / r, pct_margem_direta: (r - d) / r, pct_margem_final: (r - ro - d) / r,
  }
}

export function porTipo(sessoes) {
  const g = agrupar(sessoes, (r) => r.tipo, (v) => ({
    sessoes: soma(v, (r) => r.sessao), horas: soma(v, (r) => r.horas), custo_direto: soma(v, (r) => r.custo_direto),
  }))
  const tot = soma(g, (x) => x.custo_direto)
  return g.map(({ k, ...x }) => ({
    tipo: k, sessoes: x.sessoes, horas: Math.round(x.horas), custo_direto: x.custo_direto,
    pct_custo: x.custo_direto / tot, custo_medio: x.sessoes ? x.custo_direto / x.sessoes : 0,
  })).sort((a, b) => b.custo_direto - a.custo_direto)
}

export function porTema(sessoes) {
  return agrupar(sessoes.filter((r) => r.tipo === 'Monitoria'), (r) => r.tema || 'Não especificado', (v) => ({
    sessoes: soma(v, (r) => r.sessao), custo_direto: soma(v, (r) => r.custo_direto),
  })).map(({ k, ...x }) => ({ tema: k, ...x, custo_medio: x.sessoes ? x.custo_direto / x.sessoes : 0 }))
    .sort((a, b) => b.custo_direto - a.custo_direto)
}

export function porMes(sessoes) {
  return agrupar(sessoes, (r) => r.mes, (v) => ({
    professores: soma(v, (r) => r.custo_prof), logistica: soma(v, (r) => r.custo_log), sessoes: soma(v, (r) => r.sessao),
  })).map(({ k, ...x }) => ({ mes: k, ...x, custo_direto: x.professores + x.logistica }))
    .sort((a, b) => (a.mes < b.mes ? -1 : a.mes > b.mes ? 1 : 0))
}

export function porModalidade(sessoes) {
  return agrupar(sessoes.filter((r) => r.sessao === 1), (r) => r.modalidade, (v) => ({
    sessoes: v.length, custo_direto: soma(v, (r) => r.custo_direto), logistica: soma(v, (r) => r.custo_log),
  })).map(({ k, ...x }) => ({ modalidade: k, ...x, custo_medio: x.custo_direto / x.sessoes }))
    .sort((a, b) => b.sessoes - a.sessoes)
}

export function cancelamentos(sessoes) {
  return {
    canceladas: soma(sessoes, (r) => r.cancelada),
    prof_excluido: soma(sessoes, (r) => r.prof_excluido),
    log_mantida: soma(sessoes.filter((r) => r.cancelada === 1), (r) => r.custo_log),
    fora_prazo: soma(sessoes, (r) => r.fora_prazo),
  }
}

// Custo direto por cliente × tipo. Tipos e clientes ordenados pelo custo total (maior primeiro).
export function mapa(sessoes) {
  const idx = new Map()
  const porTipoTot = new Map()
  const porCliTot = new Map()
  for (const r of sessoes) {
    const k = r.cliente + '|' + r.tipo
    idx.set(k, (idx.get(k) || 0) + (+r.custo_direto || 0))
    porTipoTot.set(r.tipo, (porTipoTot.get(r.tipo) || 0) + (+r.custo_direto || 0))
    porCliTot.set(r.cliente, (porCliTot.get(r.cliente) || 0) + (+r.custo_direto || 0))
  }
  const ord = (m) => [...m].sort((a, b) => b[1] - a[1]).map((d) => d[0])
  return {
    tipos: ord(porTipoTot), clientes: ord(porCliTot),
    max: Math.max(0, ...idx.values()) || 1,
    valor: (cliente, tipo) => idx.get(cliente + '|' + tipo) || 0,
  }
}

export function ordenar(lista, campo, asc) {
  return [...lista].sort((a, b) => (asc ? 1 : -1) * (typeof a[campo] === 'string' ? a[campo].localeCompare(b[campo]) : a[campo] - b[campo]))
}

// Cores da % de margem final na tabela detalhada (mesmos cortes do artefato).
export function classeMargem(pct) {
  return pct < 0.45 ? 'bad' : pct < 0.5 ? 'warn' : ''
}

// Escala linear no estilo do d3 (tickIncrement / ticks / nice), para os eixos saírem iguais aos do artefato.
function incremento(start, stop, count) {
  const step = (stop - start) / Math.max(0, count)
  const power = Math.floor(Math.log10(step))
  const error = step / 10 ** power
  const f = error >= Math.sqrt(50) ? 10 : error >= Math.sqrt(10) ? 5 : error >= Math.sqrt(2) ? 2 : 1
  return power >= 0 ? f * 10 ** power : -(10 ** -power) / f
}

export function ticks(start, stop, count = 10) {
  if (!(stop > start) || !(count > 0)) return [start]
  const inc = incremento(start, stop, count)
  const out = []
  if (inc > 0) {
    for (let i = Math.ceil(start / inc); i <= Math.floor(stop / inc); i++) out.push(i * inc)
  } else {
    const d = -inc
    for (let i = Math.ceil(start * d); i <= Math.floor(stop * d); i++) out.push(i / d)
  }
  return out
}

export function nice(start, stop, count = 10) {
  let prev
  for (let i = 0; i < 10; i++) {
    const inc = incremento(start, stop, count)
    if (inc === prev || !isFinite(inc)) break
    if (inc > 0) { start = Math.floor(start / inc) * inc; stop = Math.ceil(stop / inc) * inc } else { start = Math.ceil(start * inc) / inc; stop = Math.floor(stop * inc) / inc }
    prev = inc
  }
  return [start, stop]
}
