import { useCallback, useEffect, useRef, useState } from 'react'
import { fetchCronograma } from '../services/cronogramaApi'
import { CRONOGRAMA_REFRESH_MINUTES } from '../config/cronograma'

export function useCronogramaData() {
  const [encontros, setEncontros] = useState([])
  const [truncado, setTruncado] = useState(false)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [lastUpdated, setLastUpdated] = useState(null)
  const dataRef = useRef(encontros)

  const load = useCallback(async () => {
    try {
      const json = await fetchCronograma()
      dataRef.current = json.encontros
      setEncontros(json.encontros)
      setTruncado(Boolean(json.truncado))
      setLastUpdated(new Date())
      setError(null)
    } catch (err) {
      // Mantém o que já estava na tela se uma atualização falhar.
      setError(err.message || 'Falha ao carregar o cronograma')
      setEncontros(dataRef.current)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    load()
    const interval = setInterval(load, CRONOGRAMA_REFRESH_MINUTES * 60 * 1000)
    return () => clearInterval(interval)
  }, [load])

  return { encontros, truncado, loading, error, lastUpdated, refresh: load }
}
