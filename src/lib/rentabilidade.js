// Agregações da tela "Rentabilidade PAEX" (aba Operação).
// Os dados por cliente e por sessão vêm prontos do n8n (cálculo em n8n/rentabilidade-paex-calc.js);
// aqui só somamos e agrupamos para os quadros da tela.

const soma = (lista, campo) => lista.reduce((s, x) => s + (Number(x[campo]) || 0), 0)
const r2 = (x) => Math.round(x * 100) / 100

export function totaisCarteira(clientes) {
  const t = {
    clientes: clientes.length,
    receita: r2(soma(clientes, 'receita')),
    royalties: r2(soma(clientes, 'royalties')),
    professores: r2(soma(clientes, 'professores')),
    logistica: r2(soma(clientes, 'logistica')),
    custo_direto: r2(soma(clientes, 'custo_direto')),
    margem_final: r2(soma(clientes, 'margem_final')),
    sessoes: soma(clientes, 'sessoes'),
    canceladas: soma(clientes, 'canceladas'),
    fora_prazo: soma(clientes, 'fora_prazo'),
    prof_excluido_canc: r2(soma(clientes, 'prof_excluido_canc')),
    log_mantida_canc: r2(soma(clientes, 'log_mantida_canc')),
  }
  const pct = (v) => (t.receita ? Math.round((v / t.receita) * 10000) / 10000 : null)
  t.pct_professores = pct(t.professores)
  t.pct_logistica = pct(t.logistica)
  t.pct_royalties = pct(t.royalties)
  t.pct_margem_final = pct(t.margem_final)
  t.pct_margem_direta = pct(t.receita - t.custo_direto)
  return t
}

// Agrupa sessões por um campo. "sessoes" conta só as realizadas; custos somam tudo
// (a logística de canceladas continua no custo, como no cálculo original).
export function agruparSessoes(sessoes, campo, filtro = () => true) {
  const m = new Map()
  for (const s of sessoes) {
    if (!filtro(s)) continue
    const chave = s[campo] || 'Não informado'
    if (!m.has(chave)) m.set(chave, { chave, sessoes: 0, canceladas: 0, horas: 0, custo_prof: 0, custo_log: 0, custo_direto: 0 })
    const g = m.get(chave)
    g.sessoes += s.sessao ? 1 : 0
    g.canceladas += s.cancelada ? 1 : 0
    g.horas += Number(s.horas) || 0
    g.custo_prof += Number(s.custo_prof) || 0
    g.custo_log += Number(s.custo_log) || 0
    g.custo_direto += Number(s.custo_direto) || 0
  }
  return [...m.values()]
    .map((g) => ({
      ...g,
      horas: r2(g.horas), custo_prof: r2(g.custo_prof), custo_log: r2(g.custo_log), custo_direto: r2(g.custo_direto),
      custo_medio: g.sessoes ? r2(g.custo_direto / g.sessoes) : 0,
    }))
    .sort((a, b) => b.custo_direto - a.custo_direto || a.chave.localeCompare(b.chave))
}

export function porMes(sessoes, ano) {
  const grupos = new Map(agruparSessoes(sessoes, 'mes').map((g) => [g.chave, g]))
  return Array.from({ length: 12 }, (_, i) => {
    const mes = `${ano}-${String(i + 1).padStart(2, '0')}`
    const g = grupos.get(mes)
    return g ? { ...g, mes } : { mes, chave: mes, sessoes: 0, canceladas: 0, horas: 0, custo_prof: 0, custo_log: 0, custo_direto: 0, custo_medio: 0 }
  })
}

// Quantidade de sessões realizadas por cliente e tipo de atividade.
export function mapaClienteTipo(sessoes) {
  const tipos = [...new Set(sessoes.map((s) => s.tipo))].sort((a, b) => a.localeCompare(b))
  const porCliente = new Map()
  let maximo = 0
  for (const s of sessoes) {
    if (!s.sessao) continue
    if (!porCliente.has(s.cliente)) porCliente.set(s.cliente, {})
    const v = porCliente.get(s.cliente)
    v[s.tipo] = (v[s.tipo] || 0) + 1
    maximo = Math.max(maximo, v[s.tipo])
  }
  const linhas = [...porCliente.entries()]
    .map(([cliente, valores]) => ({ cliente, valores }))
    .sort((a, b) => a.cliente.localeCompare(b.cliente))
  return { tipos, linhas, maximo }
}

export function ordenarClientes(clientes, campo, direcao = 'desc') {
  const sinal = direcao === 'asc' ? 1 : -1
  return clientes.slice().sort((a, b) => {
    const x = a[campo]
    const y = b[campo]
    if (typeof x === 'string' || typeof y === 'string') return sinal * String(x).localeCompare(String(y))
    return sinal * ((x ?? -Infinity) - (y ?? -Infinity))
  })
}

// Mesmos limites do artefato original: abaixo de 45% é ruim, abaixo de 50% pede atenção.
export function classeMargem(pct) {
  if (pct === null || pct === undefined) return ''
  if (pct < 0.45) return 'ruim'
  if (pct < 0.5) return 'atencao'
  return 'ok'
}
