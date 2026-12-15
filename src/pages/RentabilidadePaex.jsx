import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useRentabilidadePaex } from '../hooks/useRentabilidadePaex'
import { agruparSessoes, classeMargem, mapaClienteTipo, ordenarClientes, porMes, totaisCarteira } from '../lib/rentabilidade'
import './rentabilidade-paex.css'

const ABAS = [
  { id: 'geral', label: 'Visão geral' },
  { id: 'atividades', label: 'Atividades' },
  { id: 'clientes', label: 'Clientes' },
  { id: 'cancelamentos', label: 'Cancelamentos e alertas' },
]

const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez']

// Partes da receita, na ordem em que aparecem na barra de cada cliente.
const PARTES = [
  { campo: 'pct_professores', label: 'Professores', cor: '#08373F' },
  { campo: 'pct_logistica', label: 'Logística', cor: '#FE8F20' },
  { campo: 'pct_royalties', label: 'Royalties FDC', cor: '#B9C4C6' },
  { campo: 'pct_margem_final', label: 'Margem final', cor: '#5FA8AD' },
]

const brl = (v) => (v === null || v === undefined ? '—' : v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 }))
const mil = (v) => (Math.abs(v) >= 1e6 ? `R$ ${(v / 1e6).toLocaleString('pt-BR', { maximumFractionDigits: 2 })} mi` : `R$ ${Math.round(v / 1000).toLocaleString('pt-BR')} mil`)
const pct = (v, casas = 1) => (v === null || v === undefined ? '—' : `${(v * 100).toLocaleString('pt-BR', { minimumFractionDigits: casas, maximumFractionDigits: casas })}%`)
const num = (v, casas = 0) => (v ?? 0).toLocaleString('pt-BR', { maximumFractionDigits: casas })

function Barra({ valor, maximo, cor = 'var(--petroleo)' }) {
  const w = maximo ? Math.max(0, (valor / maximo) * 100) : 0
  return <span className="pkt-rent-barra"><i style={{ width: `${w}%`, background: cor }} /></span>
}

function TabelaGrupos({ grupos, rotulo }) {
  const maximo = Math.max(0, ...grupos.map((g) => g.custo_direto))
  return (
    <table className="pkt-rent-tabela">
      <thead>
        <tr><th>{rotulo}</th><th className="num">Sessões</th><th className="num">Canceladas</th><th className="num">Custo direto</th><th className="num">Custo / sessão</th><th aria-label="proporção" /></tr>
      </thead>
      <tbody>
        {grupos.map((g) => (
          <tr key={g.chave}>
            <td>{g.chave}</td>
            <td className="num">{num(g.sessoes)}</td>
            <td className="num">{num(g.canceladas)}</td>
            <td className="num">{brl(g.custo_direto)}</td>
            <td className="num">{g.sessoes ? brl(g.custo_medio) : '—'}</td>
            <td className="pkt-rent-col-barra"><Barra valor={g.custo_direto} maximo={maximo} /></td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}

const COLUNAS_CLIENTES = [
  { campo: 'cliente', label: 'Cliente' },
  { campo: 'receita', label: 'Receita', fmt: brl },
  { campo: 'professores', label: 'Professores', fmt: brl },
  { campo: 'logistica', label: 'Logística', fmt: brl },
  { campo: 'custo_direto', label: 'Custo direto', fmt: brl },
  { campo: 'margem_final', label: 'Margem final', fmt: brl },
  { campo: 'pct_margem_final', label: '% margem', fmt: (v) => pct(v) },
  { campo: 'sessoes', label: 'Sessões', fmt: num },
  { campo: 'canceladas', label: 'Canc.', fmt: num },
  { campo: 'horas_tec_mes', label: 'H. téc./mês', fmt: (v) => num(v, 1) },
]

export function RentabilidadePaex() {
  const navigate = useNavigate()
  const { anos, ano, dados, loading, error, escolherAno, refresh } = useRentabilidadePaex()
  const [aba, setAba] = useState('geral')
  const [ordem, setOrdem] = useState({ campo: 'custo_direto', dir: 'desc' })

  const clientes = useMemo(() => dados?.clientes || [], [dados])
  const sessoes = useMemo(() => dados?.sessoes || [], [dados])
  const alertas = dados?.alertas || []
  const t = useMemo(() => totaisCarteira(clientes), [clientes])
  const porTipo = useMemo(() => agruparSessoes(sessoes, 'tipo'), [sessoes])
  const porTema = useMemo(() => agruparSessoes(sessoes, 'tema', (s) => s.tipo === 'Monitoria'), [sessoes])
  const porModalidade = useMemo(() => agruparSessoes(sessoes, 'modalidade'), [sessoes])
  const meses = useMemo(() => (ano ? porMes(sessoes, ano) : []), [sessoes, ano])
  const mapa = useMemo(() => mapaClienteTipo(sessoes), [sessoes])
  const ordenados = useMemo(() => ordenarClientes(clientes, ordem.campo, ordem.dir), [clientes, ordem])
  const porMargem = useMemo(() => ordenarClientes(clientes, 'pct_margem_final', 'asc'), [clientes])
  const comCancel = useMemo(() => ordenarClientes(clientes.filter((c) => c.canceladas || c.fora_prazo), 'prof_excluido_canc', 'desc'), [clientes])

  const maxMes = Math.max(0, ...meses.map((m) => m.custo_direto))
  const atualizado = dados?.atualizado_em ? new Date(dados.atualizado_em) : null

  const ordenarPor = (campo) => setOrdem((o) => ({ campo, dir: o.campo === campo && o.dir === 'desc' ? 'asc' : 'desc' }))

  return (
    <div className="pkt-rent-page">
      <header className="pkt-rent-topbar">
        <button className="pkt-rent-topbar__btn" onClick={() => navigate('/pkt-hub')} aria-label="Voltar ao hub">←</button>
        <div className="pkt-rent-topbar__title">
          <span className="pkt-rent-topbar__eyebrow">Pekatê Brasil · Operação</span>
          <h1 className="pkt-rent-topbar__name">Rentabilidade PAEX <em>{ano || ''}</em></h1>
        </div>
        <div className="pkt-rent-topbar__spacer" />
        {anos.length > 1 && (
          <select className="pkt-rent-ano" value={ano || ''} onChange={(e) => escolherAno(Number(e.target.value))} aria-label="Ano">
            {anos.map((a) => <option key={a} value={a}>{a}</option>)}
          </select>
        )}
        {atualizado && (
          <span className="pkt-rent-topbar__hora">
            Recalculado em {atualizado.toLocaleDateString('pt-BR')} às {atualizado.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}
          </span>
        )}
        <button className="pkt-rent-topbar__btn" onClick={refresh} title="Recarregar" aria-label="Recarregar">⟳</button>
      </header>

      {loading && !dados && <p className="pkt-rent-vazio">Carregando…</p>}
      {error && <p className="pkt-rent-vazio">Não foi possível carregar a rentabilidade ({error}). Tente recarregar (⟳).</p>}
      {!loading && !error && !dados && (
        <p className="pkt-rent-vazio">Ainda não há cálculo gravado. O n8n recalcula a cada 2 horas, das 7h às 19h.</p>
      )}

      {dados && (
        <>
          <section className="pkt-rent-hero">
            <p className="pkt-rent-hero__sub">
              Carteira ATIVA PAEX · {t.clientes} clientes · jan–dez/{ano} · dados do Monday (01-EMPRESAS e quadros LOGÍSTICA), recalculados automaticamente
            </p>
            <p className="pkt-rent-hero__frase">
              A carteira fatura <b>{mil(t.receita)}</b> no ano. Professores e logística consomem <b>{pct(t.pct_professores + t.pct_logistica)}</b> da receita,
              os royalties FDC levam <b>{pct(t.pct_royalties, 0)}</b> e sobra uma margem final de <b>{pct(t.pct_margem_final)}</b> ({mil(t.margem_final)}).
            </p>
          </section>

          <div className="pkt-rent-kpis">
            <div className="pkt-rent-kpi"><span>Receita no ano</span><strong>{mil(t.receita)}</strong><small>mensalidade × meses de contrato</small></div>
            <div className="pkt-rent-kpi"><span>Custo direto</span><strong>{mil(t.custo_direto)}</strong><small>{pct(t.pct_professores)} professores · {pct(t.pct_logistica)} logística</small></div>
            <div className="pkt-rent-kpi"><span>Royalties FDC</span><strong>{mil(t.royalties)}</strong><small>30% da receita</small></div>
            <div className="pkt-rent-kpi pkt-rent-kpi--destaque"><span>Margem final</span><strong>{pct(t.pct_margem_final)}</strong><small>{mil(t.margem_final)} · direta {pct(t.pct_margem_direta)}</small></div>
            <div className="pkt-rent-kpi"><span>Sessões realizadas</span><strong>{num(t.sessoes)}</strong><small>{num(t.canceladas)} canceladas</small></div>
          </div>

          <div className="pkt-rent-abas" role="tablist">
            {ABAS.map((a) => (
              <button key={a.id} role="tab" aria-selected={aba === a.id} className="pkt-rent-aba" onClick={() => setAba(a.id)}>{a.label}</button>
            ))}
          </div>

          {dados.truncado && (
            <p className="pkt-rent-aviso">Atenção: algum quadro do Monday passou do limite de uma leitura — parte das atividades pode ter ficado de fora.</p>
          )}

          {aba === 'geral' && (
            <section className="pkt-rent-secao pkt-rent-duas">
              <div className="pkt-rent-card">
                <h2>Para onde vai a receita de cada cliente</h2>
                <p className="pkt-rent-cap">Ordenado da menor para a maior margem final. Margem abaixo de 45% em vermelho, entre 45% e 50% em laranja.</p>
                <div className="pkt-rent-legenda">
                  {PARTES.map((p) => <span key={p.campo}><i style={{ background: p.cor }} />{p.label}</span>)}
                </div>
                <div className="pkt-rent-destino">
                  {porMargem.map((c) => (
                    <div className="pkt-rent-destino__linha" key={c.cliente}>
                      <span className="pkt-rent-destino__nome" title={c.razao_social}>{c.cliente}</span>
                      <span className="pkt-rent-destino__barra">
                        {PARTES.map((p) => (
                          <i key={p.campo} style={{ width: `${Math.max(0, (c[p.campo] || 0) * 100)}%`, background: p.cor }}
                            title={`${c.cliente} · ${p.label}: ${pct(c[p.campo])}`} />
                        ))}
                      </span>
                      <span className={`pkt-rent-margem pkt-rent-margem--${classeMargem(c.pct_margem_final)}`}>{pct(c.pct_margem_final)}</span>
                    </div>
                  ))}
                </div>
              </div>
              <div className="pkt-rent-card">
                <h2>Custo direto por mês</h2>
                <p className="pkt-rent-cap">Professores + logística das sessões de cada mês (dezembro = agenda prevista).</p>
                <div className="pkt-rent-legenda">
                  <span><i style={{ background: '#08373F' }} />Professores</span>
                  <span><i style={{ background: '#FE8F20' }} />Logística</span>
                </div>
                <div className="pkt-rent-meses">
                  {meses.map((m, i) => (
                    <div className="pkt-rent-mes" key={m.mes} title={`${MESES[i]}: ${brl(m.custo_direto)} · ${m.sessoes} sessões`}>
                      <div className="pkt-rent-mes__pilha">
                        <i style={{ height: `${maxMes ? (m.custo_log / maxMes) * 100 : 0}%`, background: '#FE8F20' }} />
                        <i style={{ height: `${maxMes ? (m.custo_prof / maxMes) * 100 : 0}%`, background: '#08373F' }} />
                      </div>
                      <span className="pkt-rent-mes__valor">{m.custo_direto ? `${Math.round(m.custo_direto / 1000)}k` : '—'}</span>
                      <span className="pkt-rent-mes__nome">{MESES[i]}</span>
                    </div>
                  ))}
                </div>
                <h2 className="pkt-rent-sub">Presencial x online</h2>
                <TabelaGrupos grupos={porModalidade} rotulo="Modalidade" />
              </div>
            </section>
          )}

          {aba === 'atividades' && (
            <section className="pkt-rent-secao pkt-rent-duas">
              <div className="pkt-rent-card">
                <h2>Custo por tipo de atividade</h2>
                <p className="pkt-rent-cap">Sessões realizadas no ano; o custo inclui a logística mantida de canceladas.</p>
                <TabelaGrupos grupos={porTipo} rotulo="Tipo" />
                <h2 className="pkt-rent-sub">Monitorias por tema</h2>
                <TabelaGrupos grupos={porTema} rotulo="Tema" />
              </div>
              <div className="pkt-rent-card">
                <h2>Sessões por cliente e tipo</h2>
                <p className="pkt-rent-cap">Quantidade de sessões realizadas; quanto mais escuro, mais sessões.</p>
                <div className="pkt-rent-mapa-wrap">
                  <table className="pkt-rent-mapa">
                    <thead>
                      <tr><th />{mapa.tipos.map((tp) => <th key={tp}><span>{tp}</span></th>)}</tr>
                    </thead>
                    <tbody>
                      {mapa.linhas.map((l) => (
                        <tr key={l.cliente}>
                          <th>{l.cliente}</th>
                          {mapa.tipos.map((tp) => {
                            const v = l.valores[tp] || 0
                            const a = mapa.maximo ? 0.12 + (v / mapa.maximo) * 0.88 : 0
                            return (
                              <td key={tp} title={`${l.cliente} · ${tp}: ${v}`}
                                style={v ? { background: `rgba(8,55,63,${a})`, color: a > 0.5 ? '#fff' : 'var(--t-text)' } : undefined}>
                                {v || ''}
                              </td>
                            )
                          })}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </section>
          )}

          {aba === 'clientes' && (
            <section className="pkt-rent-secao">
              <div className="pkt-rent-card">
                <h2>Detalhamento por cliente</h2>
                <p className="pkt-rent-cap">Clique no título de uma coluna para ordenar.</p>
                <div className="pkt-rent-rolagem">
                  <table className="pkt-rent-tabela pkt-rent-tabela--clientes">
                    <thead>
                      <tr>
                        {COLUNAS_CLIENTES.map((c) => (
                          <th key={c.campo} className={c.campo === 'cliente' ? '' : 'num'}>
                            <button onClick={() => ordenarPor(c.campo)}>
                              {c.label}{ordem.campo === c.campo ? (ordem.dir === 'desc' ? ' ▼' : ' ▲') : ''}
                            </button>
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {ordenados.map((c) => (
                        <tr key={c.cliente}>
                          {COLUNAS_CLIENTES.map((col) => (
                            <td key={col.campo} className={col.campo === 'cliente' ? '' : 'num'}>
                              {col.campo === 'cliente' ? (
                                <>
                                  <span title={c.razao_social}>{c.cliente}</span>
                                  {c.meses < 12 && <small className="pkt-rent-tag">{c.meses} meses</small>}
                                  {c.alerta && <small className="pkt-rent-tag pkt-rent-tag--alerta" title={c.alerta}>!</small>}
                                </>
                              ) : col.campo === 'pct_margem_final' ? (
                                <span className={`pkt-rent-margem pkt-rent-margem--${classeMargem(c.pct_margem_final)}`}>{col.fmt(c[col.campo])}</span>
                              ) : col.fmt(c[col.campo])}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                    <tfoot>
                      <tr>
                        <td>Carteira</td><td className="num">{brl(t.receita)}</td><td className="num">{brl(t.professores)}</td>
                        <td className="num">{brl(t.logistica)}</td><td className="num">{brl(t.custo_direto)}</td><td className="num">{brl(t.margem_final)}</td>
                        <td className="num">{pct(t.pct_margem_final)}</td><td className="num">{num(t.sessoes)}</td><td className="num">{num(t.canceladas)}</td><td />
                      </tr>
                    </tfoot>
                  </table>
                </div>
              </div>
            </section>
          )}

          {aba === 'cancelamentos' && (
            <section className="pkt-rent-secao pkt-rent-duas">
              <div className="pkt-rent-card">
                <h2>Cancelamentos</h2>
                <p className="pkt-rent-cap">
                  {num(t.canceladas)} sessões canceladas tiraram {brl(t.prof_excluido_canc)} de professores do custo; a logística dessas
                  sessões ({brl(t.log_mantida_canc)}) continua no custo. {num(t.fora_prazo)} cancelamentos fora do prazo mantêm o custo inteiro.
                </p>
                <table className="pkt-rent-tabela">
                  <thead>
                    <tr><th>Cliente</th><th className="num">Canceladas</th><th className="num">Fora do prazo</th><th className="num">Professores excluídos</th><th className="num">Logística mantida</th></tr>
                  </thead>
                  <tbody>
                    {comCancel.map((c) => (
                      <tr key={c.cliente}>
                        <td>{c.cliente}</td><td className="num">{num(c.canceladas)}</td><td className="num">{num(c.fora_prazo)}</td>
                        <td className="num">{brl(c.prof_excluido_canc)}</td><td className="num">{brl(c.log_mantida_canc)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="pkt-rent-card">
                <h2>Alertas de qualidade dos dados</h2>
                <p className="pkt-rent-cap">Pontos do Monday que podem distorcer o cálculo.</p>
                <ul className="pkt-rent-alertas">
                  {alertas.map((a, i) => (
                    <li key={i}>
                      <strong>{a.cliente}</strong> · {a.tipo}
                      <span>{a.detalhe}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </section>
          )}

          <details className="pkt-rent-notas">
            <summary>Como o cálculo funciona</summary>
            <p>
              <b>Carteira:</b> empresas com situação ATIVA PAEX e programa PAEX no quadro 01-EMPRESAS. Quem não tem nenhuma atividade no ano fica fora
              e aparece nos alertas. Empresas que deixam de estar ATIVA PAEX saem do cálculo inteiro, inclusive dos meses em que estavam ativas.
            </p>
            <p>
              <b>Receita:</b> mensalidade × meses de contrato no ano (da entrada, ou de janeiro, até dezembro). <b>Royalties FDC:</b> 30% fixos da receita.
            </p>
            <p>
              <b>Professores:</b> custo de hora-aula + hora técnica dos quadros LOGÍSTICA. Sessões com status CANCELADO ou CANCELADO COM LOGÍSTICA saem
              do custo de professor; canceladas fora do prazo continuam. Hora técnica acima de 40 h num item é tratada como erro de digitação e zerada.
              <b> Logística:</b> aéreo + hospedagem + transporte (ou o custo de logística informado), mantida mesmo nas canceladas.
            </p>
            <p>
              <b>Custo direto</b> = professores + logística. <b>Margem final</b> = receita − royalties − custo direto. Itens com várias datas são divididos
              igualmente entre elas. Dezembro reflete a agenda prevista. O n8n recalcula a cada 2 horas, das 7h às 19h.
            </p>
          </details>
        </>
      )}
    </div>
  )
}
