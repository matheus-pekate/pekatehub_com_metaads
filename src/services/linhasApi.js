export async function fetchLinhas() {
  const res = await fetch('/api/linhas')
  if (!res.ok) throw new Error(`Falha ao listar as linhas: ${res.status}`)
  const json = await res.json()
  if (!Array.isArray(json.linhas)) throw new Error('Linhas: formato de resposta inesperado')
  return json.linhas
}

export async function updateLinha(id, changes) {
  const res = await fetch('/api/linhas', {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ id, ...changes }),
  })
  if (!res.ok) {
    const json = await res.json().catch(() => ({}))
    throw new Error(json.error || `Falha ao salvar a linha: ${res.status}`)
  }
  const json = await res.json()
  return json.linha
}
