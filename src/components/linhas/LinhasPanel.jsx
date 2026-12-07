import { useMemo, useState } from 'react'
import { useLinhas } from '../../hooks/useLinhas'
import './linhas.css'

const STATUS_LABEL = {
  a_confirmar: 'A confirmar',
  confirmado: 'Confirmada',
  sem_resposta: 'Sem resposta',
  inativa: 'Inativa',
}

const FILTERS = [
  { id: 'todas', label: 'Todas', test: () => true },
  { id: 'ativas', label: 'Com WhatsApp', test: (l) => l.whatsapp },
  { id: 'a_confirmar', label: 'A confirmar', test: (l) => l.status === 'a_confirmar' || l.status === 'sem_resposta' },
  { id: 'confirmado', label: 'Confirmadas', test: (l) => l.status === 'confirmado' },
  { id: 'atencao', label: 'Pedem atenção', test: (l) => l.alerta || l.spam },
  { id: 'inativas', label: 'Inativas', test: (l) => !l.whatsapp },
]

function normalize(str) {
  return String(str || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
}

function initials(linha) {
  const name = (linha.titular_confirmado || linha.nome_whatsapp || '').trim()
  if (!name) return null
  const parts = name.split(/\s+/).filter(Boolean)
  return ((parts[0]?.[0] || '') + (parts.length > 1 ? parts[parts.length - 1][0] : '')).toUpperCase()
}

function formatDate(iso) {
  if (!iso) return ''
  try { return new Date(iso).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' }) }
  catch { return '' }
}

function LinhaAvatar({ linha }) {
  const [broken, setBroken] = useState(false)
  if (linha.foto && !broken) {
    return <img className="linha-avatar linha-avatar--photo" src={linha.foto} alt="" onError={() => setBroken(true)} />
  }
  const text = initials(linha)
  return (
    <div className={`linha-avatar ${linha.whatsapp ? '' : 'linha-avatar--off'}`} aria-hidden="true">
      {text || (
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M22 16.92v3a2 2 0 01-2.18 2 19.8 19.8 0 01-8.63-3.07 19.5 19.5 0 01-6-6 19.8 19.8 0 01-3.07-8.67A2 2 0 014.11 2h3a2 2 0 012 1.72c.13.96.36 1.9.7 2.81a2 2 0 01-.45 2.11L8.09 9.91a16 16 0 006 6l1.27-1.27a2 2 0 012.11-.45c.91.34 1.85.57 2.81.7A2 2 0 0122 16.92z" />
        </svg>
      )}
    </div>
  )
}

function LinhaCard({ linha, onSave }) {
  const [open, setOpen] = useState(false)
  const [titular, setTitular] = useState(linha.titular_confirmado || '')
  const [obs, setObs] = useState(linha.observacoes || '')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState(null)

  async function persist(changes) {
    setSaving(true)
    setError(null)
    try {
      await onSave(linha.id, changes)
    } catch (err) {
      setError(err.message || 'Não foi possível salvar')
    } finally {
      setSaving(false)
    }
  }

  function commitTitular() {
    const value = titular.trim()
    if (value === (linha.titular_confirmado || '')) return
    const changes = { titular_confirmado: value }
    // Preencher o titular marca a linha como confirmada; apagar volta pra "a confirmar".
    if (value && (linha.status === 'a_confirmar' || linha.status === 'sem_resposta')) changes.status = 'confirmado'
    if (!value && linha.status === 'confirmado') changes.status = 'a_confirmar'
    persist(changes)
  }

  function commitObs() {
    if (obs.trim() === (linha.observacoes || '')) return
    persist({ observacoes: obs })
  }

  const classes = ['linha-card']
  if (!linha.whatsapp) classes.push('linha-card--off')
  if (linha.status === 'confirmado') classes.push('linha-card--ok')

  return (
    <article className={classes.join(' ')}>
      <div className="linha-card__main">
        <LinhaAvatar linha={linha} />

        <div className="linha-card__id">
          <span className="linha-card__num">{linha.numero_fmt}</span>
          <span className="linha-card__wa">
            {linha.whatsapp ? (linha.nome_whatsapp || 'WhatsApp sem nome público') : 'Sem WhatsApp'}
          </span>
          {linha.recado && <span className="linha-card__recado">“{linha.recado}”</span>}
        </div>

        <div className="linha-card__tags">
          {linha.categoria && <span className="linha-tag">{linha.categoria}</span>}
          {linha.spam && <span className="linha-tag linha-tag--warn">Marcada como spam</span>}
          {linha.whatsapp && (
            <span className={`linha-tag ${linha.identificacao_enviada ? '' : 'linha-tag--muted'}`}>
              {linha.identificacao_enviada ? 'Pergunta enviada' : 'Pergunta não enviada'}
            </span>
          )}
        </div>

        <label className="linha-card__titular">
          <span className="linha-card__label">Quem está com a linha</span>
          <input
            type="text"
            value={titular}
            placeholder={linha.whatsapp ? 'Digite o nome quando souber' : 'Sem uso'}
            maxLength={120}
            onChange={(e) => setTitular(e.target.value)}
            onBlur={commitTitular}
            onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur() }}
          />
        </label>

        <label className="linha-card__status">
          <span className="linha-card__label">Situação</span>
          <select
            value={linha.status}
            onChange={(e) => persist({ status: e.target.value })}
            className={`linha-status linha-status--${linha.status}`}
          >
            {Object.entries(STATUS_LABEL).map(([value, label]) => (
              <option key={value} value={value}>{label}</option>
            ))}
          </select>
        </label>

        <button className="linha-card__toggle" onClick={() => setOpen((v) => !v)} aria-expanded={open}>
          {open ? 'Fechar' : 'Detalhes'}
        </button>
      </div>

      {(saving || error) && (
        <p className={`linha-card__note ${error ? 'linha-card__note--error' : ''}`}>{error || 'Salvando…'}</p>
      )}

      {open && (
        <div className="linha-card__detail">
          {linha.leitura && <p className="linha-card__leitura">{linha.leitura}</p>}
          <dl>
            <dt>Última mensagem</dt>
            <dd>
              {linha.ultima_mensagem || 'Sem registro'}
              {linha.ultima_mensagem_nota && <span className="linha-card__sub">{linha.ultima_mensagem_nota}</span>}
            </dd>
            <dt>O que há nos sistemas</dt>
            <dd>
              {(linha.fontes || []).length === 0 ? 'Nada encontrado' : (
                <ul>{linha.fontes.map((f, i) => <li key={i}>{f}</li>)}</ul>
              )}
            </dd>
            <dt>Observações</dt>
            <dd>
              <textarea
                value={obs}
                rows={2}
                maxLength={500}
                placeholder="Anotações da equipe sobre esta linha"
                onChange={(e) => setObs(e.target.value)}
                onBlur={commitObs}
              />
            </dd>
          </dl>
          {linha.atualizado_em && <p className="linha-card__sub">Atualizado em {formatDate(linha.atualizado_em)}</p>}
        </div>
      )}
    </article>
  )
}

export function LinhasPanel() {
  const { linhas, loading, error, refresh, save } = useLinhas()
  const [filter, setFilter] = useState('todas')
  const [query, setQuery] = useState('')

  const counts = useMemo(() => ({
    total: linhas.length,
    ativas: linhas.filter((l) => l.whatsapp).length,
    inativas: linhas.filter((l) => !l.whatsapp).length,
    confirmadas: linhas.filter((l) => l.status === 'confirmado').length,
    pendentes: linhas.filter((l) => l.whatsapp && l.status !== 'confirmado').length,
  }), [linhas])

  const visible = useMemo(() => {
    const test = FILTERS.find((f) => f.id === filter)?.test || (() => true)
    const q = normalize(query).replace(/\s+/g, ' ').trim()
    const qDigits = query.replace(/\D/g, '')
    return linhas.filter((l) => {
      if (!test(l)) return false
      if (!q) return true
      const haystack = normalize(`${l.nome_whatsapp} ${l.titular_confirmado} ${l.categoria} ${l.numero_fmt}`)
      return haystack.includes(q) || (qDigits.length >= 3 && l.numero.includes(qDigits))
    })
  }, [linhas, filter, query])

  return (
    <section className="hub-main__section linhas-panel">
      <h2 className="hub-main__section-title">Linhas de telefone</h2>
      <p className="linhas-panel__intro">
        Inventário das linhas da Pekatê: o que o WhatsApp mostra de cada número e quem realmente está com ele.
        Preencha “Quem está com a linha” conforme as respostas chegarem.
      </p>

      {loading && <p className="hub-main__empty">Carregando as linhas…</p>}
      {error && (
        <p className="hub-main__empty linhas-panel__error">
          {error} <button className="linhas-panel__retry" onClick={refresh}>Tentar de novo</button>
        </p>
      )}

      {!loading && !error && (
        <>
          <ul className="linhas-stats">
            <li><strong>{counts.total}</strong><span>linhas</span></li>
            <li><strong>{counts.ativas}</strong><span>com WhatsApp</span></li>
            <li><strong>{counts.inativas}</strong><span>inativas</span></li>
            <li><strong>{counts.confirmadas}</strong><span>com titular confirmado</span></li>
            <li><strong>{counts.pendentes}</strong><span>ativas a confirmar</span></li>
          </ul>

          <div className="linhas-tools">
            <div className="linhas-chips" role="group" aria-label="Filtros">
              {FILTERS.map((f) => (
                <button
                  key={f.id}
                  className={`agent-subtab ${filter === f.id ? 'agent-subtab--active' : ''}`}
                  onClick={() => setFilter(f.id)}
                >
                  {f.label}
                </button>
              ))}
            </div>
            <input
              className="linhas-search"
              type="search"
              placeholder="Buscar número ou nome"
              aria-label="Buscar número ou nome"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>

          <div className="linhas-list">
            {visible.map((linha) => <LinhaCard key={linha.id} linha={linha} onSave={save} />)}
            {visible.length === 0 && <p className="hub-main__empty">Nenhuma linha neste filtro.</p>}
          </div>

          <p className="linhas-panel__foot">
            “Com WhatsApp” quer dizer que o número está registrado hoje, não que alguém o use no dia a dia. A pergunta
            “com quem está este número” foi enviada pela linha da Laura, (19) 99840-8096.
          </p>
        </>
      )}
    </section>
  )
}
