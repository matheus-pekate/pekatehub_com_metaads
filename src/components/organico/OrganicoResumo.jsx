import { PieChart, Pie, Cell, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, LabelList, ResponsiveContainer } from 'recharts'
import { SITUACOES_GRAFICO } from './OrganicoChart'

const pct = (n, total) => (total > 0 ? Math.round((n / total) * 100) : 0)

function PizzaTooltip({ active, payload }) {
  if (!active || !payload?.length) return null
  const p = payload[0].payload
  return (
    <div className="pkt-organico-chart__tooltip">
      <p>
        <span className="pkt-organico-chart__dot" style={{ background: p.cor }} />
        {p.label}: <strong>{p.valor}</strong> ({p.pct}%)
      </p>
    </div>
  )
}

function ProgramaTooltip({ active, payload, label }) {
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

// Total escrito na ponta direita da barra empilhada.
function TotalFimLabel({ x, y, width, height, value }) {
  if (!value) return null
  return (
    <text x={x + width + 8} y={y + height / 2} dominantBaseline="central" className="pkt-organico-chart__total">
      {value}
    </text>
  )
}

export function OrganicoResumo({ totais, porPrograma, periodo }) {
  const fatias = SITUACOES_GRAFICO.map((s) => ({ ...s, valor: totais[s.id], pct: pct(totais[s.id], totais.total) }))
  const ultimo = SITUACOES_GRAFICO[SITUACOES_GRAFICO.length - 1].id
  const alturaBarras = Math.max(180, porPrograma.length * 38 + 30)

  return (
    <div className="pkt-organico-resumo">
      <section className="pkt-organico-chart">
        <header className="pkt-organico-chart__head">
          <h2 className="pkt-organico-chart__title">Situação dos leads · {periodo}</h2>
        </header>
        {totais.total === 0 ? (
          <p className="pkt-organico-empty">Sem entradas para mostrar.</p>
        ) : (
          <div className="pkt-organico-pizza">
            <div className="pkt-organico-pizza__grafico">
              <ResponsiveContainer width="100%" height={220}>
                <PieChart>
                  <Pie
                    data={fatias.filter((f) => f.valor > 0)}
                    dataKey="valor"
                    nameKey="label"
                    innerRadius="58%"
                    outerRadius="92%"
                    startAngle={90}
                    endAngle={-270}
                    stroke="var(--t-surface)"
                    strokeWidth={2}
                    isAnimationActive={false}
                  >
                    {fatias.filter((f) => f.valor > 0).map((f) => <Cell key={f.id} fill={f.cor} />)}
                  </Pie>
                  <Tooltip content={<PizzaTooltip />} />
                </PieChart>
              </ResponsiveContainer>
              <div className="pkt-organico-pizza__centro">
                <strong>{totais.total}</strong>
                <span>leads</span>
              </div>
            </div>
            <ul className="pkt-organico-pizza__legenda">
              {[...fatias].reverse().map((f) => (
                <li key={f.id}>
                  <span className="pkt-organico-chart__dot" style={{ background: f.cor }} />
                  <span className="pkt-organico-pizza__nome">{f.label}</span>
                  <strong>{f.valor}</strong>
                  <span className="pkt-organico-pizza__pct">{f.pct}%</span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>

      <section className="pkt-organico-chart">
        <header className="pkt-organico-chart__head">
          <h2 className="pkt-organico-chart__title">Leads por programa · {periodo}</h2>
        </header>
        {porPrograma.length === 0 ? (
          <p className="pkt-organico-empty">Sem entradas para mostrar.</p>
        ) : (
          <ResponsiveContainer width="100%" height={alturaBarras}>
            <BarChart data={porPrograma} layout="vertical" margin={{ top: 4, right: 36, bottom: 0, left: 0 }} barCategoryGap="24%">
              <CartesianGrid horizontal={false} stroke="rgba(8, 55, 63, .08)" />
              <XAxis type="number" allowDecimals={false} tickLine={false} axisLine={false} tick={{ fill: 'var(--t-text-teal)', fontSize: 12 }} />
              <YAxis type="category" dataKey="programa" width={130} tickLine={false} axisLine={false} tick={{ fill: 'var(--t-text)', fontSize: 13 }} />
              <Tooltip content={<ProgramaTooltip />} cursor={{ fill: 'rgba(8, 55, 63, .05)' }} />
              {SITUACOES_GRAFICO.map((s) => (
                <Bar key={s.id} dataKey={s.id} stackId="situacao" fill={s.cor} stroke="var(--t-surface)" strokeWidth={2} isAnimationActive={false}>
                  {s.id === ultimo && <LabelList dataKey="total" content={<TotalFimLabel />} />}
                </Bar>
              ))}
            </BarChart>
          </ResponsiveContainer>
        )}
      </section>
    </div>
  )
}
