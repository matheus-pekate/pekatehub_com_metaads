import { useState, useEffect, useCallback } from 'react'
import { fetchAllDealsByPipeline, fetchUsers, fetchActivitiesByIds } from '../services/pipedriveApi.js'
import { PROGRAMS, REFRESH_INTERVAL_MINUTES } from '../config/pipedrive.js'

function toLocalDateStr(date) {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

// Processa os deals de um programa e retorna métricas calculadas
export function processProgramDeals(program, deals, userMap, activitiesById = {}) {
  // Filtra todos os deals pela turma quando configurado
  let filtered = deals
  if (program.convertedFilter) {
    const { customField, value, includeUnset } = program.convertedFilter
    filtered = deals.filter((d) => {
      const fv = d.custom_fields?.[customField]
      return fv === value || (includeUnset && fv == null)
    })
  }

  const stageMap = {}
  program.stages.forEach((s) => {
    stageMap[s.id] = { ...s, count: 0, deals: [] }
  })

  filtered.forEach((deal) => {
    if (deal.status !== 'open') return
    if (stageMap[deal.stage_id]) {
      stageMap[deal.stage_id].count++
      stageMap[deal.stage_id].deals.push(deal)
    }
  })

  const currentYear = new Date().getFullYear()
  const wonDeals = filtered.filter((d) => {
    if (d.status !== 'won') return false
    if (program.wonSince) return (d.won_time || '') >= program.wonSince
    if (program.wonThisYear) {
      const wonYear = d.won_time ? new Date(d.won_time).getFullYear() : null
      return wonYear === currentYear
    }
    return true
  })
  const converted = wonDeals.length
  const convertedValue = wonDeals.reduce((acc, d) => acc + (d.value || 0), 0)

  // Distribuição do funil: cada etapa mostra os negócios abertos nela, mas a
  // etapa de ganho (winStageId: Inscrito no C-Level/LDI, Efetivado no PDC)
  // soma também os ganhos — no Pipedrive o negócio ganho continua nessa etapa,
  // e sem isso o card mostrava só quem ainda não foi marcado como ganho
  // (ex.: C-Level com 5 em vez de 14). Os ganhos seguem o mesmo recorte do
  // "convertidos" (turma, wonSince/wonThisYear). O stageMap continua só com
  // abertos, porque é ele que alimenta forecast e alertas.
  const stagesData = program.stages.map((s) => {
    const stage = stageMap[s.id]
    if (s.id !== program.winStageId) return { ...stage, openCount: stage.count, wonCount: 0 }
    return { ...stage, openCount: stage.count, wonCount: converted, count: stage.count + converted }
  })

  // Total de deals ativos no funil (apenas status open)
  const totalActive = filtered.filter((d) => d.status === 'open').length

  // Total ganho em R$: soma do valor real de cada negócio fechado (nem todos fecham pelo mesmo preço)
  const totalWonValue = convertedValue

  // Ticket médio real: total ganho dividido pelo número de conversões (não é o "price" configurado)
  const avgTicket = converted > 0 ? totalWonValue / converted : 0
  // Desconto médio: quanto o ticket médio real ficou abaixo do preço cheio do programa
  const discountPct = program.price > 0 && avgTicket > 0 ? ((program.price - avgTicket) / program.price) * 100 : 0

  // Meta de alunos dinâmica: antes da 1ª venda usa o goal fixo configurado (estimativa inicial).
  // A partir da 1ª venda, recalcula quantos alunos são necessários pra bater a meta financeira
  // usando o ticket médio REAL (já reflete o desconto dado) em vez do price de tabela.
  const dynamicGoal = (converted > 0 && avgTicket > 0 && program.revenueGoal > 0)
    ? Math.ceil(program.revenueGoal / avgTicket)
    : program.goal

  // Forecast: leads open de Em Negociação em diante
  const forecastCount = program.stages
    .slice(2)
    .reduce((acc, s) => acc + (stageMap[s.id]?.count || 0), 0)
  const forecast = forecastCount * (program.price || 0)

  // Taxa de conversão: ganhos / total criados
  const totalDealsCount = filtered.length
  const conversionRate = totalDealsCount > 0 ? (converted / totalDealsCount) * 100 : 0

  // --- Alertas ---
  const now = new Date()
  const msPerDay = 86400000
  const openDeals = filtered.filter((d) => d.status === 'open')

  // Performance por vendedor — considera deals open (em andamento) e won (convertidos).
  // Usa wonDeals (já filtrado por program.wonThisYear) em vez de reaplicar status === 'won'
  // sobre `filtered`, senão programas com wonThisYear (ex: PDD Avulso) somam anos anteriores
  // no valor convertido do vendedor, inflando o total muito acima do totalWonValue do programa.
  const sellerMap = {}
  const ensureSeller = (sellerId) => {
    const user = userMap[sellerId]
    if (!sellerMap[sellerId]) {
      sellerMap[sellerId] = {
        id: sellerId,
        name: user?.name || 'Sem responsável',
        avatarUrl: user?.avatarUrl || null,
        converted: 0,
        convertedValue: 0,
        active: 0,
        lastActivity: null,
      }
    }
    return sellerMap[sellerId]
  }
  const touchActivity = (seller, deal) => {
    const dealUpdate = deal.update_time || deal.add_time
    if (dealUpdate && (!seller.lastActivity || dealUpdate > seller.lastActivity)) {
      seller.lastActivity = dealUpdate
    }
  }

  openDeals.forEach((deal) => {
    const seller = ensureSeller(deal.owner_id)
    seller.active++
    touchActivity(seller, deal)
  })
  wonDeals.forEach((deal) => {
    const seller = ensureSeller(deal.owner_id)
    seller.converted++
    seller.convertedValue += deal.value || 0
    touchActivity(seller, deal)
  })

  // Dias parado: se o negócio tem uma atividade agendada cuja data ainda não
  // passou, não está parado (0 dias) — já tem próximo passo marcado. Só volta
  // a contar (a partir da última atividade de fato concluída) quando essa
  // atividade vence sem ser feita, ou quando nunca houve nenhuma agendada.
  const todayStr = toLocalDateStr(now)
  const idleDays = (deal) => {
    const nextActivity = deal.next_activity_id ? activitiesById[deal.next_activity_id] : null
    if (nextActivity?.due_date && nextActivity.due_date >= todayStr) return 0

    const lastActivity = deal.last_activity_id ? activitiesById[deal.last_activity_id] : null
    const lastDoneAt = lastActivity?.marked_as_done_time || lastActivity?.due_date || null
    const last = lastDoneAt || deal.update_time || deal.add_time
    return last ? Math.floor((now - new Date(last)) / msPerDay) : 999
  }

  const earlyStageIds = new Set(program.stages.slice(0, 2).map((s) => s.id))
  const advancedStageIds = new Set(program.stages.slice(2).map((s) => s.id))

  const critico = openDeals.filter((d) => idleDays(d) > 14)
  const pendencia = openDeals.filter((d) => {
    const days = idleDays(d)
    return earlyStageIds.has(d.stage_id) && days >= 3 && days <= 14
  })
  const oportunidade = openDeals.filter((d) => advancedStageIds.has(d.stage_id))

  // Detalhe dos leads por trás de cada alerta (usado no modal ao clicar num alerta)
  const stageNameMap = new Map(program.stages.map((s) => [s.id, s.name]))
  const toAlertDeal = (deal) => ({
    id: deal.id,
    title: deal.title,
    idle: idleDays(deal),
    stageId: deal.stage_id,
    stageName: stageNameMap.get(deal.stage_id) || '—',
    value: deal.value || 0,
    ownerName: userMap[deal.owner_id]?.name || 'Sem responsável',
  })
  const criticoDeals = critico.map(toAlertDeal).sort((a, b) => b.idle - a.idle)
  const pendenciaDeals = pendencia.map(toAlertDeal).sort((a, b) => b.idle - a.idle)
  const oportunidadeDeals = oportunidade.map(toAlertDeal).sort((a, b) => b.idle - a.idle)

  // Leads sem avanço (painel 2027): abertos sem nenhuma próxima atividade
  // agendada, ou com a próxima atividade já vencida sem ser feita.
  const daysSinceDate = (dateStr) => Math.floor((now - new Date(dateStr + 'T00:00:00')) / msPerDay)
  const semAtividadeDeals = openDeals
    .filter((d) => !d.next_activity_id)
    .map(toAlertDeal)
    .sort((a, b) => b.idle - a.idle)
  const atrasadaDeals = openDeals
    .map((d) => ({ deal: d, due: d.next_activity_id ? activitiesById[d.next_activity_id]?.due_date : null }))
    .filter(({ due }) => due && due < todayStr)
    .map(({ deal, due }) => ({ ...toAlertDeal(deal), overdue: daysSinceDate(due) }))
    .sort((a, b) => b.overdue - a.overdue)
  const semAvancoCount = semAtividadeDeals.length + atrasadaDeals.length

  // Oportunidades novas necessárias: quantas precisam entrar no funil pra
  // fechar os alunos que faltam, na taxa de conversão atual do programa.
  const remainingStudents = Math.max(0, dynamicGoal - converted)
  const neededOpps = remainingStudents > 0 && conversionRate > 0
    ? Math.ceil(remainingStudents / (conversionRate / 100))
    : 0
  let novasText
  if (dynamicGoal > 0 && remainingStudents === 0) novasText = 'Meta batida · nenhuma nova necessária'
  else if (conversionRate === 0) novasText = 'Sem conversões ainda para calcular'
  else novasText = `${neededOpps.toLocaleString('pt-BR')} novas oportunidades`

  const newDeals7d = filtered.filter((d) => d.add_time && now - new Date(d.add_time) <= 7 * msPerDay).length

  const daysToStart = program.startDate
    ? Math.ceil((new Date(program.startDate + 'T00:00:00') - now) / msPerDay)
    : null

  const goalPct = dynamicGoal > 0 ? Math.round((converted / dynamicGoal) * 100) : 0
  let marcoText = null
  if (goalPct >= 100) marcoText = 'Meta batida!'
  else if (goalPct >= 90) marcoText = `${goalPct}% da meta · quase lá`
  else if (goalPct >= 75) marcoText = `${goalPct}% da meta atingida`
  else if (goalPct >= 50) marcoText = `Metade da meta atingida`
  if (daysToStart != null && daysToStart > 0) {
    marcoText = marcoText
      ? `${marcoText} · ${daysToStart}d para a virada`
      : `${daysToStart} dias para a virada`
  }

  const alerts = {
    critico: { count: critico.length, text: critico.length > 0 ? `${critico.length} ${critico.length === 1 ? 'lead' : 'leads'} sem movimentação há +14 dias` : 'Nenhum lead crítico', deals: criticoDeals },
    pendencia: { count: pendencia.length, text: pendencia.length > 0 ? `${pendencia.length} ${pendencia.length === 1 ? 'lead aguarda' : 'leads aguardam'} follow-up` : 'Nenhuma pendência', deals: pendenciaDeals },
    oportunidade: { count: oportunidade.length, text: oportunidade.length > 0 ? `${oportunidade.length} ${oportunidade.length === 1 ? 'lead pronto' : 'leads prontos'} para fechar` : 'Nenhuma oportunidade avançada', deals: oportunidadeDeals },
    marco: { text: marcoText || 'Sem marcos próximos' },
    semAvanco: {
      count: semAvancoCount,
      text: semAvancoCount > 0 ? `${semAvancoCount} ${semAvancoCount === 1 ? 'lead sem avanço' : 'leads sem avanço'}` : 'Todos os leads com próximo passo',
      groups: [
        { key: 'semAtividade', label: 'Sem atividade', hint: 'Nenhuma próxima atividade agendada', deals: semAtividadeDeals },
        { key: 'atrasada', label: 'Atividade atrasada', hint: 'Próxima atividade vencida sem ser feita', deals: atrasadaDeals },
      ],
    },
    novas: {
      text: novasText,
      sub: remainingStudents > 0 && conversionRate > 0
        ? `Faltam ${remainingStudents} alunos · conversão de ${conversionRate.toFixed(1).replace('.', ',')}%`
        : 'Com base na meta e na taxa de conversão',
    },
  }

  return {
    stagesData,
    converted,
    convertedValue,
    totalWonValue,
    avgTicket,
    discountPct,
    dynamicGoal,
    forecast,
    forecastCount,
    conversionRate,
    totalDealsCount,
    newDeals7d,
    totalActive,
    goalPercent: Math.min(100, goalPct),
    sellers: Object.values(sellerMap).sort((a, b) => b.converted - a.converted),
    alerts,
  }
}

// `tv: true` aplica o override `program.tv` de cada programa (regras de contagem
// próprias do Modo TV, ex.: PDD só com vendas de 2027).
export function useDashboardData({ tv = false } = {}) {
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [lastUpdated, setLastUpdated] = useState(null)

  const fetchAll = useCallback(async () => {
    try {
      setError(null)

      // Busca todos os programas em paralelo (cada deal já vem com
      // next_activity_id/last_activity_id, pedidos via include_fields)
      const [programDealsResults, users] = await Promise.all([
        Promise.all(PROGRAMS.map((p) => fetchAllDealsByPipeline(p.pipelineId))),
        fetchUsers(),
      ])

      const userMap = {}
      ;(users || []).forEach((u) => {
        const pics = u.picture_id?.pictures
        const avatarUrl = pics?.['128'] || pics?.['512'] || pics?.['original'] || u.icon_url || null
        userMap[u.id] = { name: u.name, avatarUrl }
      })

      // Junta os ids de atividade (próxima + última) de todos os programas
      // numa única leva de busca em lote. Só dos deals abertos — é a única
      // situação em que "dias parado" é calculado; ganhos/perdidos antigos
      // (anos de histórico) não precisam disso e só deixariam a busca lenta.
      // Se essa busca falhar, cai no fallback antigo (deal.update_time) em
      // vez de quebrar o dashboard inteiro.
      const allActivityIds = new Set()
      programDealsResults.forEach((deals) => {
        deals.filter((d) => d.status === 'open').forEach((deal) => {
          if (deal.next_activity_id) allActivityIds.add(deal.next_activity_id)
          if (deal.last_activity_id) allActivityIds.add(deal.last_activity_id)
        })
      })
      const activitiesById = allActivityIds.size > 0
        ? await fetchActivitiesByIds([...allActivityIds]).catch(() => ({}))
        : {}

      const programs = PROGRAMS.map((base, idx) => {
        const program = tv && base.tv ? { ...base, ...base.tv } : base
        const deals = programDealsResults[idx]
        const metrics = processProgramDeals(program, deals, userMap, activitiesById)
        return {
          ...program,
          ...metrics,
          deals,
        }
      })

      // Constrói mapa global de vendedores (união de todos os programas)
      const globalSellerMap = {}
      programs.forEach((program) => {
        program.sellers.forEach((seller) => {
          if (!globalSellerMap[seller.id]) {
            globalSellerMap[seller.id] = {
              id: seller.id,
              name: seller.name,
              avatarUrl: seller.avatarUrl,
              programs: {},
            }
          }
          globalSellerMap[seller.id].programs[program.id] = {
            converted: seller.converted,
            convertedValue: seller.convertedValue,
            active: seller.active,
            goal: Math.round(program.goal / 3),
            lastActivity: seller.lastActivity,
          }
        })
      })

      setData({
        programs,
        sellers: Object.values(globalSellerMap),
      })
      setLastUpdated(new Date())
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }, [tv])

  // Fetch inicial
  useEffect(() => {
    fetchAll()
  }, [fetchAll])

  // Auto-refresh
  useEffect(() => {
    const interval = setInterval(fetchAll, REFRESH_INTERVAL_MINUTES * 60 * 1000)
    return () => clearInterval(interval)
  }, [fetchAll])

  return { data, loading, error, lastUpdated, refresh: fetchAll }
}
