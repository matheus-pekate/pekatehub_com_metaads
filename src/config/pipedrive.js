// ============================================================
// CONFIGURAÇÃO CENTRAL DO DASHBOARD
// Edite aqui para ajustar metas, datas, IDs e comportamento.
// ============================================================

export const PIPEDRIVE_BASE_URL = 'https://api.pipedrive.com'

export const PIPEDRIVE_COMPANY_DOMAIN = 'pekate'

export function buildPipedriveDealUrl(dealId) {
  return `https://${PIPEDRIVE_COMPANY_DOMAIN}.pipedrive.com/deal/${dealId}`
}

export function buildPipedrivePersonUrl(personId) {
  return `https://${PIPEDRIVE_COMPANY_DOMAIN}.pipedrive.com/person/${personId}`
}

// Intervalo de atualização automática dos dados (em minutos)
export const REFRESH_INTERVAL_MINUTES = 30

// Contas de sistema/administrativas do Pipedrive que não são vendedores de
// verdade — não entram nos rankings de vendedores mesmo que algum deal fique
// com o owner_id delas. Não usar o campo is_admin pra isso: vendedores reais
// também podem ter permissão de admin no CRM (ex.: Leonardo Ramos Teixeira).
export const EXCLUDED_SELLER_IDS = [14821606] // Admin Pekatê

export const PROGRAMS = [
  {
    id: 'pos',
    year: 2026, // ano das turmas no seletor do Comando B2C
    name: 'Pós-Graduação em Gestão',
    shortName: 'Pós-Gestão',
    startDate: '2026-08-24',
    goal: 40,
    price: 48900,
    revenueGoal: 1711500,
    pipelineId: 84,
    pipelineName: '2026 - FDC - Pós-Negócios (T12)',
    winStageId: 421, // Efetivado
    qualifiedStageId: 417, // Qualificado
    convertedFilter: {
      customField: 'ceb81f259b83cf46c12f4acc7dfdc8ac97d057a8', // Turma
      value: 528, // CPS-12
    },
    stages: [
      { id: 416, name: 'Cliente Potencial', sub: 'Entrada do funil' },
      { id: 417, name: 'Qualificado',       sub: 'SQL · briefing feito',       verb: 'qualificam' },
      { id: 418, name: 'Em Negociação',     sub: 'Proposta enviada',           verb: 'negociam' },
      { id: 419, name: 'Inscrito',          sub: 'Boleto / contrato',          verb: 'inscrevem' },
      { id: 420, name: 'Entrevista',        sub: 'Coordenação acadêmica',      verb: 'avançam' },
      { id: 421, name: 'Efetivado',         sub: 'Matriculado · contado na meta', verb: 'efetivam' },
    ],
    accentColor: '#F26522',
  },
  {
    id: 'gecom',
    year: 2026, // ano das turmas no seletor do Comando B2C
    name: 'Gestão Comercial',
    shortName: 'GECOM',
    startDate: '2026-06-15',
    goal: 30,
    price: 6150,
    revenueGoal: 172480,
    pipelineId: 78,
    pipelineName: 'FDC Abertos - Gestão Comercial (GECOM)',
    winStageId: 384, // Efetivado
    qualifiedStageId: 381, // Qualificado
    convertedFilter: {
      customField: 'ceb81f259b83cf46c12f4acc7dfdc8ac97d057a8', // Turma
      value: 524, // CPS-08
    },
    stages: [
      { id: 380, name: 'Cliente Potencial', sub: 'Entrada do funil' },
      { id: 381, name: 'Qualificado',       sub: 'SQL · briefing feito',       verb: 'qualificam' },
      { id: 382, name: 'Em Negociação',     sub: 'Proposta enviada',           verb: 'negociam' },
      { id: 383, name: 'Inscrito',          sub: 'Boleto / contrato',          verb: 'inscrevem' },
      { id: 384, name: 'Efetivado',         sub: 'Matriculado · contado na meta', verb: 'efetivam' },
    ],
    accentColor: '#2DA8A8',
  },
  {
    id: 'clevel',
    year: 2027, // ano das turmas no seletor do Comando B2C
    name: 'Jornada C-Level',
    shortName: 'C-Level',
    startDate: '2027-03-10',
    goal: 35,
    price: 33880,
    revenueGoal: 1084160,
    pipelineId: 42,
    pipelineName: 'FDC Abertos - Jornada C-Level (C-Level)',
    winStageId: 216, // Inscrito
    qualifiedStageId: 215, // Qualificado
    convertedFilter: {
      customField: 'ceb81f259b83cf46c12f4acc7dfdc8ac97d057a8', // Turma
      value: 520, // CPS-04
    },
    stages: [
      { id: 214, name: 'Cliente Potencial', sub: 'Entrada do funil' },
      { id: 215, name: 'Qualificado',       sub: 'SQL · briefing feito',       verb: 'qualificam' },
      { id: 217, name: 'Em Negociação',     sub: 'Proposta enviada',           verb: 'negociam' },
      { id: 216, name: 'Inscrito',          sub: 'Matriculado · contado na meta', verb: 'inscrevem' },
    ],
    accentColor: '#1E6CB6',
  },
  {
    id: 'gef',
    year: 2026, // ano das turmas no seletor do Comando B2C
    name: 'Gestão Econômica-Financeira',
    shortName: 'GEF',
    startDate: '2026-10-19',
    goal: 35,
    price: 8340,
    revenueGoal: 233520,
    pipelineId: 73,
    pipelineName: 'FDC Abertos - Gestão Financeira (GEF)',
    winStageId: 360, // Inscrito
    qualifiedStageId: 357, // Qualificado
    convertedFilter: {
      customField: 'ceb81f259b83cf46c12f4acc7dfdc8ac97d057a8', // Turma
      value: 521, // CPS-05
    },
    stages: [
      { id: 358, name: 'Cliente Potencial', sub: 'Entrada do funil' },
      { id: 357, name: 'Qualificado',       sub: 'SQL · briefing feito',           verb: 'qualificam' },
      { id: 359, name: 'Em Negociação',     sub: 'Proposta enviada',               verb: 'negociam' },
      { id: 360, name: 'Inscrito',          sub: 'Matriculado · contado na meta', verb: 'inscrevem' },
    ],
    accentColor: '#7B61FF',
  },
  {
    id: 'pdd',
    year: 2026, // ano das turmas no seletor do Comando B2C
    name: 'PDD Avulso',
    shortName: 'PDD',
    startDate: '2026-12-18',
    goal: 20,
    price: 23700,
    revenueGoal: 480000,
    pipelineId: 43,
    pipelineName: 'FDC - PDD Avulso (médias empresas)',
    winStageId: 221, // Efetivado
    qualifiedStageId: 218, // Qualificado
    wonThisYear: true,
    // Na TV o PDD aparece junto com as turmas de 2027: só conta vendas a partir
    // de 01/01/2027 (hoje 0). O painel B2C normal segue com wonThisYear.
    tv: { wonThisYear: false, wonSince: '2027-01-01' },
    stages: [
      { id: 236, name: 'Cliente Potencial', sub: 'Entrada do funil' },
      { id: 218, name: 'Qualificado',       sub: 'SQL · briefing feito',            verb: 'qualificam' },
      { id: 219, name: 'Em Negociação',     sub: 'Proposta enviada',                verb: 'negociam' },
      { id: 220, name: 'Inscrito',          sub: 'Boleto / contrato',               verb: 'inscrevem' },
      { id: 221, name: 'Efetivado',         sub: 'Matriculado · contado na meta',   verb: 'efetivam' },
    ],
    accentColor: '#E84393',
  },
  {
    id: 'pdc',
    year: 2027, // ano das turmas no seletor do Comando B2C
    name: 'Conselheiros',
    shortName: 'PDC',
    startDate: '2027-04-26',
    goal: 55,
    price: 32900, // produto "56. PA - PDC" no Pipedrive
    revenueGoal: 1811000,
    pipelineId: 46,
    pipelineName: 'FDC Abertos - Conselheiros Consórcio (PDC)',
    winStageId: 233, // Efetivado
    qualifiedStageId: 235, // Qualificado
    convertedFilter: {
      customField: 'ceb81f259b83cf46c12f4acc7dfdc8ac97d057a8', // Turma
      value: 517, // CPS-01
      // Só conta quem está marcado como CPS-01. Negócios com Turma vazia
      // não entram (antes entravam e inflavam o funil com leads que não são
      // da turma, ex.: 39 em Cliente Potencial quando eram 6).
    },
    // Ganhos recortados pela data (vendas da CPS-01 começaram em out/2026).
    wonSince: '2026-10-01',
    stages: [
      { id: 230, name: 'Cliente Potencial', sub: 'Entrada do funil' },
      { id: 235, name: 'Qualificado',       sub: 'SQL · briefing feito',            verb: 'qualificam' },
      { id: 231, name: 'Em Negociação',     sub: 'Proposta enviada',                verb: 'negociam' },
      { id: 232, name: 'Inscrito',          sub: 'Boleto / contrato',               verb: 'inscrevem' },
      { id: 233, name: 'Efetivado',         sub: 'Matriculado · contado na meta',   verb: 'efetivam' },
    ],
    accentColor: '#2D6A4F',
  },
  {
    id: 'ldi',
    year: 2027, // ano das turmas no seletor do Comando B2C
    name: 'Liderança de Impacto',
    shortName: 'LDI',
    startDate: '2027-06-23', // turma presencial: 23, 24 e 25 de junho
    goal: 33, // meta de inscritos (CPS-11)
    price: 8000, // valor por inscrito da turma CPS-11 (produto "52. PA - Liderança de Impacto (LDI)" no Pipedrive)
    revenueGoal: 264000, // 33 inscritos × R$ 8.000
    pipelineId: 71,
    pipelineName: 'FDC Abertos - Liderança de Impacto (LDI)',
    winStageId: 351, // Inscrito
    qualifiedStageId: 349, // Qualificado
    convertedFilter: {
      customField: 'ceb81f259b83cf46c12f4acc7dfdc8ac97d057a8', // Turma
      value: 527, // CPS-11
    },
    stages: [
      { id: 348, name: 'Cliente Potencial', sub: 'Entrada do funil' },
      { id: 349, name: 'Qualificado',       sub: 'SQL · briefing feito',       verb: 'qualificam' },
      { id: 350, name: 'Em Negociação',     sub: 'Proposta enviada',           verb: 'negociam' },
      { id: 351, name: 'Inscrito',          sub: 'Matriculado · contado na meta', verb: 'inscrevem' },
    ],
    accentColor: '#B7791F',
  },
]

// Anos oferecidos na tela de seleção do Comando B2C (/pekate-dash).
export const B2C_YEARS = [
  { year: 2026, label: 'Turmas encerradas' },
  { year: 2027, label: 'Turmas em venda' },
]

// ============================================================
// COMANDO B2B — PAEX, GE, Customizados e Consultoria
// Deals B2B carregam valor próprio (sem preço fixo de turma),
// por isso não há price/revenueGoal/convertedFilter aqui.
// ============================================================

export const PROGRAMS_B2B = [
  {
    id: 'paex',
    name: 'PAEX',
    shortName: 'PAEX',
    pipelineId: 3,
    pipelineName: 'FDC ME - PAEX',
    accentColor: '#08373F',
    qualifiedStageId: 14, // Oportunidade Qualificada
    goal: 16, // contratos (anual 2026)
    revenueGoal: 5_700_000, // anual 2026
    stages: [
      { id: 12,  name: 'Cliente potencial' },
      { id: 14,  name: 'Oportunidade Qualificada' },
      { id: 15,  name: 'Proposta Enviada' },
      { id: 202, name: 'Em Negociação' },
      { id: 342, name: 'Negócio - Stand-by' },
      { id: 16,  name: 'Negócio Provável' },
      { id: 201, name: 'Ficha Enviada' },
    ],
  },
  {
    id: 'ge',
    name: 'GE',
    shortName: 'GE',
    pipelineId: 63,
    pipelineName: 'FDC - Programas GE',
    accentColor: '#2DA8A8',
    qualifiedStageId: 307, // Oportunidade Qualificada
    revenueGoal: 1_100_000, // anual 2026
    stages: [
      { id: 306, name: 'Cliente Potencial' },
      { id: 307, name: 'Oportunidade Qualificada' },
      { id: 308, name: 'Proposta Enviada' },
      { id: 309, name: 'Em Negociação' },
      { id: 310, name: 'Negócio Provável' },
      { id: 311, name: 'Ficha Enviada' },
    ],
  },
  {
    id: 'customizados',
    name: 'Customizados',
    shortName: 'Customizados',
    pipelineId: 65,
    pipelineName: 'FDC ME - Customizados',
    accentColor: '#CB5B36',
    qualifiedStageId: 318, // Oportunidade Qualificada
    revenueGoal: 1_600_000, // anual 2026
    stages: [
      { id: 317, name: 'Cliente Potencial' },
      { id: 318, name: 'Oportunidade Qualificada' },
      { id: 319, name: 'Proposta Enviada' },
      { id: 320, name: 'Em Negociação' },
      { id: 343, name: 'Negócio - Stand-by' },
      { id: 321, name: 'Negócio Provável' },
      { id: 322, name: 'Ficha Enviada' },
    ],
  },
  {
    id: 'consultoria',
    name: 'Consultoria',
    shortName: 'Consultoria',
    pipelineId: 7,
    pipelineName: 'PKT - Consultorias',
    accentColor: '#7B61FF',
    qualifiedStageId: 39, // Oportunidade Qualificada
    revenueGoal: 1_000_000, // anual 2026
    stages: [
      { id: 37,  name: 'Cliente potencial' },
      { id: 38,  name: 'Contato Realizado' },
      { id: 39,  name: 'Oportunidade Qualificada' },
      { id: 40,  name: 'Proposta Enviada' },
      { id: 41,  name: 'Negócio Provável' },
      { id: 275, name: 'Assinatura de Contrato' },
    ],
  },
]

const B2B_YEAR_RANGE_START = 2024

export const B2B_YEAR_OPTIONS = (() => {
  const currentYear = new Date().getFullYear()
  const years = []
  for (let y = currentYear; y >= B2B_YEAR_RANGE_START; y--) years.push(y)
  return years
})()
