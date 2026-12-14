import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useCronogramaData } from '../hooks/useCronogramaData'
import { CRONOGRAMA_ANO, PROGRAMAS_CRONOGRAMA } from '../config/cronograma'
import { calcularConflitos, filtrarEncontros, resumoCronograma } from '../lib/cronograma'
import { Agenda, Calendario, Conflitos, DetalheDia, LinhaDoTempo } from '../components/cronograma/CronogramaViews'
import './cronograma-operacoes.css'

const ABAS = [
  { id: 'calendario', label: 'Calendário' },
  { id: 'linha', label: 'Linha do tempo' },
  { id: 'agenda', label: 'Agenda' },
  { id: 'conflitos', label: 'Conflitos' },
]

export function CronogramaOperacoes() {
  const navigate = useNavigate()
  const { encontros, truncado, loading, error, lastUpdated, refresh } = useCronogramaData()
  const [ativos, setAtivos] = useState(() => new Set(PROGRAMAS_CRONOGRAMA.map((p) => p.id)))
  const [soConflitos, setSoConflitos] = useState(false)
  const [aba, setAba] = useState('calendario')
  const [selecionado, setSelecionado] = useState(null)

  const conflitos = useMemo(() => calcularConflitos(encontros), [encontros])
  const conflitosPorData = useMemo(() => new Map(conflitos.map((c) => [c.data, c])), [conflitos])
  const resumo = useMemo(() => resumoCronograma(encontros, conflitos), [encontros, conflitos])
  const visiveis = useMemo(
    () => filtrarEncontros(encontros, { ativos, soConflitos, conflitos }),
    [encontros, ativos, soConflitos, conflitos],
  )

  // Dia mostrado no detalhe: o clicado; senão a primeira data com conflito; senão o primeiro encontro.
  const diaDetalhe = selecionado || conflitos[0]?.data || visiveis[0]?.data || null

  const alternar = (id) => {
    setAtivos((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  const irParaDia = (d) => {
    setSelecionado(d)
    setAba('calendario')
  }

  const semDados = !loading && error && !encontros.length
  const kpi = (v) => (loading && !encontros.length ? '—' : v)

  return (
    <div className="pkt-crono-page">
      <header className="pkt-crono-topbar">
        <button className="pkt-crono-topbar__btn" onClick={() => navigate('/pkt-hub')} aria-label="Voltar ao hub">←</button>
        <div className="pkt-crono-topbar__title">
          <span className="pkt-crono-topbar__eyebrow">Pekatê Brasil · Operação</span>
          <h1 className="pkt-crono-topbar__name">Cronograma Unificado <em>{CRONOGRAMA_ANO}</em></h1>
        </div>
        <div className="pkt-crono-topbar__spacer" />
        {error && encontros.length > 0 && <span className="pkt-crono-topbar__erro">Falha na última atualização</span>}
        {lastUpdated && (
          <span className="pkt-crono-topbar__hora">
            Atualizado às {lastUpdated.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}
          </span>
        )}
        <button className="pkt-crono-topbar__btn" onClick={refresh} title="Atualizar agora" aria-label="Atualizar">⟳</button>
      </header>

      <section className="pkt-crono-hero">
        <p className="pkt-crono-hero__sub">
          06-Operações · PDD, PDC, PDG, Comitê de Presidentes, Pós-Graduação T11 e T12, Jornada C-level, LDI e Gecom ·
          encontros confirmados + Comitês de Presidentes · dados ao vivo do Monday
        </p>
        <p className="pkt-crono-hero__frase">
          Em {CRONOGRAMA_ANO} são <b>{kpi(resumo.encontros)}</b> encontros distribuídos em <b>{kpi(resumo.diasComEvento)}</b> dias.{' '}
          <b>{kpi(resumo.datasConflito)}</b> datas reúnem mais de um programa, e em <b>{kpi(resumo.datasSobreposicao)}</b> delas os horários se sobrepõem.
        </p>
      </section>

      <div className="pkt-crono-kpis">
        <div className="pkt-crono-kpi"><span>Encontros em {CRONOGRAMA_ANO}</span><strong>{kpi(resumo.encontros)}</strong><small>todos os 9 programas</small></div>
        <div className="pkt-crono-kpi"><span>Dias com atividade</span><strong>{kpi(resumo.diasComEvento)}</strong><small>datas distintas no calendário</small></div>
        <div className="pkt-crono-kpi pkt-crono-kpi--alerta"><span>Datas com mais de um programa</span><strong>{kpi(resumo.datasConflito)}</strong><small>mesma data, programas diferentes</small></div>
        <div className="pkt-crono-kpi pkt-crono-kpi--alerta"><span>Com horário sobreposto</span><strong>{kpi(resumo.datasSobreposicao)}</strong><small>choque real de agenda</small></div>
      </div>

      <div className="pkt-crono-filtros" role="group" aria-label="Programas exibidos">
        {PROGRAMAS_CRONOGRAMA.map((p) => (
          <button key={p.id} className="pkt-crono-chip" aria-pressed={ativos.has(p.id)} onClick={() => alternar(p.id)}>
            <i style={{ background: p.cor }} />{p.label}
          </button>
        ))}
        <label className="pkt-crono-toggle">
          <input type="checkbox" checked={soConflitos} onChange={(e) => setSoConflitos(e.target.checked)} /> Só datas com conflito
        </label>
      </div>

      <div className="pkt-crono-abas" role="tablist">
        {ABAS.map((a) => (
          <button key={a.id} role="tab" aria-selected={aba === a.id} className="pkt-crono-aba" onClick={() => setAba(a.id)}>{a.label}</button>
        ))}
      </div>

      {truncado && (
        <p className="pkt-crono-aviso">Atenção: o Monday devolveu mais itens do que o limite de uma leitura — alguns encontros podem não aparecer.</p>
      )}

      {loading && !encontros.length && <p className="pkt-crono-vazio">Carregando dados do Monday…</p>}
      {semDados && <p className="pkt-crono-vazio">Não foi possível carregar os dados do Monday. Tente atualizar (⟳).</p>}

      {encontros.length > 0 && (
        <section className="pkt-crono-secao">
          {aba === 'calendario' && (
            <div className="pkt-crono-cal">
              <Calendario encontros={visiveis} conflitosPorData={conflitosPorData} selecionado={diaDetalhe} onSelecionar={setSelecionado} />
              <aside className="pkt-crono-card pkt-crono-detalhe">
                <h2>Detalhe do dia</h2>
                <p className="pkt-crono-cap">Clique em um dia do calendário. Dias com borda laranja têm mais de um programa.</p>
                <DetalheDia data={diaDetalhe} encontros={encontros} conflito={conflitosPorData.get(diaDetalhe)} />
              </aside>
            </div>
          )}
          {aba === 'linha' && (
            <div className="pkt-crono-card">
              <h2>Linha do tempo por programa</h2>
              <p className="pkt-crono-cap">Cada marca é um dia de encontro. Linhas laranja verticais indicam datas com mais de um programa.</p>
              <LinhaDoTempo encontros={visiveis} ativos={ativos} conflitosPorData={conflitosPorData} onSelecionar={irParaDia} />
            </div>
          )}
          {aba === 'agenda' && (
            <div className="pkt-crono-card">
              <h2>Agenda completa</h2>
              <p className="pkt-crono-cap">Todos os encontros em ordem de data. A barra laranja à esquerda marca datas com mais de um programa.</p>
              <Agenda encontros={visiveis} conflitosPorData={conflitosPorData} />
            </div>
          )}
          {aba === 'conflitos' && (
            <div className="pkt-crono-card">
              <h2>Datas com mais de um programa</h2>
              <p className="pkt-crono-cap">“Sobreposto” quando os horários de programas diferentes se cruzam; “mesmo dia” quando acontecem em turnos distintos.</p>
              <Conflitos conflitos={conflitos} ativos={ativos} onSelecionar={irParaDia} />
            </div>
          )}
        </section>
      )}

      <details className="pkt-crono-notas">
        <summary>Como o painel funciona</summary>
        <p>
          Fontes no Monday (área 06-OPERAÇÕES): PDD 2027; ABERTOS 2027 (grupos PDC, Jornada C-level, LDI e Gecom); PDG CONSTRUÇÃO 2026
          (módulos com data em 2027); COMITÊS E ATIVIDADES PEKATE (grupo Comitês de Presidentes 2027); PÓS GRADUAÇÃO (grupos T11 e T12).
          Só entram itens com a coluna de data preenchida em 2027 e com Status encontro = CONFIRMADO. Exceção: os Comitês de Presidentes
          aparecem também quando estão “aguardando confirmação da data”, e o status aparece no detalhe do dia e na agenda.
        </p>
        <p>
          Conflito = mesma data com programas diferentes. Comitês sem hora de término são considerados até as 18:00. Vários itens do PDC no
          mesmo dia (um por professor) contam como o mesmo programa. Os dados atualizam sozinhos a cada 15 minutos.
        </p>
      </details>
    </div>
  )
}
