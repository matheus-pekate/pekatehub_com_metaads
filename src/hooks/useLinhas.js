import { useCallback, useEffect, useState } from 'react'
import { fetchLinhas, updateLinha } from '../services/linhasApi'

export function useLinhas() {
  const [linhas, setLinhas] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  const refresh = useCallback(async () => {
    try {
      setError(null)
      setLinhas(await fetchLinhas())
    } catch (err) {
      setError(err.message || 'Falha ao carregar as linhas')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    refresh()
  }, [refresh])

  // Salva e troca só a linha editada (sem recarregar a lista inteira). Lança o erro pra tela mostrar.
  const save = useCallback(async (id, changes) => {
    const saved = await updateLinha(id, changes)
    setLinhas((prev) => prev.map((l) => (l.id === id ? saved : l)))
    return saved
  }, [])

  return { linhas, loading, error, refresh, save }
}
