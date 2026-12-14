// Regras puras do Comando Orgânico: o que conta como orgânico, como cada
// negócio/lead do Pipedrive vira uma linha da lista e como filtrar/contar.
// Orgânico = campo Origem = "Google Orgânico" (299). É o valor que os
// formulários do site gravam; quem veio por formulário mas marcou origem paga
// (Instagram ADS, Google ADS...) ou deixou vazio NÃO entra.
import { buildPipedriveDealUrl, PIPEDRIVE_COMPANY_DOMAIN } from '../config/pipedrive.js'

export const ORIGEM_FIELD = 'c97837bdad4790ce74faec90894706ee98f4ad93'
export const ORIGEM_ORGANICO = 299

const SEM_VALOR = '—'
const SITUACAO_POR_STATUS = { open: 'aberto', won: 'ganho', lost: 'perdido' }

// Negócio (API v2) guarda a Origem em custom_fields; lead (API v1) na raiz.
export function isOrganico(item) {
  const valor = item?.custom_fields?.[ORIGEM_FIELD] ?? item?.[ORIGEM_FIELD]
  return Number(valor) === ORIGEM_ORGANICO
}

function anoDe(iso) {
  return Number(String(iso || '').slice(0, 4)) || null
}

export function normalizeDeal(deal, { pipelines = {}, users = {} } = {}) {
  const situacao = SITUACAO_POR_STATUS[deal.status] || 'aberto'
  return {
    key: `negocio-${deal.id}`,
    tipo: 'negocio',
    id: deal.id,
    nome: deal.title || SEM_VALOR,
    programa: pipelines[deal.pipeline_id] || SEM_VALOR,
    entrada: deal.add_time,
    ano: anoDe(deal.add_time),
    vendedor: users[deal.owner_id] || SEM_VALOR,
    situacao,
    motivoPerda: situacao === 'perdido' ? deal.lost_reason || null : null,
    url: buildPipedriveDealUrl(deal.id),
    dealId: deal.id,
  }
}

export function normalizeLead(lead, { users = {}, leadLabels = {} } = {}) {
  const etiqueta = (lead.label_ids || []).map((id) => leadLabels[id]).find(Boolean)
  return {
    key: `lead-${lead.id}`,
    tipo: 'lead',
    id: lead.id,
    nome: lead.title || SEM_VALOR,
    programa: etiqueta || lead.channel_id || SEM_VALOR,
    entrada: lead.add_time,
    ano: anoDe(lead.add_time),
    vendedor: users[lead.owner_id] || SEM_VALOR,
    situacao: 'caixa',
    motivoPerda: null,
    url: `https://${PIPEDRIVE_COMPANY_DOMAIN}.pipedrive.com/leads/inbox/${lead.id}`,
    dealId: lead.deal_id ?? null,
  }
}

// Lead já convertido aparece só como negócio (uma pessoa, uma linha).
export function mergeOrganico(dealEntries, leadEntries) {
  const dealIds = new Set(dealEntries.map((e) => e.dealId))
  const leads = leadEntries.filter((e) => e.dealId == null || !dealIds.has(e.dealId))
  return [...dealEntries, ...leads].sort((a, b) => String(b.entrada || '').localeCompare(String(a.entrada || '')))
}

export function filterOrganico(entries, { ano = 'todos', programa = 'todos', situacao = 'todos' } = {}) {
  return entries.filter(
    (e) =>
      (ano === 'todos' || e.ano === Number(ano)) &&
      (programa === 'todos' || e.programa === programa) &&
      (situacao === 'todos' || e.situacao === situacao),
  )
}

export function countOrganico(entries) {
  const counts = { total: entries.length, caixa: 0, aberto: 0, ganho: 0, perdido: 0 }
  for (const e of entries) if (e.situacao in counts) counts[e.situacao] += 1
  return counts
}

// Monta a lista final a partir das respostas cruas do Pipedrive. Confere a
// Origem de novo nos negócios: o filtro salvo no Pipedrive pode ser editado
// por qualquer pessoa, e aqui a regra "só Google Orgânico" não pode depender dele.
export function buildOrganicoEntries({ deals = [], leads = [], pipelines = {}, users = {}, leadLabels = {} }) {
  return mergeOrganico(
    deals.filter(isOrganico).map((d) => normalizeDeal(d, { pipelines, users })),
    leads.filter(isOrganico).map((l) => normalizeLead(l, { users, leadLabels })),
  )
}
