import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useRentabilidadePaex } from '../hooks/useRentabilidadePaex'
import { cancelamentos, classeMargem, mapa as montarMapa, nice, ordenar, porMes, porModalidade, porTema, porTipo, ticks, totais } from '../lib/rentabilidade'
import './rentabilidade-paex.css'

// Cópia visual do artefato "Rentabilidade PAEX 2026 — Carteira ativa": mesma ordem de seções, mesmos gráficos,
// mesmas cores (tema escuro do artefato) — só que lendo o cálculo que o n8n grava no Supabase.

const COR = {
  prof: 'var(--rx-critical)', log: 'var(--rx-warn)', roy: 'var(--rx-chart-muted)', mf: 'var(--rx-ok)',
  c0: 'var(--rx-c0)', c1: 'var(--rx-c1)', c0hex: '#e08363',
}
const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez']

const BRL = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 })
const NUM = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 0 })
const NUM1 = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 1 })
const brl = (v) => BRL.format(v)
const num = (v) => NUM.format(v)
const PCT = (v) => (v == null || isNaN(v) ? '—' : NUM1.format(v * 100) + '%')
const MIL = (v) => 'R$ ' + NUM1.format(v / 1000) + ' mil'
const dt = (v) => (v ? v.slice(8, 10) + '/' + v.slice(5, 7) + '/' + v.slice(0, 4) : '—')

// ---------- infraestrutura dos gráficos (largura do card, medida de texto, tooltip) ----------

function useLargura() {
  const ref = useRef(null)
  const [w, setW] = useState(0)
  useLayoutEffect(() => {
    if (!ref.current) return
    const ro = new ResizeObserver(([e]) => setW(Math.floor(e.contentRect.width)))
    ro.observe(ref.current)
    setW(Math.floor(ref.current.clientWidth))
    return () => ro.disconnect()
  }, [])
  return [ref, w || 600]
}

let ctxMedida
function larguraTexto(txt) {
  if (!ctxMedida) {
    ctxMedida = document.createElement('canvas').getContext('2d')
    ctxMedida.font = '11px ' + getComputedStyle(document.documentElement).getPropertyValue('--rx-sans')
  }
  return ctxMedida.measureText(String(txt)).width
}

function useTip() {
  const [tip, setTip] = useState(null)
  const mostrar = (el, ev, linhas) => {
    const b = el.getBoundingClientRect()
    setTip({ x: ev.clientX - b.left + 12, y: ev.clientY - b.top + 12, cx: ev.clientX - b.left, w: b.width, linhas })
  }
  return [tip, mostrar, () => setTip(null)]
}

function Tip({ tip }) {
  const ref = useRef(null)
  const [x, setX] = useState(0)
  useLayoutEffect(() => {
    if (!tip || !ref.current) return
    const w = ref.current.offsetWidth
    setX(tip.x + w > tip.w ? Math.max(0, tip.cx - w - 12) : tip.x)
  }, [tip])
  if (!tip) return null
  return (
    <div ref={ref} className="rx-tip" style={{ left: x, top: tip.y }}>
      {tip.linhas.map((l, i) => <div key={i} style={i ? undefined : { fontWeight: 600 }}>{l}</div>)}
    </div>
  )
}

function EixoX({ x, valores, fmt, y }) {
  return (
    <g transform={`translate(0,${y})`} className="rx-eixo">
      {valores.map((v) => (
        <g key={v} transform={`translate(${x(v)},0)`}>
          <line y2={6} />
          <text y={9} dy="0.71em" textAnchor="middle">{fmt(v)}</text>
        </g>
      ))}
    </g>
  )
}

// Barras horizontais empilhadas (o "hstack" do artefato).
function BarrasH({ rows, label, keys, colors, names, pct, fmt, end, aria }) {
  const [ref, W] = useLargura()
  const [tip, mostrar, esconder] = useTip()
  const bh = 18, gap = 6
  const lw = Math.max(0, ...rows.map((r) => larguraTexto(r[label])))
  const m = { l: Math.min(lw + 8, W * 0.4), r: pct ? 24 : 70, t: 4, b: 22 }
  const H = m.t + m.b + rows.length * (bh + gap)
  const max = pct ? 1 : Math.max(0, ...rows.map((r) => keys.reduce((s, k) => s + (r[k] || 0), 0))) || 1
  const x = (v) => m.l + (v / max) * (W - m.r - m.l)
  const tk = ticks(0, max, Math.max(2, Math.floor((W - m.l) / 90)))
  const tf = pct ? (v) => Math.round(v * 100) + '%' : (v) => NUM.format(v / 1000) + 'k'
  return (
    <div className="rx-chart" ref={ref}>
      <svg role="img" aria-label={aria} height={H} viewBox={`0 0 ${W} ${H}`}>
        <EixoX x={x} valores={tk} fmt={tf} y={H - m.b} />
        {rows.map((r, i) => {
          const y = m.t + i * (bh + gap)
          let x0 = 0
          return (
            <g key={r[label]}>
              <text x={m.l - 6} y={y + bh / 2} dy="0.35em" textAnchor="end">{r[label]}</text>
              {keys.map((k, j) => {
                const v = Math.max(0, r[k] || 0)
                const el = <rect key={k} x={x(x0)} y={y} height={bh} width={Math.max(0, x(x0 + v) - x(x0))} style={{ fill: colors[j] }}
                  onMouseMove={(ev) => mostrar(ref.current, ev, [r[label], ...keys.map((kk, jj) => `${names[jj]}: ${fmt(r, kk)}`)])}
                  onMouseLeave={esconder} />
                x0 += v
                return el
              })}
              {!pct && end && <text x={x(x0) + 4} y={y + bh / 2} dy="0.35em">{end(r)}</text>}
            </g>
          )
        })}
      </svg>
      <Tip tip={tip} />
    </div>
  )
}

function GraficoMensal({ rows, ano }) {
  const [ref, W] = useLargura()
  const [tip, mostrar, esconder] = useTip()
  const H = 240, m = { l: 48, r: 8, t: 8, b: 24 }
  const n = rows.length || 1
  const step = (W - m.l - m.r) / (n + 0.25)
  const bw = step * 0.75
  const bx = (i) => m.l + step * 0.25 + i * step
  const [, ymax] = nice(0, Math.max(0, ...rows.map((r) => r.custo_direto)) || 1)
  const y = (v) => H - m.b - (v / ymax) * (H - m.b - m.t)
  return (
    <div className="rx-chart" ref={ref}>
      <svg role="img" aria-label="Custo direto mês a mês" height={H} viewBox={`0 0 ${W} ${H}`}>
        <g className="rx-eixo rx-eixo--grade">
          {ticks(0, ymax, 5).map((v) => (
            <g key={v} transform={`translate(${m.l},${y(v)})`}>
              <line x2={W - m.l - m.r} />
              <text x={-3} dy="0.32em" textAnchor="end">{NUM.format(v / 1000) + 'k'}</text>
            </g>
          ))}
        </g>
        <g className="rx-eixo" transform={`translate(0,${H - m.b})`}>
          <path className="rx-dominio" d={`M${m.l},6V0H${W - m.r}V6`} />
          {rows.map((r, i) => (
            <g key={r.mes} transform={`translate(${bx(i) + bw / 2},0)`}>
              <line y2={6} className="rx-eixo-tick" />
              <text y={9} dy="0.71em" textAnchor="middle">{MESES[+r.mes.slice(5) - 1]}</text>
            </g>
          ))}
        </g>
        {rows.map((r, i) => {
          const linhas = [MESES[+r.mes.slice(5) - 1] + '/' + ano, 'Professores: ' + brl(r.professores), 'Logística: ' + brl(r.logistica), 'Sessões: ' + r.sessoes]
          const ev = { onMouseMove: (e) => mostrar(ref.current, e, linhas), onMouseLeave: esconder }
          return (
            <g key={r.mes}>
              <rect x={bx(i)} width={bw} y={y(r.professores)} height={Math.max(0, y(0) - y(r.professores))} style={{ fill: COR.prof }} {...ev} />
              <rect x={bx(i)} width={bw} y={y(r.professores + r.logistica)} height={Math.max(0, y(r.professores) - y(r.professores + r.logistica))} style={{ fill: COR.log }} {...ev} />
            </g>
          )
        })}
      </svg>
      <Tip tip={tip} />
    </div>
  )
}

function GraficoHorasTec({ clientes, ano }) {
  const [ref, W] = useLargura()
  const [tip, mostrar, esconder] = useTip()
  const rows = [...clientes].filter((r) => r.horas_tecnicas > 0).sort((a, b) => b.horas_tec_mes - a.horas_tec_mes)
  const bh = 18, gap = 6
  const lw = Math.max(0, ...rows.map((r) => larguraTexto(r.cliente)))
  const m = { l: Math.min(lw + 8, W * 0.4), r: 110, t: 4, b: 22 }
  const H = m.t + m.b + rows.length * (bh + gap)
  const [, max] = nice(0, Math.max(0, ...rows.map((r) => r.horas_tec_mes)) || 1)
  const x = (v) => m.l + (v / max) * (W - m.r - m.l)
  return (
    <div className="rx-chart" ref={ref}>
      <svg role="img" aria-label={`Horas técnicas por mês de contrato em ${ano}, por cliente`} height={H} viewBox={`0 0 ${W} ${H}`}>
        <EixoX x={x} valores={ticks(0, max, Math.max(2, Math.floor((W - m.l - m.r) / 70)))} fmt={(v) => NUM1.format(v) + ' h'} y={H - m.b} />
        {rows.map((r, i) => {
          const y = m.t + i * (bh + gap)
          return (
            <g key={r.cliente}>
              <text x={m.l - 6} y={y + bh / 2} dy="0.35em" textAnchor="end">{r.cliente}</text>
              <rect x={m.l} y={y} height={bh} width={Math.max(0, x(r.horas_tec_mes) - m.l)} style={{ fill: r.meses < 12 ? COR.c1 : COR.c0 }}
                onMouseMove={(ev) => mostrar(ref.current, ev, [r.cliente, 'Horas técnicas no ano: ' + NUM1.format(r.horas_tecnicas) + ' h',
                  'Por mês de contrato: ' + NUM1.format(r.horas_tec_mes) + ' h', `Meses em ${ano}: ` + r.meses, 'Custo: ' + brl(r.custo_hora_tec)])}
                onMouseLeave={esconder} />
              <text x={x(r.horas_tec_mes) + 4} y={y + bh / 2} dy="0.35em">{NUM1.format(r.horas_tec_mes) + ' h/mês · ' + NUM1.format(r.horas_tecnicas) + ' h'}</text>
            </g>
          )
        })}
      </svg>
      <Tip tip={tip} />
    </div>
  )
}

function Tabela({ cols, rows, chave }) {
  return (
    <div className="rx-tw">
      <table>
        <thead><tr>{cols.map(([k, label]) => <th key={k}>{label}</th>)}</tr></thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={chave ? chave(r) : i}>
              {cols.map(([k, , f, cls]) => (
                <td key={k} className={typeof cls === 'function' ? cls(r) : cls}>{f ? f(r[k], r) : r[k]}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

const Legenda = ({ itens }) => (
  <div className="rx-legend">{itens.map(([cor, txt]) => <span key={txt}><i style={{ background: cor }} />{txt}</span>)}</div>
)

const COLS_DETALHE = [
  ['cliente', 'Cliente'], ['mensalidade', 'Mensalidade', brl], ['entrada', 'Entrada', dt], ['meses', 'Meses em ANO', num],
  ['receita', 'Receita', brl], ['royalties', 'Royalties', brl], ['professores', 'Professores', brl], ['logistica', 'Logística', brl],
  ['custo_direto', 'Custo direto', brl], ['pct_professores', '% prof.', PCT], ['pct_logistica', '% log.', PCT],
  ['pct_margem_direta', 'Rent. direta', PCT], ['margem_final', 'Margem final', brl],
  ['pct_margem_final', '% margem', PCT, (r) => classeMargem(r.pct_margem_final)], ['sessoes', 'Sessões', num],
  ['presenciais', 'Presenciais', num], ['horas_tecnicas', 'Horas técnicas', (v) => NUM1.format(v)],
  ['horas_tec_mes', 'H. téc./mês', (v) => NUM1.format(v)], ['custo_hora_tec', 'Custo h. técnica', brl],
]

export function RentabilidadePaex() {
  const navigate = useNavigate()
  const { anos, ano, dados, loading, error, escolherAno, refresh } = useRentabilidadePaex()
  const [ordem, setOrdem] = useState({ k: 'pct_margem_final', asc: true })

  useEffect(() => { document.title = 'Rentabilidade PAEX · PKT-HUB' }, [])

  const clientes = useMemo(() => dados?.clientes || [], [dados])
  const sessoes = useMemo(() => dados?.sessoes || [], [dados])
  const alertas = dados?.alertas || []
  const t = useMemo(() => totais(clientes), [clientes])
  // A cópia do artefato (extração de 02/12) vem com os agregados prontos; um cálculo completo traz as sessões.
  const agregados = dados?.agregados
  const g = useMemo(() => (agregados
    ? { tipo: agregados.tipo, tema: agregados.tema, mes: agregados.mes, mod: agregados.mod, canc: agregados.canc, mapa: montarMapa(agregados.mapa) }
    : { tipo: porTipo(sessoes), tema: porTema(sessoes), mes: porMes(sessoes), mod: porModalidade(sessoes), canc: cancelamentos(sessoes), mapa: montarMapa(sessoes) }
  ), [agregados, sessoes])

  const porMargem = useMemo(() => [...clientes].sort((a, b) => a.pct_margem_final - b.pct_margem_final), [clientes])
  const lo = porMargem[0], hi = porMargem[porMargem.length - 1]
  const atualizado = dados?.atualizado_em ? new Date(dados.atualizado_em) : null
  const semAtividade = alertas.filter((a) => /sem atividade/i.test(a.tipo)).map((a) => a.cliente)
  const entraram = clientes.filter((c) => c.meses < 12)

  return (
    <div className="rx-page">
      <nav className="rx-hubbar">
        <button onClick={() => navigate('/pkt-hub')} aria-label="Voltar ao hub">← Operação</button>
        <span className="rx-hubbar__esp" />
        {anos.length > 1 && (
          <select value={ano || ''} onChange={(e) => escolherAno(Number(e.target.value))} aria-label="Ano">
            {anos.map((a) => <option key={a} value={a}>{a}</option>)}
          </select>
        )}
        <button onClick={refresh} title="Recarregar" aria-label="Recarregar">⟳</button>
      </nav>

      {loading && !dados && <p className="rx-msg">Carregando…</p>}
      {error && <p className="rx-msg">Não foi possível carregar estes dados ({error}). Tente recarregar (⟳).</p>}
      {!loading && !error && !dados && <p className="rx-msg">Ainda não há dados gravados.</p>}

      {dados && (
        <div className="px" lang="pt-BR">
          <header>
            <h1>Rentabilidade PAEX {ano} — carteira ATIVA PAEX</h1>
            <p className="sub">
              Ano de {ano} (jan–dez; dezembro é agenda prevista) · extração do Monday
              {atualizado && <> em {atualizado.toLocaleDateString('pt-BR')}</>} · royalties FDC de 30% descontados
            </p>
            <p className="lead">
              Os <b>{num(t.clientes)}</b> clientes com atividade em {ano} somam <b>{brl(t.receita)}</b> de receita. Depois dos royalties e do
              custo direto (professores e logística), a margem final é de <b>{PCT(t.pct_margem_final)}</b>.{' '}
              {lo && <span>A menor margem final é de {lo.cliente} ({PCT(lo.pct_margem_final)}) e a maior, de {hi.cliente} ({PCT(hi.pct_margem_final)}).</span>}
            </p>
            {dados.truncado && <p className="sub warn">Atenção: o Monday devolveu mais itens do que o limite de uma leitura; os números podem estar incompletos.</p>}
          </header>

          <section>
            <div className="tiles">
              <div className="card tile"><div className="lbl">Receita do ano</div><div className="val">{brl(t.receita)}</div><div className="pct">mensalidade × meses de contrato</div></div>
              <div className="card tile"><div className="lbl">Royalties FDC (30%)</div><div className="val">{brl(t.royalties)}</div><div className="pct">30% da receita</div></div>
              <div className="card tile"><div className="lbl">Professores</div><div className="val">{brl(t.professores)}</div><div className="pct">{PCT(t.pct_professores)} da receita</div></div>
              <div className="card tile"><div className="lbl">Logística</div><div className="val">{brl(t.logistica)}</div><div className="pct">{PCT(t.pct_logistica)} da receita</div></div>
              <div className="card tile"><div className="lbl">Custo direto</div><div className="val">{brl(t.custo_direto)}</div><div className="pct">rentabilidade direta {PCT(t.pct_margem_direta)}</div></div>
              <div className="card tile"><div className="lbl">Margem final</div><div className="val">{brl(t.margem_final)}</div><div className="pct">{PCT(t.pct_margem_final)} da receita</div></div>
            </div>
          </section>

          <section className="card">
            <h2>Para onde vai a mensalidade, por cliente</h2>
            <p className="sub">% da receita {ano} · ordenado da menor para a maior margem final</p>
            <Legenda itens={[[COR.prof, 'Professores'], [COR.log, 'Logística'], [COR.roy, 'Royalties FDC'], [COR.mf, 'Margem final']]} />
            <BarrasH rows={porMargem.map((r) => ({ ...r, mf: Math.max(0, r.pct_margem_final) }))} label="cliente"
              keys={['pct_professores', 'pct_logistica', 'pct_royalties', 'mf']} colors={[COR.prof, COR.log, COR.roy, COR.mf]}
              names={['Professores', 'Logística', 'Royalties FDC', 'Margem final']} pct aria="Divisão percentual da receita por cliente"
              fmt={(r, k) => PCT(k === 'mf' ? r.pct_margem_final : r[k]) + (k === 'mf' ? ' (' + brl(r.margem_final) + ')' : '')} />
          </section>

          <section className="card">
            <h2>Custo direto por cliente</h2>
            <p className="sub">R$ em {ano} · professores (sem as canceladas) + logística</p>
            <Legenda itens={[[COR.prof, 'Professores'], [COR.log, 'Logística']]} />
            <BarrasH rows={[...clientes].sort((a, b) => b.custo_direto - a.custo_direto)} label="cliente" keys={['professores', 'logistica']}
              colors={[COR.prof, COR.log]} names={['Professores', 'Logística']} aria="Custo direto por cliente"
              fmt={(r, k) => brl(r[k])} end={(r) => MIL(r.custo_direto)} />
          </section>

          <div className="two">
            <section className="card">
              <h2>Custo por tipo de atividade</h2>
              <p className="sub">Sessões realizadas/previstas (sem canceladas) e custo médio por sessão</p>
              <Tabela rows={g.tipo} chave={(r) => r.tipo} cols={[['tipo', 'Tipo'], ['sessoes', 'Sessões', num], ['horas', 'Horas', num],
                ['custo_direto', 'Custo direto', brl], ['pct_custo', '% do custo', PCT], ['custo_medio', 'Médio/sessão', brl]]} />
            </section>
            <section className="card">
              <h2>Monitorias por tema</h2>
              <p className="sub">Custo direto em {ano} · rótulo = sessões</p>
              <BarrasH rows={g.tema} label="tema" keys={['custo_direto']} colors={[COR.c0]} names={['Custo direto']} aria="Custo das monitorias por tema"
                fmt={(r, k) => brl(r[k]) + ' · ' + r.sessoes + ' sessões · médio ' + brl(r.custo_medio)} end={(r) => r.sessoes + ' s.'} />
            </section>
          </div>

          <section className="card">
            <h2>Mês a mês</h2>
            <p className="sub">Custo direto por mês de {ano} · dezembro é agenda prevista e a logística pode ainda não estar lançada</p>
            <Legenda itens={[[COR.prof, 'Professores'], [COR.log, 'Logística']]} />
            <GraficoMensal rows={g.mes} ano={ano} />
          </section>

          <div className="two">
            <section className="card">
              <h2>Presencial × online</h2>
              <p className="sub">Sessões sem as canceladas</p>
              <Tabela rows={g.mod} chave={(r) => r.modalidade} cols={[['modalidade', 'Modalidade'], ['sessoes', 'Sessões', num],
                ['custo_direto', 'Custo direto', brl], ['custo_medio', 'Médio/sessão', brl], ['logistica', 'Logística', brl]]} />
            </section>
            <section className="card">
              <h2>Atividades canceladas</h2>
              <p className="sub">CANCELADO e CANCELADO COM LOGISTICA: professor fora do custo, logística mantida</p>
              <div className="tiles">
                <div><div className="lbl sub">Canceladas</div><div className="val val--md">{num(g.canc.canceladas)}</div></div>
                <div><div className="lbl sub">Professor excluído</div><div className="val val--md">{brl(g.canc.prof_excluido)}</div></div>
                <div><div className="lbl sub">Logística mantida</div><div className="val val--md">{brl(g.canc.log_mantida)}</div></div>
                <div><div className="lbl sub">Fora do prazo (seguem no custo)</div><div className="val val--md">{num(g.canc.fora_prazo)}</div></div>
              </div>
            </section>
          </div>

          <section className="card">
            <h2>Canceladas por cliente</h2>
            <Tabela rows={clientes.filter((r) => r.canceladas > 0).sort((a, b) => b.prof_excluido_canc - a.prof_excluido_canc)} chave={(r) => r.cliente}
              cols={[['cliente', 'Cliente'], ['canceladas', 'Canceladas', num], ['prof_excluido_canc', 'Professor excluído', brl],
                ['log_mantida_canc', 'Logística mantida', brl], ['fora_prazo', 'Fora do prazo', num]]} />
          </section>

          <section className="card">
            <h2>Mapa cliente × atividade</h2>
            <p className="sub">Custo direto em {ano} (R$ mil) · quanto mais forte, maior o custo</p>
            <div className="rx-tw">
              <table className="hm">
                <thead><tr><th>Cliente</th>{g.mapa.tipos.map((tp) => <th key={tp}>{tp}</th>)}</tr></thead>
                <tbody>
                  {g.mapa.clientes.map((cl) => (
                    <tr key={cl}>
                      <td>{cl}</td>
                      {g.mapa.tipos.map((tp) => {
                        const v = g.mapa.valor(cl, tp)
                        return (
                          <td key={tp} style={v ? { background: `color-mix(in srgb, ${COR.c0hex} ${Math.round(10 + 80 * v / g.mapa.max)}%, transparent)` } : undefined}>
                            {v ? NUM1.format(v / 1000) : ''}
                          </td>
                        )
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section className="card">
            <h2>Quem demanda mais horas técnicas</h2>
            <p className="sub">Horas técnicas de {ano} divididas pelos meses de contrato no ano, para comparar quem entrou depois · sem as canceladas</p>
            <Legenda itens={[[COR.c0, 'Ano inteiro no programa'], [COR.c1, `Entrou durante ${ano}`]]} />
            <GraficoHorasTec clientes={clientes} ano={ano} />
          </section>

          <section className="card">
            <h2>Tabela detalhada por cliente</h2>
            <p className="sub">Clique no cabeçalho para ordenar</p>
            <div className="rx-tw">
              <table>
                <thead>
                  <tr>
                    {COLS_DETALHE.map(([k, label]) => (
                      <th key={k} className="sort" onClick={() => setOrdem((o) => ({ k, asc: o.k === k ? !o.asc : true }))}>
                        {label.replace('ANO', ano)}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {ordenar(clientes, ordem.k, ordem.asc).map((r) => (
                    <tr key={r.cliente}>
                      {COLS_DETALHE.map(([k, , f, cls]) => <td key={k} className={cls ? cls(r) : undefined}>{f ? f(r[k]) : r[k]}</td>)}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section className="card">
            <h2>Alertas de qualidade dos dados</h2>
            <Tabela rows={alertas} chave={(r) => r.tipo + '|' + r.cliente}
              cols={[['tipo', 'Alerta', null, 'txt'], ['cliente', 'Cliente', null, 'txt'], ['detalhe', 'Detalhe', null, 'txt']]} />
          </section>

          <details>
            <summary>Notas de metodologia</summary>
            <ul>
              <li><b>Carteira:</b> empresas com situação ATIVA PAEX e programa PAEX no quadro 01-EMPRESAS, conforme a situação de hoje no Monday.
                {semAtividade.length > 0 && <> Clientes sem atividade lançada em {ano} ({semAtividade.join(', ')}) ficam fora dos totais e aparecem nos alertas.</>}</li>
              <li><b>Receita:</b> mensalidade × meses de contrato em {ano}, da entrada (ou janeiro) até dezembro.</li>
              <li><b>Royalties FDC:</b> 30% da receita, valor fixo que não existe em nenhum quadro do Monday.</li>
              <li><b>Professores:</b> custo hora-aula + hora técnica dos quadros LOGISTICA, excluindo as atividades com status CANCELADO e CANCELADO COM LOGISTICA. As canceladas fora do prazo seguem no custo, porque o professor é pago.</li>
              <li><b>Logística:</b> aéreo + hospedagem + transporte, mantida em todas as atividades, inclusive nas canceladas (passagem e hotel já comprados são custo real).</li>
              <li><b>Custo direto</b> = professores + logística. <b>Rentabilidade direta</b> = (receita − custo direto) ÷ receita, sem royalties. <b>Margem final</b> = receita − royalties − custo direto.</li>
              <li>Itens que agrupam várias datas foram divididos igualmente entre as datas, e cada parte entra no seu mês.</li>
              {entraram.length > 0 && (
                <li><b>Entradas durante {ano}:</b> quem entrou no programa ao longo do ano ({entraram.map((c) => `${c.cliente} em ${MESES[+c.entrada.slice(5, 7) - 1]}`).join(', ')}) tem receita só dos meses de contrato. Para comparar com quem esteve o ano inteiro, use as colunas por mês (H. téc./mês) e os percentuais sobre a receita.</li>
              )}
              <li><b>Horas técnicas:</b> campo de horas técnicas dos quadros LOGISTICA nas sessões de {ano}, sem as canceladas (CANCELADO e CANCELADO COM LOGISTICA). O custo é o custo de hora técnica do Monday. Hora técnica acima de 40 h num item é tratada como erro de digitação e zerada.</li>
              <li>Impostos, equipe interna e estrutura não estão nos quadros e não entram no cálculo.</li>
              <li>Sessões de dezembro/{ano} são agenda prevista; a logística delas pode ainda não estar lançada.</li>
            </ul>
          </details>
        </div>
      )}
    </div>
  )
}
