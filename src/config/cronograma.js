// Cronograma 2027 (aba Operação). Os dados vêm do Monday (área 06-OPERAÇÕES) pelo workflow
// "Operações — Cronograma 2027 (API)" do n8n, que só lê.
export const CRONOGRAMA_ANO = 2027

export const CRONOGRAMA_WEBHOOK_URL =
  import.meta.env.VITE_CRONOGRAMA_WEBHOOK_URL ||
  'https://n8n.pekatebrasil.online/webhook/operacoes-cronograma-2027'

export const CRONOGRAMA_REFRESH_MINUTES = 15

// Ordem fixa e cor de cada programa (mesmas do artefato original).
export const PROGRAMAS_CRONOGRAMA = [
  { id: 'PDD', label: 'PDD', cor: '#08373F' },
  { id: 'PDC', label: 'PDC', cor: '#CB5B36' },
  { id: 'PDG', label: 'PDG', cor: '#FE8F20' },
  { id: 'COMITÊ', label: 'Comitê', cor: '#8C6BB1' },
  { id: 'PÓS T11', label: 'Pós T11', cor: '#366368' },
  { id: 'PÓS T12', label: 'Pós T12', cor: '#5FA8AD' },
  { id: 'C-LEVEL', label: 'Jornada C-level', cor: '#A8324A' },
  { id: 'LDI', label: 'LDI', cor: '#C9A227' },
  { id: 'GECOM', label: 'Gecom', cor: '#4A6FA5' },
]

export const COR_PROGRAMA = Object.fromEntries(PROGRAMAS_CRONOGRAMA.map((p) => [p.id, p.cor]))

export const MESES = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro']
