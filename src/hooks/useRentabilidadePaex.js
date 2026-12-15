import { useCallback, useEffect, useState } from 'react'
import { supabase } from '../lib/supabaseClient'

// Lê a rentabilidade PAEX gravada pelo n8n ("Operações — Rentabilidade PAEX (coleta)") na tabela
// rentabilidade_paex do Supabase do hub. A tabela só libera leitura para quem está logado com
// e-mail @pekate.com.br (RLS) — sem sessão, a consulta volta vazia.
export function useRentabilidadePaex() {
  const [anos, setAnos] = useState([])
  const [ano, setAno] = useState(null)
  const [dados, setDados] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  const carregar = useCallback(async (anoEscolhido) => {
    setLoading(true)
    setError(null)
    try {
      const { data: lista, error: e1 } = await supabase.from('rentabilidade_paex').select('ano').order('ano', { ascending: false })
      if (e1) throw e1
      const disponiveis = (lista || []).map((r) => r.ano)
      setAnos(disponiveis)
      const alvo = anoEscolhido && disponiveis.includes(anoEscolhido) ? anoEscolhido : disponiveis[0]
      if (!alvo) { setDados(null); return }
      const { data, error: e2 } = await supabase.from('rentabilidade_paex').select('*').eq('ano', alvo).single()
      if (e2) throw e2
      setAno(alvo)
      setDados(data)
    } catch (err) {
      setError(err.message || String(err))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { carregar(null) }, [carregar])

  return { anos, ano, dados, loading, error, escolherAno: carregar, refresh: () => carregar(ano) }
}
