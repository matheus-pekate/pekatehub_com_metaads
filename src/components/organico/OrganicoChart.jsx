import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, LabelList, ResponsiveContainer } from 'recharts'

// Ordem de empilhamento (de baixo pra cima) e cores validadas contra daltonismo
// (dataviz/validate_palette: perdido↔aberto↔ganho↔caixa, todos os pares PASS).
export const SITUACOES_GRAFICO = [
  { id: 'perdido', label: 'Perdido', cor: '#CB5B36' },
  { id: 'aberto', label: 'Aberto', cor: '#1E6CB6' },
  { id: 'ganho', label: 'Ganho', cor: '#2E9E6A' },
  { id: 'caixa', label: 'Na caixa de entrada', cor: '#E8962E' },
]

function GraficoTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null
  const p = payload[0].payload
  return (
    <div className="pkt-organico-chart__tooltip">
      <p className="pkt-organico-chart__tooltip-title">{label} · <strong>{p.total}</strong> {p.total === 1 ? 'lead' : 'leads'}</p>
      {[...SITUACOES_GRAFICO].reverse().map((s) => (
        <p key={s.id}>
          <span className="pkt-organico-chart__dot" style={{ background: s.cor }} />
          {s.label}: <strong>{p[s.id]}</strong>
        </p>
      ))}
    </div>
  )
}

// Total escrito em cima da pilha (preso ao último segmento, mesmo quando ele é 0).
function TotalLabel({ x, y, width, value }) {
  if (!value) return null
  return (
    <text x={x + width / 2} y={y - 6} textAnchor="middle" className="pkt-organico-chart__total">
      {value}
    </text>
  )
}

export function OrganicoChart({ serie, titulo }) {
  const ultimo = SITUACOES_GRAFICO[SITUACOES_GRAFICO.length - 1].id
  return (
    <section className="pkt-organico-chart">
      <header className="pkt-organico-chart__head">
        <h2 className="pkt-organico-chart__title">{titulo}</h2>
        <ul className="pkt-organico-chart__legend">
          {SITUACOES_GRAFICO.map((s) => (
            <li key={s.id}>
              <span className="pkt-organico-chart__dot" style={{ background: s.cor }} />
              {s.label}
            </li>
          ))}
        </ul>
      </header>
      {serie.length === 0 ? (
        <p className="pkt-organico-empty">Sem entradas para mostrar.</p>
      ) : (
        <ResponsiveContainer width="100%" height={260}>
          <BarChart data={serie} margin={{ top: 22, right: 8, bottom: 0, left: -18 }} barCategoryGap="22%">
            <CartesianGrid vertical={false} stroke="rgba(8, 55, 63, .08)" />
            <XAxis dataKey="periodo" tickLine={false} axisLine={false} tick={{ fill: 'var(--t-text-teal)', fontSize: 12 }} />
            <YAxis allowDecimals={false} tickLine={false} axisLine={false} tick={{ fill: 'var(--t-text-teal)', fontSize: 12 }} />
            <Tooltip content={<GraficoTooltip />} cursor={{ fill: 'rgba(8, 55, 63, .05)' }} />
            {SITUACOES_GRAFICO.map((s) => (
              <Bar key={s.id} dataKey={s.id} stackId="situacao" fill={s.cor} stroke="var(--t-surface)" strokeWidth={2} isAnimationActive={false}>
                {s.id === ultimo && <LabelList dataKey="total" content={<TotalLabel />} />}
              </Bar>
            ))}
          </BarChart>
        </ResponsiveContainer>
      )}
    </section>
  )
}
