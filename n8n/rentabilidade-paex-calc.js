// Rentabilidade PAEX — cálculo por cliente (porta fiel do calc.py do artefato
// "Rentabilidade PAEX 2026 — Carteira ativa", extração de 02/12/2026).
//
// Roda dentro do n8n (workflow "Operações — Rentabilidade PAEX (coleta)") e também
// nos testes do hub (node --test). O código da função é copiado para o nó Code do n8n:
// ao mudar aqui, atualize lá também.
//
// Entradas (itens crus da API do Monday):
//   empresas: itens do quadro 01-EMPRESAS (2561734929) com column_values
//             status_14, dup__of_situa__o, numeric_mm8329xq, data, date__1
//   logistica: itens dos quadros LOGISTICA (ids vindos do Portfólio, coluna linhas_logistica)
//   status:   { [id do item de atividade]: texto do "Status encontro" }
//   ano:      ano calculado
//
// Saída: { clientes, sessoes, alertas } — mesmo formato dos arquivos do artefato.

function calcularRentabilidadePaex({ empresas: empresasRaw, logistica, status, ano }) {
  const ANO = ano
  const ROYALTIES = 0.30
  const CANCEL_EXCLUI = new Set(['CANCELADO', 'CANCELADO COM LOGISTICA'])
  const FORA_PRAZO = new Set(['CANCELADO FORA DO PRAZO', 'CANCELAR FORA DO PRAZO / LOGISTICA'])

  const unescape = (s) => String(s == null ? '' : s)
    .replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&#x27;/g, "'")

  // Mesmo comportamento do num() do Python: "1.234,5" e "1,234.5" e "12,5".
  function num(s) {
    if (s === null || s === undefined) return 0
    s = String(s).trim()
    if (!s) return 0
    const t = (s.includes(',') && s.includes('.')) ? s.replace(/,/g, '') : s.replace(/,/g, '.')
    const v = Number(t)
    return Number.isFinite(v) ? v : 0
  }
  const nums = (s) => (s ? String(s).split(',').filter((x) => x.trim()).map(num) : [])

  // Python str.title(): cada trecho de letras com a 1ª maiúscula e o resto minúsculo.
  const title = (s) => String(s).toLowerCase().replace(/(^|[^\p{L}])(\p{L})/gu, (m, a, b) => a + b.toUpperCase())
  const capitalize = (w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase()

  const cvMap = (it) => {
    const m = {}
    for (const c of it.column_values || []) m[c.id] = c
    return m
  }

  // ---------- empresas ----------
  const empresas = {}
  for (const it of empresasRaw) {
    const c = cvMap(it)
    const txt = (k) => (c[k] && c[k].text) || ''
    if (txt('status_14') === 'ATIVA PAEX' && txt('dup__of_situa__o') === 'PAEX') {
      empresas[unescape(it.name).trim()] = {
        mensalidade: num(txt('numeric_mm8329xq')),
        entrada: txt('data') || null,
        renovacao: txt('date__1') || null,
      }
    }
  }
  const mesesContrato = (entrada) => {
    if (!entrada) return 12
    const [y, m] = entrada.split('-').map(Number)
    if (y > ANO) return 0
    if (y < ANO) return 12
    return 12 - m + 1
  }
  for (const e of Object.values(empresas)) {
    e.meses = mesesContrato(e.entrada)
    e.receita = e.mensalidade * e.meses
  }

  const MINUSC = new Set(['de', 'do', 'da', 'dos', 'das', 'e', 'em', 'no', 'na'])
  const tc = (t) => t.split(/\s+/).filter(Boolean)
    .map((w, i) => (i && MINUSC.has(w.toLowerCase()) ? w.toLowerCase() : capitalize(w))).join(' ')

  function curto(n) {
    n = n.replace(/\b(LTDA\.?|S\.A\.?|EIRELI|SOCIEDADE DE ADVOGADOS|ADVOGADOS ASSOCIADOS|INDUSTRIA E COMERCIO DE COSMETICOS E SANEANTES|CONSULTORIA EMPRESARIAL|COMÉRCIO DE FRUTAS|CONSTRUCAO INDUSTRIALIZADA|ENGENHARIA DE INFRAESTRUTURA|INDUSTRIA METALURGICA|INDÚSTRIA METALÚRGICA|INDUSTRIA SILVEIRA DE MOVEIS DE ACO|SERVICE CENTER|CONSULTORIA AUTOMOTIVA|DISTRIBUIDORA E|COMERCIO E LOGISTICA DE ALIMENTOS|CONSTRUTORA E INCORPORADORA|TRANSPORTES|INDUSTRIA E COMERCIO|INDUSTRIAL|FIOS ESMALTADOS|LOGÍSTICA|ALIMENTOS|PREMOLDADOS|EVERALDO JUNIOR ELLER)(?![\p{L}\p{N}_])/gu, '')
    n = n.replace(/[()|.\-]/g, ' ')
    n = n.replace(/\s+/g, ' ').trim()
    const ov = { 'Julio&julio': 'Julio&Julio', 'Lg&p': 'LG&P', Mga: 'MGA', 'Ppe Asta': 'PPE (Asta)', 'Pro Metal': 'Pro-Metal', Nhs: 'NHS', 'A Raymond': 'A.Raymond' }
    n = tc(n).slice(0, 26)
    return ov[n] || n
  }

  function tipoDe(nome) {
    let base = nome.split(' · ')[0]
    base = base.replace(/\s*\(copy\)/gi, '').trim()
    const u = base.toUpperCase()
    let tema = null
    let t
    if (u.startsWith('MONITORIA ESTENDIDA')) t = 'Monitoria Estendida'
    else if (u.startsWith('MONITORIA')) {
      t = 'Monitoria'
      const partes = base.split(' - ').map((p) => p.trim())
      tema = partes.length > 1 ? partes[1] : 'Não especificado'
      const tu = tema.toUpperCase()
      if (tu.startsWith('FINAN')) tema = 'Finanças e Contabilidade'
      else if (tu.startsWith('MARKETING')) tema = 'Marketing e Vendas'
      else if (tu.startsWith('GESTÃO COMERCIAL') || tu.startsWith('GESTAO COMERCIAL')) tema = 'Gestão Comercial'
      else if (tu.startsWith('S&OP') || tu.startsWith('CADEIA')) tema = 'Cadeia de Suprimentos'
      else if (tu.startsWith('NÃO ESPEC')) tema = 'Não especificado'
      else tema = tc(tema.split(',')[0].trim())
    } else if (u === 'AGM') t = 'AGM'
    else if (u === 'PE') t = 'PE'
    else if (u === 'RPE') t = 'RPE'
    else if (u.startsWith('DIAGN')) t = 'Diagnóstico'
    else if (u.startsWith('KICK')) t = 'Kick Off'
    else if (u.startsWith('CUSTOMIZADO')) t = 'Customizado'
    else if (u.startsWith('WORKSHOP')) t = 'Workshop'
    else if (u.startsWith('CONSULTORIA DE PROCESSOS')) t = 'Consultoria de Processos'
    else t = 'Mentoria, Palestra e Outros'
    return { base, tipo: t, tema }
  }

  // ---------- LOGISTICA ----------
  const partes = []
  const horaTecErro = []
  let logComponentes = 0

  for (const it of logistica) {
    const nome = unescape(it.name)
    const cv = cvMap(it)
    if (!Object.keys(cv).length) continue
    if (nome.toUpperCase().includes('TESTE')) continue
    const dv = (k) => {
      const c = cv[k]
      if (!c) return ''
      const v = (c.display_value !== null && c.display_value !== undefined) ? c.display_value : c.text
      return v || ''
    }
    const txt = (k) => (cv[k] && cv[k].text) || ''
    const emp = unescape(dv('empresa')).trim()
    if (!(emp in empresas)) continue
    const datas = [...dv('m_cronograma').matchAll(/(\d{4}-\d{2}-\d{2}) - \d{4}-\d{2}-\d{2}/g)].map((m) => m[1])
    if (!datas.length) continue
    const N = datas.length
    const links = (cv.atividade && cv.atividade.linked_item_ids) || []
    const modos = dv('m_presencial') ? dv('m_presencial').split(',').map((m) => m.trim()) : []
    let profCost = num(dv('custo_hora_aula')) + num(dv('custo_hora_tec'))
    let htVals = nums(dv('m_hora_tecnica'))
    if (htVals.some((v) => v > 40)) {
      horaTecErro.push({ emp, nome, vals: htVals, custo: num(dv('custo_hora_tec')) })
      profCost = num(dv('custo_hora_aula'))
      htVals = []
    }
    const custoHt = htVals.length ? num(dv('custo_hora_tec')) : 0
    const htTotal = htVals.reduce((s, v) => s + v, 0)
    let logi = num(txt('custo_logistica'))
    const comp = num(txt('valor_aereo')) + num(txt('valor_hospedagem')) + num(txt('valor_transporte'))
    if (logi === 0 && comp > 0) { logi = comp; logComponentes += 1 }
    const horas = num(dv('horas_totais'))
    const { base, tipo, tema } = tipoDe(nome)
    const prof = dv('professor') || '(sem professor)'
    datas.forEach((d, i) => {
      let st = links.length === N ? (status[links[i]] || '') : (links.length === 1 ? (status[links[0]] || '') : '')
      if (links.length && links.length !== 1 && links.length !== N) {
        const sts = links.map((l) => status[l] || '')
        st = i < sts.length ? sts[i] : ''
      }
      const modo = modos.length === N ? modos[i] : (modos.length ? modos[0] : '')
      const canc = CANCEL_EXCLUI.has(st)
      partes.push({
        cliente: emp, item: nome, atividade: base, tipo, tema, data: d,
        ano: Number(d.slice(0, 4)), mes: Number(d.slice(5, 7)), modalidade: title(modo || 'N/D'),
        professor: prof, status: st || '(vazio)', cancelada: canc, foraPrazo: FORA_PRAZO.has(st),
        horas: canc ? 0 : horas / N,
        horasTec: canc ? 0 : (htVals.length === N ? htVals[i] : htTotal / N),
        custoHt: canc ? 0 : custoHt / N,
        prof: canc ? 0 : profCost / N,
        profExcluido: canc ? profCost / N : 0,
        log: logi / N,
      })
    })
  }

  const P = partes.filter((p) => p.ano === ANO)
  for (const p of P) p.direto = p.prof + p.log

  // ---------- agregações por cliente ----------
  const cli = {}
  for (const [n, e] of Object.entries(empresas)) {
    cli[n] = {
      cliente: n, mensalidade: e.mensalidade, meses: e.meses, receita: e.receita,
      royalties: ROYALTIES * e.receita, horasTec: 0, custoHt: 0, prof: 0, log: 0, sessoes: 0, horas: 0,
      presenciais: 0, online: 0, canceladas: 0, profExcl: 0, logCanc: 0, foraPrazo: 0,
      entrada: e.entrada, renovacao: e.renovacao,
    }
  }
  for (const p of P) {
    const c = cli[p.cliente]
    c.prof += p.prof; c.log += p.log; c.horas += p.horas; c.horasTec += p.horasTec; c.custoHt += p.custoHt
    if (p.cancelada) { c.canceladas += 1; c.profExcl += p.profExcluido; c.logCanc += p.log }
    else {
      c.sessoes += 1
      if (p.modalidade === 'Presencial') c.presenciais += 1
      else if (p.modalidade === 'Online') c.online += 1
    }
    if (p.foraPrazo) c.foraPrazo += 1
  }
  for (const c of Object.values(cli)) {
    c.direto = c.prof + c.log
    c.margemDireta = c.receita - c.direto
    c.margemFinal = c.receita - c.royalties - c.direto
    const r = c.receita || null
    c.pctProf = r ? c.prof / r : null
    c.pctLog = r ? c.log / r : null
    c.pctMargemFinal = r ? c.margemFinal / r : null
    c.pctMargemDireta = r ? c.margemDireta / r : null
  }
  const semAtivPeriodo = Object.keys(cli).filter((n) => cli[n].sessoes === 0 && cli[n].canceladas === 0)
  const logisticaSuspeita = Object.values(cli)
    .filter((c) => c.presenciais >= 10 && c.log < 100 * c.presenciais)
    .map((c) => ({ cliente: c.cliente, presenciais: c.presenciais, log: Math.round(c.log * 100) / 100 }))
  for (const n of semAtivPeriodo) cli[n].fora = true
  const carteira = Object.values(cli).filter((c) => !c.fora)

  // ---------- exportação ----------
  const r2 = (x) => Math.round(x * 100) / 100
  const r4 = (x) => (x === null ? null : Math.round(x * 10000) / 10000)
  const pad = (m) => String(m).padStart(2, '0')
  const fmtMil = (v) => Math.round(v).toLocaleString('pt-BR')

  const sessoes = P.filter((p) => !cli[p.cliente].fora).map((p) => ({
    cliente: curto(p.cliente), mes: `${p.ano}-${pad(p.mes)}`, tipo: p.tipo, tema: p.tema || '',
    modalidade: p.modalidade, professor: p.professor, status: p.status,
    cancelada: p.cancelada ? 1 : 0, sessao: p.cancelada ? 0 : 1, fora_prazo: p.foraPrazo ? 1 : 0,
    horas: r2(p.horas), horas_tec: r2(p.horasTec), custo_hora_tec: r2(p.custoHt), custo_prof: r2(p.prof),
    custo_log: r2(p.log), custo_direto: r2(p.direto), prof_excluido: r2(p.profExcluido),
    atividade: p.atividade, data: p.data,
  }))

  const clientes = carteira.slice().sort((a, b) => b.direto - a.direto).map((c) => {
    const al = logisticaSuspeita.some((x) => x.cliente === c.cliente) ? ['logística possivelmente não lançada'] : []
    return {
      cliente: curto(c.cliente), razao_social: c.cliente, entrada: c.entrada || '', renovacao: c.renovacao || '',
      mensalidade: r2(c.mensalidade), meses: c.meses, receita: r2(c.receita), royalties: r2(c.royalties),
      professores: r2(c.prof), logistica: r2(c.log), custo_direto: r2(c.direto),
      margem_direta: r2(c.margemDireta), margem_final: r2(c.margemFinal),
      pct_professores: r4(c.pctProf), pct_logistica: r4(c.pctLog), pct_royalties: ROYALTIES,
      pct_margem_final: r4(c.pctMargemFinal), pct_margem_direta: r4(c.pctMargemDireta),
      sessoes: c.sessoes, horas: r2(c.horas), horas_tecnicas: r2(c.horasTec),
      horas_tec_mes: c.meses ? r2(c.horasTec / c.meses) : 0, custo_hora_tec: r2(c.custoHt),
      horas_tec_por_sessao: c.sessoes ? r2(c.horasTec / c.sessoes) : 0,
      presenciais: c.presenciais, online: c.online, canceladas: c.canceladas,
      prof_excluido_canc: r2(c.profExcl), log_mantida_canc: r2(c.logCanc), fora_prazo: c.foraPrazo,
      alerta: al.join('; '),
    }
  })

  const alertas = []
  for (const x of horaTecErro.filter((h) => h.nome.includes(String(ANO)))) {
    alertas.push({ tipo: 'Hora técnica > 40h (valor/hora digitado no campo de horas)', cliente: curto(x.emp),
      detalhe: `${x.nome}: ${Math.round(x.vals[0])} h técnicas → R$ ${fmtMil(x.custo)} zerados`, afeta_ano: 'não' })
  }
  for (const x of logisticaSuspeita) {
    alertas.push({ tipo: 'Muitas sessões presenciais com logística ~0', cliente: curto(x.cliente),
      detalhe: `${x.presenciais} sessões presenciais em ${ANO} e R$ ${fmtMil(x.log)} de logística`, afeta_ano: 'sim' })
  }
  for (const n of semAtivPeriodo) {
    const e = empresas[n]
    alertas.push({ tipo: `ATIVA PAEX sem atividades lançadas em ${ANO} (fora do cálculo)`, cliente: curto(n),
      detalhe: `entrada ${e.entrada}; mensalidade R$ ${fmtMil(e.mensalidade)}`, afeta_ano: 'sim' })
  }
  alertas.push({ tipo: 'Logística lida dos componentes (custo_logistica vazio)', cliente: 'vários',
    detalhe: `${logComponentes} itens com aéreo/hospedagem/transporte preenchidos e total vazio`, afeta_ano: 'sim' })

  return { clientes, sessoes, alertas }
}

if (typeof module !== 'undefined') module.exports = { calcularRentabilidadePaex }
