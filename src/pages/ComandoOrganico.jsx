import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useOrganicoData } from '../hooks/useOrganicoData'
import { filterOrganico, countOrganico, seriePorPeriodo, seriePorPrograma } from '../lib/organico'
import { OrganicoChart } from '../components/organico/OrganicoChart'
import { OrganicoResumo } from '../components/organico/OrganicoResumo'
import './comando-organico.css'

const SITUACOES = [
  { id: 'todos', label: 'Todas' },
  { id: 'caixa', label: 'Na caixa de entrada' },
  { id: 'aberto', label: 'Aberto' },
  { id: 'ganho', label: 'Ganho' },
  { id: 'perdido', label: 'Perdido' },
]
const SITUACAO_LABEL = Object.fromEntries(SITUACOES.map((s) => [s.id, s.label]))

function formatData(iso) {
  if (!iso) return '—'
  const d = new Date(iso)
  return isNaN(d.getTime()) ? '—' : d.toLocaleDateString('pt-BR')
}

export function ComandoOrganico() {
  const navigate = useNavigate()
  const { data, loading, error, refresh } = useOrganicoData()
  const [ano, setAno] = useState(new Date().getFullYear())
  const [programa, setPrograma] = useState('todos')
  const [situacao, setSituacao] = useState('todos')

  const anos = useMemo(() => {
    const set = new Set(data.map((e) => e.ano).filter(Boolean))
    set.add(new Date().getFullYear())
    return [...set].sort((a, b) => b - a)
  }, [data])

  // Programas e contadores respeitam o ano escolhido; a lista respeita tudo.
  const doAno = useMemo(() => filterOrganico(data, { ano }), [data, ano])
  const programas = useMemo(() => [...new Set(doAno.map((e) => e.programa))].sort((a, b) => a.localeCompare(b, 'pt-BR')), [doAno])
  const totais = useMemo(() => countOrganico(filterOrganico(doAno, { programa })), [doAno, programa])
  // O gráfico respeita ano e programa; a situação ele mostra empilhada.
  const serie = useMemo(() => seriePorPeriodo(filterOrganico(data, { programa }), ano), [data, programa, ano])
  const porPrograma = useMemo(() => seriePorPrograma(filterOrganico(doAno, { programa })), [doAno, programa])
  const lista = useMemo(() => filterOrganico(doAno, { programa, situacao }), [doAno, programa, situacao])

  const stats = [
    { id: 'todos', valor: totais.total, label: 'leads orgânicos' },
    { id: 'caixa', valor: totais.caixa, label: 'na caixa de entrada' },
    { id: 'aberto', valor: totais.aberto, label: 'em aberto' },
    { id: 'ganho', valor: totais.ganho, label: 'ganhos' },
    { id: 'perdido', valor: totais.perdido, label: 'perdidos' },
  ]

  return (
    <div className="pkt-organico-page">
      <header className="pkt-organico-topbar">
        <button className="pkt-organico-topbar__home" onClick={() => navigate('/pkt-hub')}>←</button>
        <div className="pkt-organico-topbar__title">
          <span className="pkt-organico-topbar__eyebrow">Pekatê Brasil · Marketing</span>
          <h1 className="pkt-organico-topbar__name">Comando <em>Orgânico</em></h1>
        </div>
        <div className="pkt-organico-topbar__spacer" />
        <div className="pkt-organico-topbar__summary">
          {stats.map((s) => (
            <button
              key={s.id}
              className={`pkt-organico-topbar__stat${situacao === s.id ? ' pkt-organico-topbar__stat--active' : ''}`}
              onClick={() => setSituacao(s.id)}
            >
              <strong>{s.valor}</strong> {s.label}
            </button>
          ))}
        </div>
        {error && <span className="pkt-organico-topbar__error" title={error}>⚠ falha ao atualizar</span>}
        <button className="pkt-organico-topbar__refresh" onClick={refresh} title="Atualizar">⟳</button>
      </header>

      <div className="pkt-organico-filters">
        <label>
          Ano de entrada
          <select value={ano} onChange={(e) => { setAno(e.target.value === 'todos' ? 'todos' : Number(e.target.value)); setPrograma('todos') }}>
            {anos.map((a) => <option key={a} value={a}>{a}</option>)}
            <option value="todos">Todos</option>
          </select>
        </label>
        <label>
          Programa
          <select value={programa} onChange={(e) => setPrograma(e.target.value)}>
            <option value="todos">Todos</option>
            {programas.map((p) => <option key={p} value={p}>{p}</option>)}
          </select>
        </label>
        <label>
          Situação
          <select value={situacao} onChange={(e) => setSituacao(e.target.value)}>
            {SITUACOES.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
          </select>
        </label>
        <span className="pkt-organico-filters__hint">Origem = Google Orgânico (formulários do site)</span>
      </div>

      {data.length > 0 && (
        <OrganicoChart serie={serie} titulo={ano === 'todos' ? 'Entradas por ano' : `Entradas por mês · ${ano}`} />
      )}

      {data.length > 0 && (
        <OrganicoResumo totais={totais} porPrograma={porPrograma} periodo={ano === 'todos' ? 'todos os anos' : ano} />
      )}

      <main className="pkt-organico-table-wrap">
        {loading && data.length === 0 ? (
          <p className="pkt-organico-empty">Carregando...</p>
        ) : error && data.length === 0 ? (
          <p className="pkt-organico-empty">Não foi possível carregar os dados do Pipedrive. Tente atualizar (⟳).</p>
        ) : lista.length === 0 ? (
          <p className="pkt-organico-empty">Nenhum lead orgânico nesse filtro.</p>
        ) : (
          <table className="pkt-organico-table">
            <thead>
              <tr>
                <th>Nome</th>
                <th>Programa</th>
                <th>Entrada</th>
                <th>Vendedor</th>
                <th>Situação</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {lista.map((e) => (
                <tr key={e.key}>
                  <td className="pkt-organico-table__nome">{e.nome}</td>
                  <td>{e.programa}</td>
                  <td>{formatData(e.entrada)}</td>
                  <td>{e.vendedor}</td>
                  <td>
                    <span className={`pkt-organico-badge pkt-organico-badge--${e.situacao}`}>{SITUACAO_LABEL[e.situacao]}</span>
                    {e.motivoPerda && <small className="pkt-organico-table__motivo">{e.motivoPerda}</small>}
                  </td>
                  <td>
                    <a className="pkt-organico-table__link" href={e.url} target="_blank" rel="noreferrer">Abrir ↗</a>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </main>
    </div>
  )
}
