import { CRONOGRAMA_WEBHOOK_URL } from '../config/cronograma'

// Devolve { atualizadoEm, truncado, encontros: [...] } já montado pelo n8n.
export async function fetchCronograma() {
  const res = await fetch(CRONOGRAMA_WEBHOOK_URL)
  if (!res.ok) throw new Error(`Cronograma: o webhook respondeu ${res.status}`)
  const json = await res.json()
  if (!json || !Array.isArray(json.encontros)) throw new Error('Cronograma: resposta inesperada do webhook')
  return json
}
