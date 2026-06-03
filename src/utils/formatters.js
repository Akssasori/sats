// Utilitários de formatação de valores para exibição.

// Configuração de locale/símbolo por moeda suportada.
const CURRENCY_CONFIG = {
  usd: { locale: 'en-US', currency: 'USD', symbol: '$' },
  brl: { locale: 'pt-BR', currency: 'BRL', symbol: 'R$' },
}

/**
 * Resolve a config de uma moeda (default: USD).
 * @param {'usd'|'brl'} currency
 */
export function currencyConfig(currency) {
  return CURRENCY_CONFIG[currency] || CURRENCY_CONFIG.usd
}

/**
 * Formata um número como moeda (USD ou BRL).
 * @param {number} value
 * @param {'usd'|'brl'} [currency='usd']
 * @param {number} [maxFractionDigits=2]
 */
export function formatCurrency(value, currency = 'usd', maxFractionDigits = 2) {
  if (value === null || value === undefined || Number.isNaN(value)) return '—'
  const cfg = currencyConfig(currency)
  return new Intl.NumberFormat(cfg.locale, {
    style: 'currency',
    currency: cfg.currency,
    minimumFractionDigits: 2,
    maximumFractionDigits: maxFractionDigits,
  }).format(value)
}

/**
 * Formata um valor de forma compacta para eixos de gráfico (ex: "R$ 12k", "$1.2M").
 * @param {number} value
 * @param {'usd'|'brl'} [currency='usd']
 */
export function compactCurrency(value, currency = 'usd') {
  const { symbol } = currencyConfig(currency)
  const v = Math.abs(value)
  if (v >= 1_000_000) return `${symbol}${(value / 1_000_000).toFixed(1)}M`
  if (v >= 1_000) return `${symbol}${(value / 1_000).toFixed(0)}k`
  return `${symbol}${value.toFixed(0)}`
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
