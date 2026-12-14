import { useCallback, useEffect, useRef, useState } from 'react'
import { fetchOrganicoRaw } from '../services/organicoApi'
import { REFRESH_INTERVAL_MINUTES } from '../config/pipedrive'
import { normalizeDeal, normalizeLead, mergeOrganico } from '../lib/organico'

export function useOrganicoData() {
  const [data, setData] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [lastUpdated, setLastUpdated] = useState(null)
  const dataRef = useRef(data)

  const load = useCallback(async () => {
    try {
      const { deals, leads, pipelines, users, leadLabels } = await fetchOrganicoRaw()
      const entries = mergeOrganico(
        deals.map((d) => normalizeDeal(d, { pipelines, users })),
        leads.map((l) => normalizeLead(l, { users, leadLabels })),
      )
      dataRef.current = entries
      setData(entries)
      setLastUpdated(new Date())
      setError(null)
    } catch (err) {
      setError(err.message || 'Falha ao carregar os leads orgânicos')
      setData(dataRef.current)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    load()
    const interval = setInterval(load, REFRESH_INTERVAL_MINUTES * 60 * 1000)
    return () => clearInterval(interval)
  }, [load])

  return { data, loading, error, lastUpdated, refresh: load }
}
