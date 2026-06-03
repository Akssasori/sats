// Utilitários de formatação de valores para exibição.

/**
 * Formata um número como moeda USD.
 * @param {number} value
 * @param {number} [maxFractionDigits=2]
 */
export function formatCurrency(value, maxFractionDigits = 2) {
  if (value === null || value === undefined || Number.isNaN(value)) return '—'
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2,
    maximumFractionDigits: maxFractionDigits,
  }).format(value)
}

/**
 * Formata uma quantidade de cripto com casas decimais adequadas (ex: 0.01234567 BTC).
 * @param {number} value
 * @param {number} [digits=8]
 */
export function formatCrypto(value, digits = 8) {
  if (value === null || value === undefined || Number.isNaN(value)) return '—'
  return new Intl.NumberFormat('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: digits,
  }).format(value)
}

/**
 * Formata uma data (Date ou timestamp) para o formato dd/mm/aaaa.
 * @param {Date|number|string} date
 */
export function formatDate(date) {
  const d = date instanceof Date ? date : new Date(date)
  if (Number.isNaN(d.getTime())) return '—'
  return new Intl.DateTimeFormat('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(d)
}

/**
 * Formata uma data de forma curta para eixos de gráfico (ex: "jan/20").
 * @param {Date|number|string} date
 */
export function formatDateShort(date) {
  const d = date instanceof Date ? date : new Date(date)
  if (Number.isNaN(d.getTime())) return '—'
  return new Intl.DateTimeFormat('pt-BR', {
    month: 'short',
    year: '2-digit',
  }).format(d)
}

/**
 * Formata um percentual com sinal (ex: "+124.50%").
 * @param {number} value
 * @param {number} [digits=2]
 */
export function formatPercent(value, digits = 2) {
  if (value === null || value === undefined || Number.isNaN(value)) return '—'
  const sign = value > 0 ? '+' : ''
  return `${sign}${value.toFixed(digits)}%`
}
