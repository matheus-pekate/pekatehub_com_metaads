import { createClient } from '@supabase/supabase-js'

const TABLE = 'linhas_telefonicas'
const STATUS = ['a_confirmar', 'confirmado', 'sem_resposta', 'inativa']
const MAX_TEXT = 500

let supabase

function getSupabase() {
  if (!supabase) {
    supabase = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY)
  }
  return supabase
}

function json(statusCode, body) {
  return { statusCode, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }
}

// Texto livre vira null quando vazio; limita o tamanho pra ninguém colar um documento no campo.
function cleanText(value) {
  if (value === null || value === undefined) return null
  const text = String(value).trim().slice(0, MAX_TEXT)
  return text || null
}

export const handler = async (event) => {
  try {
    const client = getSupabase()

    if (event.httpMethod === 'GET') {
      const { data, error } = await client.from(TABLE).select('*').order('ordem', { ascending: true })
      if (error) throw error
      return json(200, { linhas: data || [] })
    }

    // Só os campos que a equipe preenche à mão — o restante (WhatsApp, fontes, leitura) vem da checagem.
    if (event.httpMethod === 'PATCH') {
      const body = JSON.parse(event.body || '{}')
      const id = Number(body.id)
      if (!Number.isInteger(id)) return json(400, { error: 'id é obrigatório' })

      const changes = { atualizado_em: new Date().toISOString() }
      if ('titular_confirmado' in body) changes.titular_confirmado = cleanText(body.titular_confirmado)
      if ('observacoes' in body) changes.observacoes = cleanText(body.observacoes)
      if ('status' in body) {
        if (!STATUS.includes(body.status)) return json(400, { error: 'status inválido' })
        changes.status = body.status
      }

      const { data, error } = await client.from(TABLE).update(changes).eq('id', id).select('*').maybeSingle()
      if (error) throw error
      if (!data) return json(404, { error: 'Linha não encontrada' })
      return json(200, { linha: data })
    }

    return json(405, { error: 'Method not allowed' })
  } catch (err) {
    console.error(err)
    return json(500, { error: 'Erro ao acessar as linhas' })
  }
}
