import { PIPEDRIVE_BASE_URL } from '../config/pipedrive.js'
import { ORGANICO_DEAL_FILTER_ID } from '../config/organico.js'
import { isOrganico } from '../lib/organico.js'

const TOKEN = import.meta.env?.VITE_PIPEDRIVE_TOKEN || (typeof process !== 'undefined' ? process.env.VITE_PIPEDRIVE_TOKEN : undefined)
const MAX_PAGES = 50

async function getJson(path, params = {}) {
  const url = new URL(`${PIPEDRIVE_BASE_URL}${path}`)
  url.searchParams.set('api_token', TOKEN)
  Object.entries(params).forEach(([k, v]) => {
    if (v !== undefined && v !== null) url.searchParams.set(k, v)
  })
  const res = await fetch(url.toString())
  if (!res.ok) throw new Error(`Pipedrive API error: ${res.status} on ${path}`)
  const json = await res.json()
  if (!json.success) throw new Error(`Pipedrive API returned success=false on ${path}`)
  return json
}

// Negócios do filtro "Hub · Orgânico" (API v2, paginação por cursor).
async function fetchOrganicoDeals() {
  const all = []
  let cursor = null
  for (let page = 0; page < MAX_PAGES; page++) {
    const json = await getJson('/api/v2/deals', { filter_id: ORGANICO_DEAL_FILTER_ID, limit: 500, cursor })
    all.push(...(json.data || []))
    cursor = json.additional_data?.next_cursor ?? null
    if (!cursor) break
  }
  return all
}

// Leads da caixa de entrada. A API de leads não aceita o filtro de negócios,
// então filtra a Origem aqui. Atenção: é /v1/leads — /api/v1/leads não existe.
async function fetchOrganicoLeads() {
  const all = []
  let start = 0
  for (let page = 0; page < MAX_PAGES; page++) {
    const json = await getJson('/v1/leads', { limit: 500, start })
    all.push(...(json.data || []))
    const pagination = json.additional_data?.pagination
    if (!pagination?.more_items_in_collection) break
    start = pagination.next_start
  }
  return all.filter(isOrganico)
}

const toMap = (list, valueKey = 'name') => Object.fromEntries((list || []).map((x) => [x.id, x[valueKey]]))

export async function fetchOrganicoRaw() {
  const [deals, leads, pipelines, users, leadLabels] = await Promise.all([
    fetchOrganicoDeals(),
    fetchOrganicoLeads(),
    getJson('/api/v1/pipelines').then((j) => toMap(j.data)),
    getJson('/api/v1/users').then((j) => toMap(j.data)),
    getJson('/v1/leadLabels').then((j) => toMap(j.data)),
  ])
  return { deals, leads, pipelines, users, leadLabels }
}
