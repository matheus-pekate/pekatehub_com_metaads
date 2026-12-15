import { useState, useEffect, useRef, useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, Cell, LabelList, ResponsiveContainer } from 'recharts'
import { GeneralDocsGrid } from '../components/docs/GeneralDocsGrid'
import { LinhasPanel } from '../components/linhas/LinhasPanel'
import { ThemeToggle } from '../components/layout/ThemeToggle'
import { useDashboardData } from '../hooks/useDashboardData'
import { useB2BDashboardData } from '../hooks/useB2BDashboardData'
import { useEventosData } from '../hooks/useEventosData'
import { useLauraPerformance } from '../hooks/useLauraPerformance'
import { useLauraFunil } from '../hooks/useLauraFunil'
import { PROGRAMS } from '../config/metaAds'
import { buildPipedriveDealUrl } from '../config/pipedrive'
import { supabase } from '../lib/supabaseClient'
import './pkt-hub.css'

const SIDEBAR_ITEMS = [
  { id: 'home', label: 'Home', icon: 'home' },
  { id: 'comercial', label: 'Comercial', icon: 'chart' },
  { id: 'metas', label: 'Metas', icon: 'target' },
  { id: 'marketing', label: 'Marketing', icon: 'megaphone' },
  { id: 'operacao', label: 'Operação', icon: 'gear' },
  { id: 'agentes', label: 'Agentes', icon: 'bot' },
  { id: 'linhas', label: 'Linhas', icon: 'phone' },
  { id: 'documentacao', label: 'Documentação', icon: 'doc' },
  { id: 'erp', label: 'Comissões', icon: 'money', url: 'https://erp-pekate.netlify.app' }, // abre o ERP de comissões em outra aba (login próprio)
  { id: 'tv', label: 'TV', icon: 'tv', href: '/tv' }, // abre a tela de TV (B2C → B2B → Marketing em loop)
]

const AGENT_SUBTABS = ['Funis', 'Performance', 'Conversas']

function formatBRL(value) {
  return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 }).format(value)
}

function formatCompactBRL(value) {
  if (value >= 1_000_000) return `R$ ${(value / 1_000_000).toFixed(1)}M`
  if (value >= 1_000) return `R$ ${Math.round(value / 1000)}k`
  return formatBRL(value)
}

// Evento mais próximo: prioriza o próximo que ainda vai acontecer; se não
// houver nenhum futuro cadastrado, cai pro mais recente que já rolou (mesmo
// critério de fallback do resto do hub — nunca fica sem nada pra mostrar).
function getNextEvento(eventos) {
  const now = new Date()
  const upcoming = eventos
    .filter((e) => e.start_date && new Date(e.start_date) >= now)
    .sort((a, b) => new Date(a.start_date) - new Date(b.start_date))
  if (upcoming.length > 0) return upcoming[0]
  const past = eventos.filter((e) => e.start_date).sort((a, b) => new Date(b.start_date) - new Date(a.start_date))
  return past[0] || null
}

function formatEventoDate(startDate) {
  if (!startDate) return ''
  const start = new Date(startDate)
  const dateLabel = start.toLocaleDateString('pt-BR', { day: '2-digit', month: 'long', year: 'numeric' })
  const timeLabel = start.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })
  return `${dateLabel} · ${timeLabel}`
}

function ProgramChartTooltip({ active, payload }) {
  if (!active || !payload || !payload.length) return null
  const p = payload[0].payload
  const pct = p.meta > 0 ? Math.round((p.atual / p.meta) * 100) : 0
  return (
    <div className="hub-chart-tooltip">
      <p className="hub-chart-tooltip__label">{p.name}</p>
      <p>Meta: <strong>{formatBRL(p.meta)}</strong></p>
      <p>Atual: <strong>{formatBRL(p.atual)}</strong> ({pct}%)</p>
    </div>
  )
}

function NavIcon({ type }) {
  const icons = {
    home: <path d="M3 12L12 3l9 9M5 10v10a1 1 0 001 1h3v-6h6v6h3a1 1 0 001-1V10"/>,
    chart: <><path d="M18 20V10M12 20V4M6 20v-6"/></>,
    megaphone: <><path d="M3 11l18-5v12L3 13v-2z"/><path d="M11.6 16.8a3 3 0 01-5.8-1.6"/></>,
    gear: <><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 00.33 1.82l.06.06a2 2 0 01-2.83 2.83l-.06-.06a1.65 1.65 0 00-1.82-.33 1.65 1.65 0 00-1 1.51V21a2 2 0 01-4 0v-.09a1.65 1.65 0 00-1.08-1.51 1.65 1.65 0 00-1.82.33l-.06.06a2 2 0 01-2.83-2.83l.06-.06a1.65 1.65 0 00.33-1.82 1.65 1.65 0 00-1.51-1H3a2 2 0 010-4h.09a1.65 1.65 0 001.51-1.08 1.65 1.65 0 00-.33-1.82l-.06-.06a2 2 0 012.83-2.83l.06.06a1.65 1.65 0 001.82.33H9a1.65 1.65 0 001-1.51V3a2 2 0 014 0v.09a1.65 1.65 0 001.08 1.51 1.65 1.65 0 001.82-.33l.06-.06a2 2 0 012.83 2.83l-.06.06a1.65 1.65 0 00-.33 1.82V9c.26.604.852.997 1.51 1H21a2 2 0 010 4h-.09a1.65 1.65 0 00-1.51 1.08z"/></>,
    bot: <><rect x="3" y="11" width="18" height="10" rx="2"/><path d="M12 2v3M8 11V9a4 4 0 018 0v2"/><circle cx="9" cy="16" r="1" fill="currentColor"/><circle cx="15" cy="16" r="1" fill="currentColor"/></>,
    doc: <><path d="M14 2H7a2 2 0 00-2 2v16a2 2 0 002 2h10a2 2 0 002-2V8z"/><path d="M14 2v6h6"/><path d="M9 13h6M9 17h6"/></>,
    tv: <><rect x="2" y="4" width="20" height="14" rx="2"/><path d="M8 21h8M12 18v3"/></>,
    phone: <path d="M22 16.92v3a2 2 0 01-2.18 2 19.8 19.8 0 01-8.63-3.07 19.5 19.5 0 01-6-6 19.8 19.8 0 01-3.07-8.67A2 2 0 014.11 2h3a2 2 0 012 1.72c.13.96.36 1.9.7 2.81a2 2 0 01-.45 2.11L8.09 9.91a16 16 0 006 6l1.27-1.27a2 2 0 012.11-.45c.91.34 1.85.57 2.81.7A2 2 0 0122 16.92z"/>,
    target: <><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1" fill="currentColor"/></>,
    money: <path d="M12 2v20M17 5H9.5a3.5 3.5 0 000 7h5a3.5 3.5 0 010 7H6"/>,
  }
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      {icons[type]}
    </svg>
  )
}

/* ── Utilitários de chat ── */
function parseMessage(raw) {
  const match = raw.match(/^(AI|USER)(?:_[A-Z]+)?_(\d{4}-\d{2}-\d{2}T[\d:.+-]+):\s?(.*)$/s)
  if (!match) return { role: 'unknown', time: '', text: raw }
  return { role: match[1] === 'AI' ? 'ai' : 'user', time: match[2], text: match[3].trim() }
}

function formatTime(iso) {
  try {
    const date = new Date(iso)
    const day = date.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })
    const hour = date.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })
    return `${day} ${hour}`
  } catch {
    return ''
  }
}

function isSameDay(a, b) {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate()
}

function formatDayLabel(iso) {
  const date = new Date(iso)
  if (isNaN(date.getTime())) return ''
  const now = new Date()
  const yesterday = new Date(now)
  yesterday.setDate(now.getDate() - 1)
  if (isSameDay(date, now)) return 'Hoje'
  if (isSameDay(date, yesterday)) return 'Ontem'
  return date.toLocaleDateString('pt-BR', { day: '2-digit', month: 'long', year: 'numeric' })
}

function sortByTime(messages) {
  return [...messages].sort((a, b) => {
    const ta = new Date(a.time).getTime()
    const tb = new Date(b.time).getTime()
    return (isNaN(ta) ? 0 : ta) - (isNaN(tb) ? 0 : tb)
  })
}

function getLastMessageTime(rawMessages) {
  const sorted = sortByTime((rawMessages || []).map(parseMessage))
  const last = sorted[sorted.length - 1]
  const t = last ? new Date(last.time).getTime() : 0
  return isNaN(t) ? 0 : t
}

function sortKeysByRecency(chats) {
  return Object.keys(chats).sort((a, b) => getLastMessageTime(chats[b]) - getLastMessageTime(chats[a]))
}

// Programa pelo texto da própria conversa — só é usado quando o vínculo
// telefone -> negócio -> funil da Laura não resolve. Isso acontece (1) logo que o
// lead chega, até o sync de 15 min ligar o telefone ao negócio, e (2) quando o
// negócio já saiu do pipeline 88 (foi passado pro vendedor) e some do funil.
// Ordem das mensagens da Laura = a primeira que cita um programa vence.
const PROGRAM_TEXT_PATTERNS = [
  { name: 'PDD', regex: /\bPDD\b|Desenvolvimento de Dirigentes/i },
  { name: 'GEF', regex: /\bGEF\b|Gestão Econômica Financeira/i },
  { name: 'C-Level', regex: /C-?\s?Level/i },
]

function inferProgramFromChat(rawMessages) {
  const aiMessages = (rawMessages || []).filter((raw) => raw.startsWith('AI'))
  for (const raw of aiMessages) {
    const found = PROGRAM_TEXT_PATTERNS.find((p) => p.regex.test(raw))
    if (found) return found.name
  }
  return null
}

function withDaySeparators(messages) {
  const out = []
  let lastDay = null
  for (const m of messages) {
    const date = new Date(m.time)
    if (!isNaN(date.getTime())) {
      const dayKey = `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`
      if (dayKey !== lastDay) {
        out.push({ separator: true, label: formatDayLabel(m.time) })
        lastDay = dayKey
      }
    }
    out.push(m)
  }
  return out
}

function formatPhone(key) {
  const num = key.replace('chat-history_', '')
  return num.replace(/^(\d{2})(\d{2})(\d{5})(\d{4})$/, '+$1 ($2) $3-$4') || num
}

function formatShortDate(iso) {
  try {
    const date = new Date(iso)
    if (isNaN(date.getTime())) return '—'
    return date.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })
  } catch {
    return '—'
  }
}

/* ── Performance (tráfego pago do agente Laura) ── */
function formatNumber(value) {
  return new Intl.NumberFormat('pt-BR').format(value || 0)
}

// Leads de teste/pessoais identificados manualmente pelo time de tráfego (não são leads
// reais de campanha) — excluídos da contagem de "Formulários preenchidos" e da taxa de
// conversão. Reconhecidos por telefone (fonte confiável, alguns reaproveitam o mesmo nome
// "TESTE X" em programas diferentes) e, como reforço, por nome contendo "teste".
const EXCLUDED_LEAD_PHONES = new Set([
  '5519983192233', // Matheus Esposito (GEF) — enviou 2x em teste
  '5511975002126', // Ricardo Queiroz (GEF)
  '5519994681431', // "TESTE GEF Numero 1" / "anderson" / "TESTE CLEVEL Numero 1" — mesmo telefone de teste, reaproveitado em GEF e C-Level
  '5519998404988', // "Anderson Tavares TESTE" (GEF)
  '5511998547589', // "Teste 02" (C-Level)
])

function isRealLead(lead) {
  if (lead?.phone && EXCLUDED_LEAD_PHONES.has(String(lead.phone))) return false
  if ((lead?.person_name || '').toLowerCase().includes('teste')) return false
  return true
}

// maiúsculo, sem acento, sem espaço/traço/pontuação — pra comparar "C- LEVEL",
// "C-Level" e "CLEVEL" como a mesma coisa.
function normalizeToken(str) {
  return (str || '')
    .toUpperCase()
    .normalize('NFD').replace(/[̀-ͯ]/g, '')
    .replace(/[^A-Z0-9]/g, '')
}

// A taxa de conversão precisa ser calculada em cima do mesmo número que a UI
// mostra como "Formulários preenchidos" (dado real da Laura), não em cima do
// campo "leads" que vem cru do próprio Meta Ads (métrica auto-reportada pela
// plataforma) — os dois eram exibidos lado a lado como se fossem a mesma coisa.
// PDD/C-Level não têm LP (o lead preenche o formulário nativo do Meta Ads), então
// não existe visualização de página — a base passa a ser o clique no anúncio.
function computeConversionRate(data) {
  const forms = data?.formsSubmitted ?? data?.leads ?? 0
  const base = data?.source === 'meta_form' ? (data?.clicks || 0) : (data?.pageViews || 0)
  if (base <= 0) return null
  return Number(((forms / base) * 100).toFixed(1))
}

function formatLeadDate(iso) {
  if (!iso) return ''
  const date = new Date(iso)
  if (isNaN(date.getTime())) return ''
  const dateLabel = date.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })
  const timeLabel = date.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })
  return `${dateLabel} · ${timeLabel}`
}

// Métricas de conversa da Laura a partir do resumo que o n8n anexa a cada lead
// (lead.conversa, montado do chat_messages: AI_ = Laura, AI_FUP_ = follow-up
// automático, USER_ = lead). Cada lead abordado cai em exatamente um grupo:
//   respondeu  → agendou | parou de responder (FUP depois da última resposta,
//                sem retorno) | perdido depois de responder (recusou, sem perfil…)
//                | em conversa
//   não respondeu → ainda na régua de FUP | régua encerrada (perdido/handover)
// "Resgatado pelo FUP" = a 1ª resposta veio só depois de pelo menos um FUP.
// Retorna null quando o n8n não mandou o resumo (aí o bloco não aparece).
function computeConversas(leads) {
  const withConv = leads.filter((l) => l.conversa)
  if (withConv.length === 0) return null

  const abordados = withConv.filter((l) => l.conversa.abordado)
  const naoAbordados = withConv.filter((l) => !l.conversa.abordado)
  const responderam = abordados.filter((l) => l.conversa.respostas > 0)
  const naoResponderam = abordados.filter((l) => l.conversa.respostas === 0)

  const deCara = responderam.filter((l) => l.conversa.fups_antes_resposta === 0)
  const resgatados = responderam.filter((l) => l.conversa.fups_antes_resposta > 0)
  const porToque = {}
  resgatados.forEach((l) => {
    const n = Math.min(l.conversa.fups_antes_resposta, 6)
    porToque[n] = (porToque[n] || 0) + 1
  })

  const agendaram = responderam.filter((l) => l.agendou === 'sim')
  const restoResp = responderam.filter((l) => l.agendou !== 'sim')
  const pararam = restoResp.filter((l) => l.conversa.fups_depois_resposta > 0)
  const perdidosDepois = restoResp.filter((l) => l.conversa.fups_depois_resposta === 0 && l.perdido === 'sim')
  const emConversa = restoResp.filter((l) => l.conversa.fups_depois_resposta === 0 && l.perdido !== 'sim')

  const encerrada = naoResponderam.filter((l) => l.perdido === 'sim' || l.handover === 'sim')
  const naRegua = naoResponderam.filter((l) => l.perdido !== 'sim' && l.handover !== 'sim')

  // Mediana do tempo entre a 1ª mensagem da Laura e a 1ª resposta do lead.
  const tempos = responderam
    .map((l) => (new Date(l.conversa.primeira_resposta) - new Date(l.conversa.primeira_mensagem)) / 3600000)
    .filter((h) => Number.isFinite(h) && h >= 0)
    .sort((a, b) => a - b)
  const medianaHoras = tempos.length ? tempos[Math.floor(tempos.length / 2)] : null

  const pct = (n, base) => (base > 0 ? Math.round((n / base) * 100) : 0)
  return {
    abordados, naoAbordados, responderam, naoResponderam, deCara, resgatados, porToque,
    agendaram, pararam, perdidosDepois, emConversa, encerrada, naRegua, medianaHoras,
    taxaResposta: pct(responderam.length, abordados.length),
    taxaResgate: pct(resgatados.length, responderam.length),
    taxaAgendamento: pct(agendaram.length, abordados.length),
    taxaAgendResp: pct(agendaram.length, responderam.length),
  }
}

function formatHoras(h) {
  if (h == null) return '—'
  if (h < 1) return `${Math.max(1, Math.round(h * 60))} min`
  if (h < 48) return `${Math.round(h)} h`
  return `${Math.round(h / 24)} dias`
}

// Bloco "Conversas da Laura": cada número abre a lista de quem está nele.
function LauraConversas({ conv, onOpen }) {
  const Item = ({ label, list, hint, strong }) => (
    <button
      type="button"
      className={`laura-conv__item${strong ? ' laura-conv__item--strong' : ''}`}
      onClick={() => onOpen(label, list)}
      title={hint}
    >
      <span className="laura-conv__item-value">{formatNumber(list.length)}</span>
      <span className="laura-conv__item-label">{label}</span>
    </button>
  )
  const toques = Object.entries(conv.porToque).sort((a, b) => Number(a[0]) - Number(b[0]))

  return (
    <section className="laura-conv">
      <header className="laura-conv__head">
        <h4 className="laura-conv__title">Conversas da Laura</h4>
        <span className="laura-conv__rates">
          <strong>{conv.taxaResposta}%</strong> responderam · <strong>{conv.taxaAgendamento}%</strong> agendaram ·
          1ª resposta em <strong>{formatHoras(conv.medianaHoras)}</strong> (mediana)
        </span>
      </header>

      <div className="laura-conv__grid">
        <div className="laura-conv__col">
          <span className="laura-conv__col-title">Contato</span>
          <Item strong label="Abordados" list={conv.abordados} hint="Receberam pelo menos uma mensagem da Laura" />
          <Item label="Sem mensagem enviada" list={conv.naoAbordados} hint="Preencheram o formulário mas não há conversa (ex.: número sem WhatsApp)" />
        </div>

        <div className="laura-conv__col">
          <span className="laura-conv__col-title">Responderam · {conv.taxaResposta}%</span>
          <Item strong label="Responderam" list={conv.responderam} hint="Mandaram pelo menos uma mensagem" />
          <Item label="Na 1ª abordagem" list={conv.deCara} hint="Responderam antes de qualquer follow-up" />
          <Item label={`Resgatados pelo FUP · ${conv.taxaResgate}%`} list={conv.resgatados} hint="Só responderam depois de pelo menos um follow-up" />
          {toques.length > 0 && (
            <span className="laura-conv__toques">
              {toques.map(([n, c]) => `${n === '6' ? '6º+' : `${n}º`} FUP: ${c}`).join(' · ')}
            </span>
          )}
        </div>

        <div className="laura-conv__col">
          <span className="laura-conv__col-title">Depois de responder</span>
          <Item strong label={`Agendaram · ${conv.taxaAgendResp}% de quem respondeu`} list={conv.agendaram} hint="Marcaram reunião com o consultor" />
          <Item label="Responderam e pararam" list={conv.pararam} hint="Responderam, mas não voltaram depois do follow-up seguinte" />
          <Item label="Perdidos após conversar" list={conv.perdidosDepois} hint="Responderam e a conversa terminou em perda (recusa, sem perfil, etc.)" />
          <Item label="Em conversa" list={conv.emConversa} hint="Responderam e a conversa segue sem desfecho" />
        </div>

        <div className="laura-conv__col">
          <span className="laura-conv__col-title">Não responderam</span>
          <Item strong label="Não responderam" list={conv.naoResponderam} hint="Abordados que nunca responderam" />
          <Item label="Ainda na régua de FUP" list={conv.naRegua} hint="A Laura ainda vai tentar de novo" />
          <Item label="Régua encerrada" list={conv.encerrada} hint="Follow-ups esgotados: marcado como perdido ou passado para humano" />
        </div>
      </div>
    </section>
  )
}

function LeadsListModal({ programName, accentColor, leads, onClose, label }) {
  return (
    <div className="laura-perf-leads-overlay" onClick={onClose}>
      <div className="laura-perf-leads" onClick={(e) => e.stopPropagation()}>
        <button className="laura-perf-leads__close" onClick={onClose}>✕</button>
        <header className="laura-perf-leads__header">
          <span className="laura-perf-leads__eyebrow">
            {label ? `${label} · ${leads.length}` : `${leads.length} ${leads.length === 1 ? 'formulário' : 'formulários'}`}
          </span>
          <h2 className="laura-perf-leads__title" style={{ color: accentColor }}>{programName}</h2>
        </header>

        {leads.length === 0 ? (
          <div className="laura-perf-leads__empty">
            <span>📋</span>
            <p>{label ? 'Ninguém nesse grupo por enquanto.' : 'Nenhum formulário preenchido ainda para este programa.'}</p>
          </div>
        ) : (
          <div className="laura-perf-leads__list">
            {leads.map((lead, idx) => (
              <div key={`${lead.phone || idx}-${lead.created_at || idx}`} className="laura-perf-leads__row">
                <div className="laura-perf-leads__row-main">
                  <span className="laura-perf-leads__row-name">{lead.person_name || 'Sem nome'}</span>
                  {/* form do Meta (PDD/C-Level) só traz o nome da campanha, sem o anúncio */}
                  <span className="laura-perf-leads__row-ad" title={lead.campaign_name || ''}>
                    {lead.ad_name || lead.campaign_name || 'Anúncio não identificado'}
                  </span>
                </div>
                <div className="laura-perf-leads__row-meta">
                  {lead.agendou === 'sim' && <span className="laura-perf-leads__badge">Reunião agendada</span>}
                  {lead.conversa && (
                    <span className="laura-perf-leads__row-date" title="Mensagens do lead · follow-ups enviados">
                      {lead.conversa.respostas} {lead.conversa.respostas === 1 ? 'resposta' : 'respostas'} · {lead.conversa.fups} FUP
                    </span>
                  )}
                  <span className="laura-perf-leads__row-date">{formatLeadDate(lead.created_at)}</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

// Ganhos aqui vem da etapa "Ganho" do funil de SDR da Laura, já filtrado pelo
// programa do card (ver LauraPerformancePanel).
function WonListModal({ programName, accentColor, deals, onClose }) {
  return (
    <div className="laura-perf-leads-overlay" onClick={onClose}>
      <div className="laura-perf-leads" onClick={(e) => e.stopPropagation()}>
        <button className="laura-perf-leads__close" onClick={onClose}>✕</button>
        <header className="laura-perf-leads__header">
          <span className="laura-perf-leads__eyebrow">{deals.length} {deals.length === 1 ? 'ganho' : 'ganhos'}</span>
          <h2 className="laura-perf-leads__title" style={{ color: accentColor }}>{programName}</h2>
        </header>

        {deals.length === 0 ? (
          <div className="laura-perf-leads__empty">
            <span>🏆</span>
            <p>Nenhum negócio ganho vindo dessas campanhas ainda.</p>
          </div>
        ) : (
          <div className="laura-perf-leads__list">
            {deals.map((deal, idx) => (
              <div key={deal.deal_id || idx} className="laura-perf-leads__row">
                <div className="laura-perf-leads__row-main">
                  <span className="laura-perf-leads__row-name">{deal.person_name || deal.deal_title || 'Sem nome'}</span>
                  <span className="laura-perf-leads__row-ad" title={deal.campaign_name || ''}>
                    {deal.ad_name || 'Anúncio não identificado'}
                  </span>
                </div>
                <div className="laura-perf-leads__row-meta">
                  {deal.deal_value != null && (
                    <span className="laura-perf-leads__badge">{formatBRL(deal.deal_value)}</span>
                  )}
                  <span className="laura-perf-leads__row-date">{formatLeadDate(deal.won_time)}</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

function LauraPerformancePanel() {
  const { programs, loading, error } = useLauraPerformance()
  // Ganhos aqui vem direto da etapa "Ganho" do funil de SDR da Laura no
  // Pipedrive (pipeline 88), filtrado pelo programa específico — não mais do
  // feed genérico de ganhos por nome de anúncio/campanha (não tinha relação
  // real com o funil da Laura e sempre aparecia zerado).
  const { stages: funilStages } = useLauraFunil()
  const ganhoStage = funilStages.find((s) => s.stage_id === 450)
  const [selectedId, setSelectedId] = useState(null)
  const [showLeadsModal, setShowLeadsModal] = useState(false)
  const [showWonModal, setShowWonModal] = useState(false)
  const [convList, setConvList] = useState(null) // { label, leads } do bloco Conversas da Laura

  const ordered = PROGRAMS
    .map((p) => {
      const raw = programs.find((d) => d.program_id === p.id)
      if (!raw) return { ...p, data: undefined }

      // filtro de segurança: só considera anúncios cujo nome bate com o
      // programa (ex: só anúncio com "C-LEVEL" no nome entra no card C-Level),
      // pra um anúncio de outro funil nunca "vazar" pro card errado.
      const rawCampaigns = raw.campaigns || []
      const campaigns = p.matchToken
        ? rawCampaigns.filter((c) => normalizeToken(`${c.ad_name || ''} ${c.campaign_name || ''}`).includes(p.matchToken))
        : rawCampaigns

      // visualizações e leads do Meta recalculados a partir dos anúncios já
      // filtrados, pra o total do card sempre bater com a lista mostrada embaixo.
      const pageViews = campaigns.reduce((sum, c) => sum + (c.page_views || 0), 0)
      const clicks = campaigns.reduce((sum, c) => sum + (c.clicks || 0), 0)
      const metaLeads = campaigns.reduce((sum, c) => sum + (c.leads || 0), 0)
      const isMetaForm = raw.source === 'meta_form'

      // campaigns vem do backend com 1 item por ANÚNCIO (não por campanha) —
      // deriva a contagem real de campanhas distintas a partir do campaign_id.
      const campaignCount = new Set(campaigns.map((c) => c.campaign_id)).size

      // remove leads de teste/pessoais antes de contar "formulários preenchidos"
      // e de calcular a taxa de conversão em cima deles.
      const formsSubmittedList = (raw.formsSubmittedList || []).filter(isRealLead)

      // formulário real por anúncio (pra bater com o total de cima, em vez do
      // "leads" que o Meta Ads reporta por conta própria pra cada anúncio).
      // Lead sem ad_name (ex: preencheu sem UTM de anúncio) cai no bucket "sem anúncio".
      // No form do Meta (PDD/C-Level) o lead só traz o nome da campanha, então
      // lá a lista e a contagem são por campanha em vez de por anúncio.
      const formsByAdName = new Map()
      let unattributedForms = 0
      for (const lead of formsSubmittedList) {
        const key = isMetaForm ? lead.campaign_name : lead.ad_name
        if (key) {
          formsByAdName.set(key, (formsByAdName.get(key) || 0) + 1)
        } else {
          unattributedForms += 1
        }
      }

      // linhas da lista de baixo: 1 por anúncio (LP) ou 1 por campanha (form Meta)
      let rows = campaigns.map((c) => ({
        key: c.ad_id || `${c.campaign_id}|${c.ad_name}`,
        name: c.ad_name || c.campaign_name,
        title: c.campaign_name,
        page_views: c.page_views || 0,
        clicks: c.clicks || 0,
        forms: formsByAdName.get(c.ad_name) || 0,
      }))
      if (isMetaForm) {
        const byCampaign = new Map()
        for (const c of campaigns) {
          const row = byCampaign.get(c.campaign_name) || {
            key: c.campaign_id || c.campaign_name,
            name: c.campaign_name,
            title: c.campaign_name,
            page_views: 0,
            clicks: 0,
            forms: formsByAdName.get(c.campaign_name) || 0,
          }
          row.clicks += c.clicks || 0
          byCampaign.set(c.campaign_name, row)
        }
        // formulário de campanha que já saiu do snapshot (pausada) continua aparecendo
        for (const [name, count] of formsByAdName) {
          if (!byCampaign.has(name)) byCampaign.set(name, { key: name, name, title: name, page_views: 0, clicks: 0, forms: count })
        }
        rows = [...byCampaign.values()]
      }

      // "ganhos" vem só da etapa "Ganho" do funil de SDR da Laura (pipeline 88
      // no Pipedrive), filtrado pelo nome do programa (ex: só "GEF" no card
      // GEF) — nunca mistura com negócios ganhos de outros funis/campanhas.
      const wonFromFunil = ganhoStage ? ganhoStage.people.filter((person) => person.programa === p.name) : []
      const wonDeals = wonFromFunil.map((d) => ({
        deal_id: d.deal_id,
        person_name: d.person_name,
        deal_value: d.value,
        won_time: d.stage_change_time || d.add_time,
      }))
      const totalWon = wonDeals.length
      const totalWonValue = Number(wonDeals.reduce((sum, d) => sum + (Number(d.deal_value) || 0), 0).toFixed(2))

      const data = {
        ...raw,
        campaigns,
        campaignCount: isMetaForm ? rows.length : campaignCount,
        rows,
        pageViews,
        clicks,
        leads: metaLeads,
        formsSubmittedList,
        formsSubmitted: formsSubmittedList.length,
        formsByAdName,
        unattributedForms,
        wonDeals,
        totalWon,
        totalWonValue,
      }
      data.conversionRate = computeConversionRate(data)
      data.conversas = computeConversas(formsSubmittedList)
      return { ...p, data }
    })
    .filter((p) => p.data)

  const active = ordered.find((p) => p.id === selectedId) || ordered[0]

  if (loading) {
    return (
      <div className="agent-placeholder">
        <span>📈</span>
        <p>Carregando performance...</p>
      </div>
    )
  }

  if (error) {
    return (
      <div className="agent-placeholder">
        <span>⚠️</span>
        <p>{error}</p>
      </div>
    )
  }

  if (ordered.length === 0) {
    return (
      <div className="agent-placeholder">
        <span>📈</span>
        <p>Nenhuma campanha da Laura encontrada ainda.</p>
        <p style={{ fontSize: 12, maxWidth: 340, textAlign: 'center' }}>
          Essa aba mostra só as campanhas do Meta Ads marcadas pela agência com "LP COM FORMULÁRIO" no nome.
        </p>
      </div>
    )
  }

  return (
    <div className="laura-perf">
      <div className="laura-perf__strip">
        {ordered.map((p) => (
          <button
            key={p.id}
            className={`laura-perf__pill ${active?.id === p.id ? 'laura-perf__pill--active' : ''}`}
            style={{ '--pill-accent': p.accentColor }}
            onClick={() => setSelectedId(p.id)}
          >
            <span className="laura-perf__pill-name">{p.name}</span>
            <div className="laura-perf__pill-stats">
              <span>{formatNumber(p.data.formsSubmitted ?? p.data.leads)} <small>forms</small></span>
              <span>{p.data.conversionRate != null ? `${p.data.conversionRate}%` : '—'} <small>conv.</small></span>
            </div>
          </button>
        ))}
      </div>

      {active && (
        <div className="laura-perf__detail" style={{ '--pgm-accent': active.accentColor }}>
          <div className="laura-perf__detail-header">
            <h3 className="laura-perf__detail-title" style={{ color: active.accentColor }}>{active.name}</h3>
            <span className="laura-perf__detail-badge">
              {active.data.campaignCount} campanha{active.data.campaignCount === 1 ? '' : 's'}
              {active.data.source === 'meta_form' ? ' · formulário do Meta Ads' : ' da agência · LP'}
            </span>
          </div>

          <div className="laura-perf__stats">
            {active.data.source === 'meta_form' ? (
              <div className="laura-perf__stat">
                <span className="laura-perf__stat-value">{formatNumber(active.data.clicks)}</span>
                <span className="laura-perf__stat-label">Cliques no anúncio</span>
              </div>
            ) : (
              <div className="laura-perf__stat">
                <span className="laura-perf__stat-value">{formatNumber(active.data.pageViews)}</span>
                <span className="laura-perf__stat-label">Visualizações de página</span>
              </div>
            )}
            <button
              type="button"
              className="laura-perf__stat laura-perf__stat--clickable"
              onClick={() => setShowLeadsModal(true)}
              title="Ver quem preencheu e de qual anúncio veio"
            >
              <span className="laura-perf__stat-value">{formatNumber(active.data.formsSubmitted ?? active.data.leads)}</span>
              <span className="laura-perf__stat-label">Formulários preenchidos ↗</span>
            </button>
            <div className="laura-perf__stat">
              <span className="laura-perf__stat-value">{active.data.conversionRate != null ? `${active.data.conversionRate}%` : '—'}</span>
              <span className="laura-perf__stat-label">Taxa de conversão</span>
            </div>
            <button
              type="button"
              className="laura-perf__stat laura-perf__stat--clickable"
              onClick={() => setShowWonModal(true)}
              title="Ver quais negócios foram ganhos"
            >
              <span className="laura-perf__stat-value">{formatNumber(active.data.totalWon)}</span>
              <span className="laura-perf__stat-label">Ganhos ↗</span>
            </button>
          </div>

          {active.data.conversas && (
            <LauraConversas
              conv={active.data.conversas}
              onOpen={(label, leads) => setConvList({ label, leads })}
            />
          )}

          <ul className="laura-perf__campaigns">
            {active.data.rows.length === 0 && active.data.unattributedForms === 0 && (
              <li className="laura-perf__campaign-row">
                <span className="laura-perf__campaign-name">Nenhuma campanha ativa no Meta Ads ainda</span>
              </li>
            )}
            {active.data.rows.map((r) => (
              // LP: cada item é um ANÚNCIO (o campaign_id se repete entre os anúncios
              // da mesma campanha, por isso a key usa o ad_id). Form Meta: 1 por campanha.
              <li key={r.key} className="laura-perf__campaign-row">
                <span className="laura-perf__campaign-name" title={r.title}>{r.name}</span>
                <span>
                  {active.data.source === 'meta_form'
                    ? `${formatNumber(r.clicks)} cliques`
                    : `${formatNumber(r.page_views)} views`}
                </span>
                {/* formulário real da Laura (mesma fonte do "Formulários preenchidos"
                    acima) — não a métrica que o Meta Ads reporta sozinho. */}
                <span>{formatNumber(r.forms)} formulários</span>
              </li>
            ))}
            {active.data.unattributedForms > 0 && (
              <li className="laura-perf__campaign-row">
                <span className="laura-perf__campaign-name" title="Formulário preenchido sem UTM de anúncio identificável">
                  Sem anúncio identificado
                </span>
                <span>—</span>
                <span>{formatNumber(active.data.unattributedForms)} formulários</span>
              </li>
            )}
          </ul>
        </div>
      )}

      <p className="laura-perf__footnote">
        {active?.data.source === 'meta_form'
          ? `${active.name}: leads do formulário nativo do Meta Ads (sem LP) — conversão = formulários ÷ cliques no anúncio.`
          : 'Considera apenas campanhas do Meta Ads com "LP COM FORMULÁRIO" no nome (gerenciadas pela agência de tráfego).'}
      </p>

      {showLeadsModal && active && (
        <LeadsListModal
          programName={active.name}
          accentColor={active.accentColor}
          leads={active.data.formsSubmittedList || []}
          onClose={() => setShowLeadsModal(false)}
        />
      )}

      {convList && active && (
        <LeadsListModal
          programName={active.name}
          accentColor={active.accentColor}
          label={convList.label}
          leads={convList.leads}
          onClose={() => setConvList(null)}
        />
      )}

      {showWonModal && active && (
        <WonListModal
          programName={active.name}
          accentColor={active.accentColor}
          deals={active.data.wonDeals || []}
          onClose={() => setShowWonModal(false)}
        />
      )}
    </div>
  )
}

/* ── Funil (SDR da Laura no Pipedrive) ── */
// Como a venda fechada foi ligada à Laura (só existe nos cards da etapa "Ganho").
const VIA_LABEL = { 'negócio': 'mesmo negócio', pessoa: 'mesma pessoa', telefone: 'telefone', email: 'e-mail', nome: 'nome' }
function formatGanhoVia(p) {
  if (!Array.isArray(p.via) || p.via.length === 0) return null
  const via = p.via.map((v) => VIA_LABEL[v] || v).join(' + ')
  const valor = p.value ? ` · ${new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 }).format(p.value)}` : ''
  return `Vendido (${via})${valor}`
}

function normalizeSearch(str) {
  return (str || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').trim()
}

function LauraFunilPanel() {
  const { stages, loading, error } = useLauraFunil()
  const [query, setQuery] = useState('')

  // Busca por nome (sem acento/maiúscula): cada negócio que bater vira uma linha
  // com a etapa em que está. Uma pessoa pode ter mais de um negócio.
  const matches = useMemo(() => {
    const q = normalizeSearch(query)
    if (!q) return []
    const found = []
    for (const stage of stages) {
      for (const p of stage.people) {
        if (normalizeSearch(p.person_name || p.title).includes(q)) found.push({ stage, person: p })
      }
    }
    return found
  }, [stages, query])

  if (loading) {
    return (
      <div className="agent-placeholder">
        <span>📊</span>
        <p>Carregando funil...</p>
      </div>
    )
  }

  if (error) {
    return (
      <div className="agent-placeholder">
        <span>⚠️</span>
        <p>{error}</p>
      </div>
    )
  }

  const total = stages.reduce((sum, s) => sum + s.count, 0)

  return (
    <div className="laura-funil">
      <p className="laura-funil__total">{formatNumber(total)} {total === 1 ? 'pessoa' : 'pessoas'} no funil</p>

      <div className="laura-funil__search">
        <span className="laura-funil__search-icon">⌕</span>
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Buscar pessoa pelo nome…"
          aria-label="Buscar pessoa no funil"
        />
      </div>

      {query.trim() && (
        <div className="laura-funil__results">
          {matches.length === 0 ? (
            <div className="laura-funil__empty">Nenhuma pessoa encontrada com "{query.trim()}".</div>
          ) : (
            matches.map(({ stage, person: p }) => (
              <a
                key={p.deal_id}
                className="laura-funil__result"
                href={buildPipedriveDealUrl(p.deal_id)}
                target="_blank"
                rel="noopener noreferrer"
              >
                <span className="laura-funil__result-name">{p.person_name || p.title}</span>
                {p.programa && (
                  <span
                    className="laura-funil__card-program"
                    style={{ '--prog-color': PROGRAMS.find((pg) => pg.name === p.programa)?.accentColor || '#64748B' }}
                  >
                    {p.programa}
                  </span>
                )}
                <span className="laura-funil__result-stage">{stage.name}</span>
                {p.status === 'lost' && stage.name !== 'Perdido' && (
                  <span className="laura-funil__result-lost">negócio perdido</span>
                )}
                <span className="laura-funil__card-date">{formatLeadDate(p.stage_change_time || p.add_time)}</span>
              </a>
            ))
          )}
        </div>
      )}

      <div className="laura-funil__board">
        {stages.map((stage) => (
          <div key={stage.stage_id} className="laura-funil__column">
            <div className="laura-funil__column-header">
              <span className="laura-funil__column-name">{stage.name}</span>
              <span className="laura-funil__column-count">{stage.count}</span>
            </div>
            {stage.people.length === 0 ? (
              <div className="laura-funil__empty">Ninguém aqui agora</div>
            ) : (
              <div className="laura-funil__cards">
                {stage.people.map((p) => (
                  <a
                    key={p.deal_id}
                    className="laura-funil__card"
                    href={buildPipedriveDealUrl(p.deal_id)}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    <span className="laura-funil__card-head">
                      <span className="laura-funil__card-name">{p.person_name || p.title}</span>
                      {p.programa && (
                        <span
                          className="laura-funil__card-program"
                          style={{ '--prog-color': PROGRAMS.find((pg) => pg.name === p.programa)?.accentColor || '#64748B' }}
                        >
                          {p.programa}
                        </span>
                      )}
                    </span>
                    <span className="laura-funil__card-date">{formatLeadDate(p.stage_change_time || p.add_time)}</span>
                    {formatGanhoVia(p) && <span className="laura-funil__card-via">{formatGanhoVia(p)}</span>}
                  </a>
                ))}
              </div>
            )}
          </div>
        ))}
      </div>
      <p className="laura-perf__footnote">
        Pipeline de SDR da Laura no Pipedrive (migrado em 27/08) — clique num nome pra abrir o negócio.
        "Ganho" = venda fechada em qualquer funil do Pipedrive, ligada à Laura pelo negócio, pessoa, telefone ou e-mail
        (mesmo que o vendedor tenha movido ou renomeado o negócio).
      </p>
    </div>
  )
}

/* ── Sub-página da Laura ── */
const CHATS_REFRESH_MS = 60 * 1000

// Situação do negócio no Pipedrive: "Perdido · <motivo da perda do Pipedrive>" ou
// "Ganho". Negócio aberto (ou sem negócio ligado ao telefone) não mostra nada.
function DealStatusBadge({ info }) {
  if (!info) return null
  if (info.status === 'lost') {
    const reason = info.lost_reason || 'sem motivo informado'
    const when = info.lost_time ? ` em ${formatShortDate(info.lost_time)}` : ''
    return (
      <span className="agent-deal-status agent-deal-status--lost" title={`Perdido${when} · ${reason}`}>
        Perdido · {reason}
      </span>
    )
  }
  if (info.status === 'won') {
    return <span className="agent-deal-status agent-deal-status--won">Ganho</span>
  }
  return null
}

function LauraPage() {
  const [subTab, setSubTab] = useState('Funis')
  const [chats, setChats] = useState({})
  const [photos, setPhotos] = useState({})
  const [dealsByPhone, setDealsByPhone] = useState({})
  const [dealInfo, setDealInfo] = useState({}) // deal_id -> situação atual no Pipedrive
  const [programFilter, setProgramFilter] = useState('Todos')
  const [selected, setSelected] = useState(null)
  const [loading, setLoading] = useState(true)
  const [phoneSearch, setPhoneSearch] = useState('')
  const messagesRef = useRef(null)
  // programa de cada conversa: telefone -> negócio (pipedrive_conversa_sync) -> programa no funil da Laura
  const { stages: funilStages } = useLauraFunil()

  useEffect(() => {
    let cancelled = false

    function load() {
      fetch('/api/chats')
        .then(r => r.json())
        .then(data => {
          if (cancelled) return
          const c = data.chats || {}
          setChats(c)
          setPhotos(data.photos || {})
          setDealsByPhone(data.deals || {})
          setDealInfo(data.dealInfo || {})
          // no recarregamento automático mantém a conversa que a pessoa está lendo
          setSelected(prev => prev || sortKeysByRecency(c)[0] || null)
          setLoading(false)
        })
        .catch(() => { if (!cancelled) setLoading(false) })
    }

    load()
    const interval = setInterval(load, CHATS_REFRESH_MS)
    return () => {
      cancelled = true
      clearInterval(interval)
    }
  }, [])

  // ao trocar de conversa (ou chegar mensagem nova nela) mostra a última mensagem
  // rolando SÓ a caixa de mensagens — scrollIntoView rolava a página inteira junto
  const selectedCount = selected ? (chats[selected] || []).length : 0
  useEffect(() => {
    const box = messagesRef.current
    if (box) box.scrollTop = box.scrollHeight
  }, [selected, selectedCount])

  const programByDeal = {}
  for (const stage of funilStages) {
    for (const p of stage.people || []) {
      if (p.programa) programByDeal[p.deal_id] = p.programa
    }
  }
  const programOf = (key) =>
    programByDeal[dealsByPhone[key.replace('chat-history_', '')]] || inferProgramFromChat(chats[key])
  const programColor = (name) => PROGRAMS.find((pg) => pg.name === name)?.accentColor || '#64748B'
  const dealInfoOf = (key) => dealInfo[dealsByPhone[key.replace('chat-history_', '')]]

  const allKeys = sortKeysByRecency(chats)
  const programCounts = {}
  for (const key of allKeys) {
    const prog = programOf(key) || 'Sem programa'
    programCounts[prog] = (programCounts[prog] || 0) + 1
  }
  const filterOptions = [
    ...PROGRAMS.map((pg) => pg.name).filter((name) => programCounts[name]),
    ...Object.keys(programCounts).filter((name) => name !== 'Sem programa' && !PROGRAMS.some((pg) => pg.name === name)),
    ...(programCounts['Sem programa'] ? ['Sem programa'] : []),
  ]
  // busca por telefone: compara só os dígitos, então "11 98765", "(11) 98765-4321" ou "5511..." funcionam
  const searchDigits = phoneSearch.replace(/\D/g, '')
  const keys = allKeys
    .filter((key) => programFilter === 'Todos' || (programOf(key) || 'Sem programa') === programFilter)
    .filter((key) => !searchDigits || key.replace(/\D/g, '').includes(searchDigits))
  const selectedProgram = selected ? programOf(selected) : null
  const sortedMessages = selected ? sortByTime((chats[selected] || []).map(parseMessage)) : []
  const messages = withDaySeparators(sortedMessages)

  return (
    <div className="agent-page">
      {/* Cabeçalho do agente */}
      <div className="agent-page__header">
        <img src="/Laura-agent.png" alt="Laura" className="agent-page__photo" />
        <div className="agent-page__info">
          <h2 className="agent-page__name">Laura Vieira</h2>
          <span className="agent-page__role">Pré-qualificação B2C · <span className="agent-page__live">● Ativo</span></span>
          <nav className="agent-page__subtabs">
            {AGENT_SUBTABS.map(t => (
              <button
                key={t}
                className={`agent-subtab ${subTab === t ? 'agent-subtab--active' : ''}`}
                onClick={() => setSubTab(t)}
              >{t}</button>
            ))}
          </nav>
        </div>
      </div>

      {/* Conversas */}
      {subTab === 'Conversas' && !loading && allKeys.length > 0 && (
        <div className="agent-chat-filters">
          {['Todos', ...filterOptions].map((name) => (
            <button
              key={name}
              className={`agent-chat-filter ${programFilter === name ? 'agent-chat-filter--active' : ''}`}
              style={name !== 'Todos' && name !== 'Sem programa' ? { '--prog-color': programColor(name) } : undefined}
              onClick={() => {
                setProgramFilter(name)
                const firstOfProgram = name === 'Todos'
                  ? allKeys[0]
                  : allKeys.find((key) => (programOf(key) || 'Sem programa') === name)
                if (firstOfProgram) setSelected(firstOfProgram)
              }}
            >
              {name}
              <span className="agent-chat-filter__count">{name === 'Todos' ? allKeys.length : programCounts[name]}</span>
            </button>
          ))}
        </div>
      )}
      {subTab === 'Conversas' && (
        <div className="agent-chats">
          {/* Lista de conversas */}
          <aside className="agent-chats__list">
            <div className="agent-chats__search">
              <input
                type="search"
                inputMode="tel"
                placeholder="Buscar por telefone…"
                value={phoneSearch}
                onChange={(e) => setPhoneSearch(e.target.value)}
              />
            </div>
            {loading && <p className="agent-chats__empty">Carregando...</p>}
            {!loading && keys.length === 0 && (
              <p className="agent-chats__empty">{searchDigits ? 'Nenhum contato com esse telefone.' : 'Nenhuma conversa.'}</p>
            )}
            {keys.map(key => {
              const msgs = sortByTime(chats[key].map(parseMessage))
              const first = msgs[0]
              const last = msgs[msgs.length - 1]
              const programa = programOf(key)
              return (
                <button
                  key={key}
                  className={`agent-chat-item ${selected === key ? 'agent-chat-item--active' : ''}`}
                  onClick={() => setSelected(key)}
                >
                  <div className="agent-chat-item__dates">
                    <span className="agent-chat-item__date-row">
                      <span className="agent-chat-item__date-label">Início</span>
                      <span className="agent-chat-item__date-value">{formatShortDate(first?.time)}</span>
                    </span>
                    <span className="agent-chat-item__date-row">
                      <span className="agent-chat-item__date-label">Última</span>
                      <span className="agent-chat-item__date-value">{formatShortDate(last?.time)}</span>
                    </span>
                  </div>
                  <div className="agent-chat-item__info">
                    <span className="agent-chat-item__head">
                      <span className="agent-chat-item__phone">{formatPhone(key)}</span>
                      {programa && (
                        <span className="laura-funil__card-program" style={{ '--prog-color': programColor(programa) }}>
                          {programa}
                        </span>
                      )}
                    </span>
                    <DealStatusBadge info={dealInfoOf(key)} />
                    <span className="agent-chat-item__preview">{last?.text?.slice(0, 40)}…</span>
                  </div>
                  <span className="agent-chat-item__count">{msgs.length}</span>
                </button>
              )
            })}
          </aside>

          {/* Janela de mensagens */}
          <div className="agent-chats__window">
            {!selected ? (
              <p className="agent-chats__empty">Selecione uma conversa</p>
            ) : (
              <>
                <div className="agent-chats__winheader">
                  {photos[selected.replace('chat-history_', '')] ? (
                    <img
                      className="agent-chat-item__avatar-photo"
                      src={photos[selected.replace('chat-history_', '')]}
                      alt=""
                      onError={(e) => { e.currentTarget.style.display = 'none'; e.currentTarget.nextSibling.style.display = 'grid' }}
                    />
                  ) : null}
                  <div
                    className="agent-chat-item__avatar"
                    style={photos[selected.replace('chat-history_', '')] ? { display: 'none' } : undefined}
                  >
                    {formatPhone(selected).slice(-2)}
                  </div>
                  <div>
                    <span className="agent-chat-item__head">
                      <span className="agent-chat-item__phone">{formatPhone(selected)}</span>
                      {selectedProgram && (
                        <span className="laura-funil__card-program" style={{ '--prog-color': programColor(selectedProgram) }}>
                          {selectedProgram}
                        </span>
                      )}
                      <DealStatusBadge info={dealInfoOf(selected)} />
                    </span>
                    <span className="agent-chat-item__preview">{sortedMessages.length} mensagens</span>
                  </div>
                </div>
                <div className="agent-messages" ref={messagesRef}>
                  {messages.map((m, i) =>
                    m.separator ? (
                      <div key={i} className="agent-day-separator"><span>{m.label}</span></div>
                    ) : (
                      <div key={i} className={`agent-bubble agent-bubble--${m.role}`}>
                        <p className="agent-bubble__text">{m.text}</p>
                        <span className="agent-bubble__time">{formatTime(m.time)}</span>
                      </div>
                    )
                  )}
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {subTab === 'Funis' && <LauraFunilPanel />}

      {subTab === 'Performance' && <LauraPerformancePanel />}
    </div>
  )
}

/* ── PktHub principal ── */
export function PktHub() {
  const navigate = useNavigate()
  const [activeTab, setActiveTab] = useState('Home')
  const [activeAgent, setActiveAgent] = useState(null)
  const { data: dashboardData, loading: loadingDashboard } = useDashboardData()
  const { data: b2bData, loading: loadingB2B } = useB2BDashboardData(new Date().getFullYear())
  const { data: eventos } = useEventosData()

  const chartData = (dashboardData?.programs || []).map((p) => ({
    shortName: p.shortName,
    name: p.name,
    meta: p.revenueGoal,
    atual: p.totalWonValue,
    accentColor: p.accentColor,
  }))
  const b2bChartData = (b2bData?.programs || []).map((p) => ({
    shortName: p.shortName,
    name: p.name,
    meta: p.periodRevenueGoal,
    atual: p.totalWonValue,
    accentColor: p.accentColor,
  }))
  const nextEvento = getNextEvento(eventos)

  function handleTabChange(tab) {
    setActiveTab(tab)
    setActiveAgent(null)
  }

  return (
    <div className="hub-layout">
      {/* ── Sidebar ── */}
      <aside className="hub-sidebar">
        <div className="hub-sidebar__top">
          <div className="hub-sidebar__brand">
            <img src="/pekate-logo.png" alt="Pekatê" className="hub-sidebar__logo" />
            <div>
              <span className="hub-sidebar__brand-name">HUB</span>
              <span className="hub-sidebar__brand-sub">Pekatê Brasil</span>
            </div>
          </div>

          <nav className="hub-sidebar__nav">
            {SIDEBAR_ITEMS.map((item) => (
              <button
                key={item.id}
                className={`hub-nav-item ${activeTab === item.label ? 'hub-nav-item--active' : ''}`}
                onClick={() => {
                  if (item.url) window.open(item.url, '_blank', 'noopener,noreferrer')
                  else if (item.href) navigate(item.href)
                  else handleTabChange(item.label)
                }}
              >
                <NavIcon type={item.icon} />
                <span>{item.label}</span>
              </button>
            ))}
          </nav>
        </div>

        <div className="hub-sidebar__bottom">
          <ThemeToggle />
          <div className="hub-sidebar__user">
            <div className="hub-sidebar__avatar">PB</div>
            <div>
              <span className="hub-sidebar__user-name">Pekatê Brasil</span>
              <span className="hub-sidebar__user-role">Administrador</span>
            </div>
            <button
              className="hub-sidebar__logout"
              title="Sair"
              onClick={() => supabase.auth.signOut()}
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
                <path d="M16 17l5-5-5-5" />
                <path d="M21 12H9" />
              </svg>
            </button>
          </div>
        </div>
      </aside>

      {/* ── Coluna direita ── */}
      <div className="hub-right">
        <div className="hub-strip hub-strip--quote">
          <p className="hub-strip__quote">
            "Desde 2003 melhorando a vida das pessoas e empresas brasileiras"
          </p>
        </div>

        <main className="hub-main">
          {/* Banner — oculto quando agente aberto */}
          {!activeAgent && (
            <div className="hub-banner">
              <div className="hub-banner__content">
                <span className="hub-banner__badge">Central</span>
                <h2 className="hub-banner__title">Pekatê Brasil · PKT-HUB</h2>
                <p className="hub-banner__text">Acompanhe em tempo real os indicadores comerciais, de marketing e operacionais de toda a operação.</p>
              </div>
              <div className="hub-banner__art">
                <img src="/pekate-logo.png" alt="Pekatê" className="hub-banner__seta" />
              </div>
            </div>
          )}

          {/* ── Agente aberto ── */}
          {activeAgent === 'laura' && <LauraPage />}

          {/* ── Conteúdo normal das abas ── */}
          {!activeAgent && activeTab === 'Home' && (
            <>
              <section className="hub-main__section">
                <h2 className="hub-main__section-title">Próximo Evento</h2>
                {nextEvento ? (
                  <a
                    className="hub-next-event"
                    href={nextEvento.url || undefined}
                    target={nextEvento.url ? '_blank' : undefined}
                    rel={nextEvento.url ? 'noopener noreferrer' : undefined}
                  >
                    {nextEvento.image && (
                      <img className="hub-next-event__photo" src={nextEvento.image} alt={nextEvento.name} />
                    )}
                    <div className="hub-next-event__body">
                      <span className="hub-next-event__eyebrow">Evento mais próximo</span>
                      <h3 className="hub-next-event__name">{nextEvento.name}</h3>
                      <span className="hub-next-event__date">{formatEventoDate(nextEvento.start_date)}</span>
                    </div>
                  </a>
                ) : (
                  <p className="hub-main__empty">Nenhum evento cadastrado.</p>
                )}
              </section>

              <section className="hub-main__section">
                <h2 className="hub-main__section-title">Meta x Atual — Receita por Programa B2C</h2>
                <div className="hub-chart-card">
                  {loadingDashboard && <p className="hub-main__empty">Carregando dados do Pipedrive...</p>}
                  {!loadingDashboard && chartData.length > 0 && (
                    <ResponsiveContainer width="100%" height={280}>
                      <BarChart data={chartData} margin={{ top: 24, right: 16, left: 8, bottom: 8 }}>
                        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="rgba(var(--t-ink2), .08)" />
                        <XAxis dataKey="shortName" tick={{ fontSize: 12, fill: 'var(--t-text-2)' }} axisLine={{ stroke: 'rgba(var(--t-ink2), .15)' }} tickLine={false} />
                        <YAxis tick={{ fontSize: 11, fill: 'var(--t-text-3)' }} axisLine={false} tickLine={false} width={48} tickFormatter={(v) => formatCompactBRL(v)} />
                        <Tooltip content={<ProgramChartTooltip />} cursor={{ fill: 'rgba(var(--t-ink2), .04)' }} />
                        <Legend wrapperStyle={{ fontSize: 12 }} formatter={(value) => (value === 'meta' ? 'Meta' : 'Atual')} />
                        <Bar dataKey="meta" name="meta" fill="var(--t-bar-muted)" radius={[4, 4, 0, 0]} isAnimationActive={false}>
                          <LabelList dataKey="meta" position="top" formatter={formatCompactBRL} style={{ fontSize: 11, fill: 'var(--t-text-3)' }} />
                        </Bar>
                        <Bar dataKey="atual" name="atual" radius={[4, 4, 0, 0]} isAnimationActive={false}>
                          {chartData.map((d) => (
                            <Cell key={d.shortName} fill={d.accentColor} />
                          ))}
                          <LabelList dataKey="atual" position="top" formatter={formatCompactBRL} style={{ fontSize: 12, fontWeight: 700, fill: 'var(--t-text)' }} />
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  )}
                  {!loadingDashboard && chartData.length === 0 && (
                    <p className="hub-main__empty">Não foi possível carregar os dados do Pipedrive.</p>
                  )}
                </div>
              </section>

              <section className="hub-main__section">
                <h2 className="hub-main__section-title">Meta x Atual — Receita por Programa B2B</h2>
                <div className="hub-chart-card">
                  {loadingB2B && <p className="hub-main__empty">Carregando dados do Pipedrive...</p>}
                  {!loadingB2B && b2bChartData.length > 0 && (
                    <ResponsiveContainer width="100%" height={280}>
                      <BarChart data={b2bChartData} margin={{ top: 24, right: 16, left: 8, bottom: 8 }}>
                        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="rgba(var(--t-ink2), .08)" />
                        <XAxis dataKey="shortName" tick={{ fontSize: 12, fill: 'var(--t-text-2)' }} axisLine={{ stroke: 'rgba(var(--t-ink2), .15)' }} tickLine={false} />
                        <YAxis tick={{ fontSize: 11, fill: 'var(--t-text-3)' }} axisLine={false} tickLine={false} width={48} tickFormatter={(v) => formatCompactBRL(v)} />
                        <Tooltip content={<ProgramChartTooltip />} cursor={{ fill: 'rgba(var(--t-ink2), .04)' }} />
                        <Legend wrapperStyle={{ fontSize: 12 }} formatter={(value) => (value === 'meta' ? 'Meta' : 'Atual')} />
                        <Bar dataKey="meta" name="meta" fill="var(--t-bar-muted)" radius={[4, 4, 0, 0]} isAnimationActive={false}>
                          <LabelList dataKey="meta" position="top" formatter={formatCompactBRL} style={{ fontSize: 11, fill: 'var(--t-text-3)' }} />
                        </Bar>
                        <Bar dataKey="atual" name="atual" radius={[4, 4, 0, 0]} isAnimationActive={false}>
                          {b2bChartData.map((d) => (
                            <Cell key={d.shortName} fill={d.accentColor} />
                          ))}
                          <LabelList dataKey="atual" position="top" formatter={formatCompactBRL} style={{ fontSize: 12, fontWeight: 700, fill: 'var(--t-text)' }} />
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  )}
                  {!loadingB2B && b2bChartData.length === 0 && (
                    <p className="hub-main__empty">Não foi possível carregar os dados do Pipedrive B2B.</p>
                  )}
                </div>
              </section>
            </>
          )}

          {!activeAgent && activeTab === 'Comercial' && (
            <>
              <section className="hub-main__section">
                <h2 className="hub-main__section-title">B2C</h2>
                <div className="hub-main__grid">
                  <button className="hub-card" onClick={() => navigate('/pekate-dash')}>
                    <span className="hub-card__tag">B2C</span>
                    <div className="hub-card__icon hub-card__icon--b2c">📊</div>
                    <h3 className="hub-card__title">Comando B2C</h3>
                    <p className="hub-card__desc">Funil, metas, vendedores e alertas dos programas B2C em tempo real.</p>
                    <span className="hub-card__status hub-card__status--live">Ao vivo</span>
                  </button>
                  <button className="hub-card" onClick={() => navigate('/seller-analysis')}>
                    <span className="hub-card__tag">B2C</span>
                    <div className="hub-card__icon hub-card__icon--b2c">👤</div>
                    <h3 className="hub-card__title">Análise dos Vendedores</h3>
                    <p className="hub-card__desc">Performance individual, atividades e metas dos vendedores B2C.</p>
                    <span className="hub-card__status hub-card__status--live">Ao vivo</span>
                  </button>
                </div>
              </section>
              <section className="hub-main__section">
                <h2 className="hub-main__section-title">B2B</h2>
                <div className="hub-main__grid">
                  <button className="hub-card" onClick={() => navigate('/comando-b2b')}>
                    <span className="hub-card__tag hub-card__tag--b2b">B2B</span>
                    <div className="hub-card__icon">🏢</div>
                    <h3 className="hub-card__title">Comando B2B</h3>
                    <p className="hub-card__desc">Contas corporativas e pipeline enterprise.</p>
                    <span className="hub-card__status hub-card__status--live">Ao vivo</span>
                  </button>
                  <button className="hub-card" onClick={() => navigate('/seller-analysis?segment=b2b')}>
                    <span className="hub-card__tag hub-card__tag--b2b">B2B</span>
                    <div className="hub-card__icon">👤</div>
                    <h3 className="hub-card__title">Análise dos Vendedores</h3>
                    <p className="hub-card__desc">Performance individual, atividades e metas dos vendedores B2B.</p>
                    <span className="hub-card__status hub-card__status--live">Ao vivo</span>
                  </button>
                </div>
              </section>
            </>
          )}

          {!activeAgent && activeTab === 'Metas' && (
            <section className="hub-main__section">
              <h2 className="hub-main__section-title">Metas Semanais</h2>
              <div className="hub-main__grid">
                <button className="hub-card" onClick={() => navigate('/metas-semanais')}>
                  <span className="hub-card__tag hub-card__tag--geral">Geral</span>
                  <div className="hub-card__icon hub-card__icon--geral">🎯</div>
                  <h3 className="hub-card__title">B2C + B2B</h3>
                  <p className="hub-card__desc">Meta semanal de cada vendedor, por programa, vs. realizado, e cadência média até fechar 1 negócio.</p>
                  <span className="hub-card__status hub-card__status--live">Ao vivo</span>
                </button>
                <button className="hub-card" onClick={() => navigate('/metas-semanais?segment=b2c')}>
                  <span className="hub-card__tag">B2C</span>
                  <div className="hub-card__icon hub-card__icon--b2c">🎯</div>
                  <h3 className="hub-card__title">Metas B2C</h3>
                  <p className="hub-card__desc">Painel de metas semanais dos vendedores B2C, por programa.</p>
                  <span className="hub-card__status hub-card__status--live">Ao vivo</span>
                </button>
                <button className="hub-card" onClick={() => navigate('/metas-semanais?segment=b2b')}>
                  <span className="hub-card__tag hub-card__tag--b2b">B2B</span>
                  <div className="hub-card__icon">🎯</div>
                  <h3 className="hub-card__title">Metas B2B</h3>
                  <p className="hub-card__desc">Painel de metas semanais dos vendedores B2B, por programa.</p>
                  <span className="hub-card__status hub-card__status--live">Ao vivo</span>
                </button>
              </div>
            </section>
          )}

          {!activeAgent && activeTab === 'Marketing' && (
            <section className="hub-main__section">
              <h2 className="hub-main__section-title">Marketing</h2>
              <div className="hub-main__grid">
                <button className="hub-card" onClick={() => navigate('/meta-ads')}>
                  <div className="hub-card__icon">📣</div>
                  <h3 className="hub-card__title">Comando Marketing</h3>
                  <p className="hub-card__desc">Análise META ADS + leads orgânicos.</p>
                  <span className="hub-card__status hub-card__status--live">Ao vivo</span>
                </button>
                <button className="hub-card" onClick={() => navigate('/eventos')}>
                  <div className="hub-card__icon">🎟️</div>
                  <h3 className="hub-card__title">Comando Eventos</h3>
                  <p className="hub-card__desc">Trajetória dos participantes dos eventos: quem virou lead e quem fechou negócio.</p>
                  <span className="hub-card__status hub-card__status--live">Ao vivo</span>
                </button>              </div>
            </section>
          )}

          {!activeAgent && activeTab === 'Agentes' && (
            <section className="hub-main__section">
              <h2 className="hub-main__section-title">Agentes Comerciais</h2>
              <div className="hub-main__grid">
                <button className="hub-agent-card" onClick={() => setActiveAgent('laura')}>
                  <span className="hub-agent-card__tag">Comercial</span>
                  <img src="/Laura-agent.png" alt="Laura Vieira" className="hub-agent-card__photo" />
                  <h3 className="hub-agent-card__name">Laura Vieira</h3>
                  <p className="hub-agent-card__role">Pré-qualificação B2C</p>
                  <span className="hub-agent-card__status">Ativo</span>
                </button>
              </div>
            </section>
          )}

          {!activeAgent && activeTab === 'Linhas' && <LinhasPanel />}

          {!activeAgent && activeTab === 'Documentação' && (
            <section className="hub-main__section">
              <h2 className="hub-main__section-title">Documentação</h2>
              <div className="hub-main__grid">
                <button className="hub-card" onClick={() => navigate('/documentacao')}>
                  <div className="hub-card__icon">📄</div>
                  <h3 className="hub-card__title">Wiki de Automações</h3>
                  <p className="hub-card__desc">Fluxos do n8n com documentação — atualiza sozinho conforme novos fluxos são criados.</p>
                  <span className="hub-card__status hub-card__status--live">Ao vivo</span>
                </button>
                <GeneralDocsGrid />
              </div>
            </section>
          )}

          {!activeAgent && activeTab === 'Operação' && (
            <section className="hub-main__section">
              <h2 className="hub-main__section-title">Operacional</h2>
              <div className="hub-main__grid">
                <button className="hub-card" onClick={() => navigate('/cronograma')}>
                  <div className="hub-card__icon">📅</div>
                  <h3 className="hub-card__title">Cronograma 2027</h3>
                  <p className="hub-card__desc">Encontros confirmados de todos os programas e os conflitos de agenda, direto do Monday.</p>
                  <span className="hub-card__status hub-card__status--live">Ao vivo</span>
                </button>
                <button className="hub-card" onClick={() => navigate('/rentabilidade')}>
                  <div className="hub-card__icon">💰</div>
                  <h3 className="hub-card__title">Rentabilidade PAEX</h3>
                  <p className="hub-card__desc">Receita, custo de professores e logística e margem final de cada cliente da carteira ativa.</p>
                  <span className="hub-card__status hub-card__status--live">Ao vivo</span>
                </button>
              </div>
            </section>
          )}
        </main>
      </div>
    </div>
  )
}
