import { useEffect, useMemo, useRef, useState } from 'react'
import { CRONOGRAMA_ANO, COR_PROGRAMA, MESES, PROGRAMAS_CRONOGRAMA } from '../../config/cronograma'
import { diaDaSemana, formatarData, fracaoDoAno, gradeDoMes } from '../../lib/cronograma'

const SEMANA = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S']

function Badge({ programa }) {
  return (
    <span className="pkt-crono-badge" style={{ background: COR_PROGRAMA[programa] || '#999' }}>{programa}</span>
  )
}

function linkSeguro(url) {
  return typeof url === 'string' && /^https:\/\//.test(url) ? url : null
}

function porData(encontros) {
  const m = new Map()
  for (const e of encontros) {
    if (!m.has(e.data)) m.set(e.data, [])
    m.get(e.data).push(e)
  }
  return m
}

/* ── Calendário + detalhe do dia ── */
export function Calendario({ encontros, conflitosPorData, selecionado, onSelecionar }) {
  const mapa = useMemo(() => porData(encontros), [encontros])
  return (
    <div className="pkt-crono-meses">
      {MESES.map((nome, m) => {
        const { vazios, dias } = gradeDoMes(CRONOGRAMA_ANO, m)
        const doMes = dias.filter((d) => mapa.has(d))
        const nEnc = doMes.reduce((s, d) => s + mapa.get(d).length, 0)
        const nConf = doMes.filter((d) => conflitosPorData.has(d)).length
        return (
          <div className="pkt-crono-mes" key={nome}>
            <h3>
              {nome}
              <small>{nEnc} encontros{nConf ? ` · ${nConf} ⚠` : ''}</small>
            </h3>
            <div className="pkt-crono-grade">
              {SEMANA.map((s, i) => <div key={`s${i}`} className="pkt-crono-wd">{s}</div>)}
              {Array.from({ length: vazios }).map((_, i) => <div key={`v${i}`} />)}
              {dias.map((d) => {
                const evs = mapa.get(d)
                const num = Number(d.slice(8))
                if (!evs) return <div key={d} className="pkt-crono-dia">{num}</div>
                const progs = PROGRAMAS_CRONOGRAMA.map((p) => p.id).filter((p) => evs.some((e) => e.programa === p))
                const conf = progs.length > 1 ? conflitosPorData.get(d) : null
                const cls = ['pkt-crono-dia', 'pkt-crono-dia--tem']
                if (conf) cls.push('pkt-crono-dia--conf')
                if (selecionado === d) cls.push('pkt-crono-dia--sel')
                return (
                  <button key={d} className={cls.join(' ')} onClick={() => onSelecionar(d)} aria-label={`${formatarData(d)}: ${progs.join(', ')}`}>
                    {num}
                    <span className="pkt-crono-dia__barras">
                      {progs.map((p) => <i key={p} style={{ background: COR_PROGRAMA[p] }} />)}
                    </span>
                    {conf && conf.sobreposicao === 'Sobreposto' && <span className="pkt-crono-dia__alerta">!</span>}
                  </button>
                )
              })}
            </div>
          </div>
        )
      })}
    </div>
  )
}

export function DetalheDia({ data, encontros, conflito }) {
  if (!data) return <p className="pkt-crono-vazio">Nenhum encontro com os filtros atuais.</p>
  const evs = encontros.filter((e) => e.data === data)
  if (!evs.length) return <p className="pkt-crono-vazio">Nenhum encontro nesta data.</p>
  return (
    <div>
      <div className="pkt-crono-detalhe__data">{diaDaSemana(data)}, {formatarData(data)}</div>
      {conflito && (
        <span className={`pkt-crono-flag ${conflito.sobreposicao === 'Sobreposto' ? 'pkt-crono-flag--alto' : 'pkt-crono-flag--baixo'}`}>
          {conflito.sobreposicao === 'Sobreposto' ? '⚠ Horários sobrepostos' : 'Mais de um programa no dia'}
        </span>
      )}
      {evs.map((e) => {
        const link = linkSeguro(e.link)
        return (
          <div key={e.id} className="pkt-crono-ev" style={{ borderLeftColor: COR_PROGRAMA[e.programa] || '#999' }}>
            <div className="pkt-crono-ev__topo">
              <span>{e.atividade}</span>
              <Badge programa={e.programa} />
            </div>
            <div className="pkt-crono-ev__meta">
              {(e.inicio || '?') + (e.fim ? ` – ${e.fim}` : '')} · {e.formato || 's/ formato'} · {e.status}
            </div>
            {e.professor && <div className="pkt-crono-ev__meta">{e.professor}{e.cidade ? ` (${e.cidade})` : ''}</div>}
            {link && <a href={link} target="_blank" rel="noopener noreferrer">Abrir no Monday ↗</a>}
          </div>
        )
      })}
    </div>
  )
}

/* ── Linha do tempo ── */
export function LinhaDoTempo({ encontros, ativos, conflitosPorData, onSelecionar }) {
  const ref = useRef(null)
  const [largura, setLargura] = useState(900)
  const [dica, setDica] = useState(null)

  useEffect(() => {
    const el = ref.current
    if (!el) return undefined
    const ro = new ResizeObserver(([entry]) => setLargura(Math.max(320, entry.contentRect.width)))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  const progs = PROGRAMAS_CRONOGRAMA.filter((p) => ativos.has(p.id))
  const mapa = useMemo(() => porData(encontros), [encontros])
  const ML = 110
  const MR = 10
  const MT = 24
  const LINHA = 34
  const H = MT + progs.length * LINHA + 10
  const W = largura
  const x = (d) => ML + fracaoDoAno(d, CRONOGRAMA_ANO) * (W - ML - MR)
  const larguraDia = Math.max(2, (W - ML - MR) / 365)
  const datasConf = [...mapa.keys()].filter((d) => conflitosPorData.has(d) && new Set(mapa.get(d).map((e) => e.programa)).size > 1)

  return (
    <div className="pkt-crono-faixa" ref={ref} onMouseLeave={() => setDica(null)}>
      <svg width={W} height={H} role="img" aria-label={`Linha do tempo de ${CRONOGRAMA_ANO} por programa`}>
        {MESES.map((nome, m) => {
          const d = `${CRONOGRAMA_ANO}-${String(m + 1).padStart(2, '0')}-01`
          return (
            <g key={nome}>
              <line x1={x(d)} x2={x(d)} y1={MT - 6} y2={H - 6} className="pkt-crono-faixa__grade" />
              <text x={x(d) + 3} y={12} className="pkt-crono-faixa__mes">{nome.slice(0, 3)}</text>
            </g>
          )
        })}
        {datasConf.map((d) => (
          <line key={`c${d}`} x1={x(d) + 1} x2={x(d) + 1} y1={MT - 4} y2={H - 6} className="pkt-crono-faixa__conf" />
        ))}
        {progs.map((p, i) => {
          const y = MT + i * LINHA
          const dias = [...new Set(encontros.filter((e) => e.programa === p.id).map((e) => e.data))]
          return (
            <g key={p.id}>
              <text x={0} y={y + LINHA / 2 + 4} className="pkt-crono-faixa__rotulo">{p.label}</text>
              <rect x={ML} y={y + 6} width={W - ML - MR} height={LINHA - 12} rx={4} className="pkt-crono-faixa__trilho" />
              {dias.map((d) => (
                <rect
                  key={d}
                  x={x(d)}
                  y={y + 6}
                  width={larguraDia}
                  height={LINHA - 12}
                  rx={1}
                  fill={p.cor}
                  style={{ cursor: 'pointer' }}
                  onMouseMove={(ev) => {
                    const r = ref.current.getBoundingClientRect()
                    setDica({ d, left: Math.min(ev.clientX - r.left + 12, W - 290), top: ev.clientY - r.top + 12 })
                  }}
                  onClick={() => onSelecionar(d)}
                />
              ))}
            </g>
          )
        })}
      </svg>
      {dica && (
        <div className="pkt-crono-dica" style={{ left: Math.max(0, dica.left), top: dica.top }}>
          <b>
            {diaDaSemana(dica.d)}, {formatarData(dica.d)}
            {conflitosPorData.has(dica.d) ? ` · ⚠ ${conflitosPorData.get(dica.d).sobreposicao}` : ''}
          </b>
          {(mapa.get(dica.d) || []).map((e) => (
            <div key={e.id}>{e.programa} · {e.atividade} · {(e.inicio || '?') + (e.fim ? `–${e.fim}` : '')}</div>
          ))}
        </div>
      )}
      <div className="pkt-crono-legenda">
        {progs.map((p) => <span key={p.id}><i style={{ background: p.cor }} />{p.label}</span>)}
        <span><i className="pkt-crono-legenda__conf" />data com mais de um programa</span>
      </div>
    </div>
  )
}

/* ── Agenda ── */
export function Agenda({ encontros, conflitosPorData }) {
  if (!encontros.length) return <p className="pkt-crono-vazio">Nenhum encontro com os filtros atuais.</p>
  const linhas = []
  let mesAtual = ''
  for (const e of encontros) {
    const mm = e.data.slice(5, 7)
    if (mm !== mesAtual) {
      mesAtual = mm
      linhas.push(<tr key={`m${mm}`} className="pkt-crono-tabela__mes"><td colSpan={10}>{MESES[Number(mm) - 1]}</td></tr>)
    }
    linhas.push(
      <tr key={e.id} className={conflitosPorData.has(e.data) ? 'pkt-crono-tabela__conf' : undefined}>
        <td className="pkt-crono-nw">{formatarData(e.data)}</td>
        <td className="pkt-crono-nw">{diaDaSemana(e.data)}</td>
        <td><Badge programa={e.programa} /></td>
        <td>{e.atividade}</td>
        <td className="pkt-crono-nw">{e.inicio}</td>
        <td className="pkt-crono-nw">{e.fim}</td>
        <td>{e.formato}</td>
        <td>{e.professor}</td>
        <td>{e.cidade}</td>
        <td>{e.status}</td>
      </tr>,
    )
  }
  return (
    <div className="pkt-crono-tabela-wrap">
      <table className="pkt-crono-tabela">
        <thead>
          <tr><th>Data</th><th>Dia</th><th>Programa</th><th>Atividade</th><th>Início</th><th>Fim</th><th>Formato</th><th>Professor</th><th>Cidade prof.</th><th>Status</th></tr>
        </thead>
        <tbody>{linhas}</tbody>
      </table>
    </div>
  )
}

/* ── Conflitos ── */
export function Conflitos({ conflitos, ativos, onSelecionar }) {
  const rows = conflitos.filter((c) => c.programas.filter((p) => ativos.has(p)).length > 1)
  if (!rows.length) return <p className="pkt-crono-vazio">Nenhuma data com mais de um programa entre os selecionados.</p>
  return (
    <div className="pkt-crono-tabela-wrap">
      <table className="pkt-crono-tabela">
        <thead><tr><th>Data</th><th>Dia</th><th>Programas</th><th>Horário</th><th>Encontros do dia</th></tr></thead>
        <tbody>
          {rows.map((c) => (
            <tr key={c.data} className="pkt-crono-tabela__clicavel" onClick={() => onSelecionar(c.data)}>
              <td className="pkt-crono-nw">{formatarData(c.data)}</td>
              <td>{diaDaSemana(c.data)}</td>
              <td>{c.programas.map((p) => <Badge key={p} programa={p} />)}</td>
              <td>
                <span className={`pkt-crono-flag ${c.sobreposicao === 'Sobreposto' ? 'pkt-crono-flag--alto' : 'pkt-crono-flag--baixo'}`}>{c.sobreposicao}</span>
              </td>
              <td>{c.detalhe}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
