const WEBHOOK_URL = import.meta.env.VITE_META_ADS_WEBHOOK_URL
const AD_DETAIL_WEBHOOK_URL = import.meta.env.VITE_META_ADS_AD_DETAIL_WEBHOOK_URL
const PROGRAM_DAILY_WEBHOOK_URL = import.meta.env.VITE_META_ADS_PROGRAM_DAILY_WEBHOOK_URL
const WON_DEALS_WEBHOOK_URL = import.meta.env.VITE_META_ADS_WON_DEALS_WEBHOOK_URL
const LOST_DEALS_WEBHOOK_URL = import.meta.env.VITE_META_ADS_LOST_DEALS_WEBHOOK_URL
const LEADS_WEBHOOK_URL = import.meta.env.VITE_META_ADS_LEADS_WEBHOOK_URL
const OPEN_DEALS_WEBHOOK_URL = import.meta.env.VITE_META_ADS_OPEN_DEALS_WEBHOOK_URL
const LAURA_PERFORMANCE_WEBHOOK_URL = import.meta.env.VITE_META_ADS_LAURA_PERFORMANCE_WEBHOOK_URL
const LAURA_FUNIL_WEBHOOK_URL = import.meta.env.VITE_META_ADS_LAURA_FUNIL_WEBHOOK_URL
// Ganhos (vendas fechadas) de gente que passou pela Laura, em QUALQUER funil do
// Pipedrive. Tem URL padrão pra funcionar sem cadastrar variável nova na Netlify.
const LAURA_GANHOS_WEBHOOK_URL =
  import.meta.env.VITE_META_ADS_LAURA_GANHOS_WEBHOOK_URL || 'https://n8n.pekatebrasil.online/webhook/laura-ganhos-pipedrive'

export async function fetchMetaAdsSnapshot() {
  if (!WEBHOOK_URL) throw new Error('VITE_META_ADS_WEBHOOK_URL não configurado')
  const res = await fetch(WEBHOOK_URL)
  if (!res.ok) throw new Error(`Meta Ads webhook falhou: ${res.status}`)
  const json = await res.json()
  if (!Array.isArray(json)) throw new Error('Meta Ads webhook: formato de resposta inesperado')
  return json
}

export async function fetchAdDailyBreakdown(adId) {
  if (!AD_DETAIL_WEBHOOK_URL) throw new Error('VITE_META_ADS_AD_DETAIL_WEBHOOK_URL não configurado')
  const url = `${AD_DETAIL_WEBHOOK_URL}?ad_id=${encodeURIComponent(adId)}`
  const res = await fetch(url)
  if (!res.ok) throw new Error(`Meta Ads ad-detail webhook falhou: ${res.status}`)
  const json = await res.json()
  if (!json || !Array.isArray(json.days)) throw new Error('Meta Ads ad-detail webhook: formato inesperado')
  return json.days
}

export async function fetchProgramDailyBreakdown(programId) {
  if (!PROGRAM_DAILY_WEBHOOK_URL) throw new Error('VITE_META_ADS_PROGRAM_DAILY_WEBHOOK_URL não configurado')
  const url = `${PROGRAM_DAILY_WEBHOOK_URL}?program_id=${encodeURIComponent(programId)}`
  const res = await fetch(url)
  if (!res.ok) throw new Error(`Meta Ads program-daily webhook falhou: ${res.status}`)
  const json = await res.json()
  if (!json || !Array.isArray(json.days)) throw new Error('Meta Ads program-daily webhook: formato inesperado')
  return json.days
}

export async function fetchWonDeals() {
  if (!WON_DEALS_WEBHOOK_URL) throw new Error('VITE_META_ADS_WON_DEALS_WEBHOOK_URL não configurado')
  const res = await fetch(WON_DEALS_WEBHOOK_URL)
  if (!res.ok) throw new Error(`Meta Ads won-deals webhook falhou: ${res.status}`)
  const json = await res.json()
  if (!json || !Array.isArray(json.programs)) throw new Error('Meta Ads won-deals webhook: formato inesperado')
  return json.programs
}

export async function fetchLostDeals() {
  if (!LOST_DEALS_WEBHOOK_URL) throw new Error('VITE_META_ADS_LOST_DEALS_WEBHOOK_URL não configurado')
  const res = await fetch(LOST_DEALS_WEBHOOK_URL)
  if (!res.ok) throw new Error(`Meta Ads lost-deals webhook falhou: ${res.status}`)
  // A tabela de perdidos pode estar vazia (sem sync ainda) — nesse caso o n8n
  // não emite nenhum item e o corpo da resposta chega vazio, não um JSON válido.
  const text = await res.text()
  const json = text ? JSON.parse(text) : { programs: [] }
  if (!json || !Array.isArray(json.programs)) throw new Error('Meta Ads lost-deals webhook: formato inesperado')
  return json.programs
}

export async function fetchOpenDeals() {
  if (!OPEN_DEALS_WEBHOOK_URL) throw new Error('VITE_META_ADS_OPEN_DEALS_WEBHOOK_URL não configurado')
  const res = await fetch(OPEN_DEALS_WEBHOOK_URL)
  if (!res.ok) throw new Error(`Meta Ads open-deals webhook falhou: ${res.status}`)
  // Mesma cautela do lost-deals: tabela pode estar vazia (sem sync ainda) e o
  // n8n não emite nenhum item, chegando um corpo vazio em vez de JSON válido.
  const text = await res.text()
  const json = text ? JSON.parse(text) : { programs: [] }
  if (!json || !Array.isArray(json.programs)) throw new Error('Meta Ads open-deals webhook: formato inesperado')
  return json.programs
}

export async function fetchLeadsList() {
  if (!LEADS_WEBHOOK_URL) throw new Error('VITE_META_ADS_LEADS_WEBHOOK_URL não configurado')
  const res = await fetch(LEADS_WEBHOOK_URL)
  if (!res.ok) throw new Error(`Meta Ads leads webhook falhou: ${res.status}`)
  const text = await res.text()
  const json = text ? JSON.parse(text) : { programs: [] }
  if (!json || !Array.isArray(json.programs)) throw new Error('Meta Ads leads webhook: formato inesperado')
  return json.programs
}

// Campanhas de tráfego pago geridas pela agência para o agente Laura
// (marcadas com "LP COM FORMULÁRIO" no nome da campanha no Meta Ads).
export async function fetchLauraPerformance() {
  if (!LAURA_PERFORMANCE_WEBHOOK_URL) throw new Error('VITE_META_ADS_LAURA_PERFORMANCE_WEBHOOK_URL não configurado')
  const res = await fetch(LAURA_PERFORMANCE_WEBHOOK_URL)
  if (!res.ok) throw new Error(`Meta Ads Laura performance webhook falhou: ${res.status}`)
  const text = await res.text()
  const json = text ? JSON.parse(text) : { programs: [] }
  if (!json || !Array.isArray(json.programs)) throw new Error('Meta Ads Laura performance webhook: formato inesperado')
  return json.programs
}

// Funil de SDR da Laura no Pipedrive (pipeline 88: Fila de Prospecção →
// Cadência Enviada → Respondeu → Reunião Agendada), com a lista de pessoas
// em cada etapa.
export async function fetchLauraFunil() {
  if (!LAURA_FUNIL_WEBHOOK_URL) throw new Error('VITE_META_ADS_LAURA_FUNIL_WEBHOOK_URL não configurado')
  // O funil e os ganhos vêm de dois workflows do n8n; se o de ganhos falhar, o
  // funil continua aparecendo normalmente (só a etapa "Ganho" fica sem o rastreio).
  const [res, ganhos] = await Promise.all([fetch(LAURA_FUNIL_WEBHOOK_URL), fetchLauraGanhos().catch(() => [])])
  if (!res.ok) throw new Error(`Meta Ads Laura funil webhook falhou: ${res.status}`)
  const json = await res.json()
  if (!json || !Array.isArray(json.stages)) throw new Error('Meta Ads Laura funil webhook: formato inesperado')
  return mergeGanhosNoFunil(json.stages, ganhos)
}

// Vendas fechadas ligadas a um lead da Laura (negócio, pessoa, telefone ou e-mail).
// "provaveis" (só nome, e-mail de outra pessoa, negócio anterior ao lead) NÃO entram.
async function fetchLauraGanhos() {
  const res = await fetch(LAURA_GANHOS_WEBHOOK_URL)
  if (!res.ok) throw new Error(`Meta Ads Laura ganhos webhook falhou: ${res.status}`)
  const json = await res.json()
  return json && Array.isArray(json.ganhos) ? json.ganhos : []
}

const GANHO_STAGE_ID = 450

// Põe as vendas rastreadas na etapa "Ganho" do funil (que no pipeline 88 nunca é
// usada: o vendedor move/fecha o negócio no funil do programa).
function mergeGanhosNoFunil(stages, ganhos) {
  if (!ganhos.length) return stages
  return stages.map((stage) => {
    if (stage.stage_id !== GANHO_STAGE_ID) return stage
    const jaNaEtapa = new Set(stage.people.map((p) => p.deal_id))
    const people = [...stage.people, ...ganhos.filter((g) => !jaNaEtapa.has(g.deal_id))].sort(
      (a, b) => new Date(b.stage_change_time || b.add_time) - new Date(a.stage_change_time || a.add_time)
    )
    const by_program = {}
    for (const p of people) {
      const key = p.programa || 'Outro'
      by_program[key] = (by_program[key] || 0) + 1
    }
    return { ...stage, count: people.length, by_program, people }
  })
}
