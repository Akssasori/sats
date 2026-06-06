// Busca do histórico do Ibovespa (^BVSP) na B3.
//
// O Yahoo Finance tem ótimo histórico em BRL, mas NÃO envia headers de CORS,
// então o browser não consegue chamá-lo direto. Resolvemos com:
//   - dev:  proxy do Vite em /api/yahoo (ver vite.config.js)
//   - prod: proxy PHP em ./api/b3.php (Hostinger roda PHP)

const DAY = 86400

/**
 * Converte um período (em segundos unix) no preset de "range" que o Yahoo aceita.
 * Usamos presets pois são mais estáveis que period1/period2 no proxy PHP.
 */
function rangeFromSpan(fromUnix, toUnix) {
  const years = (toUnix - fromUnix) / (365.25 * DAY)
  if (years <= 1) return '1y'
  if (years <= 2) return '2y'
  if (years <= 5) return '5y'
  if (years <= 10) return '10y'
  return 'max'
}

/**
 * Monta a URL do Yahoo conforme o ambiente:
 *   - dev:  proxy do Vite (/api/yahoo).
 *   - prod: serverless ./api/b3 (Vercel) — ou ./api/b3.php via .htaccess (Hostinger).
 */
function buildUrl(range, interval) {
  if (import.meta.env.DEV) {
    return (
      `/api/yahoo/v8/finance/chart/%5EBVSP` +
      `?range=${range}&interval=${interval}`
    )
  }
  return `./api/b3?range=${range}&interval=${interval}`
}

/**
 * Busca a série histórica do Ibovespa.
 *
 * @param {number} fromUnix  início (segundos)
 * @param {number} toUnix    fim (segundos)
 * @returns {Promise<Array<{time:number, price:number}>>}  série em ms, asc
 */
export async function fetchIbovespa(fromUnix, toUnix) {
  const range = rangeFromSpan(fromUnix, toUnix)
  // Diário dá granularidade suficiente para alinhar às datas de aporte.
  const url = buildUrl(range, '1d')

  const res = await fetch(url)
  if (!res.ok) {
    throw new Error('Falha ao carregar dados da B3 (Ibovespa).')
  }

  const json = await res.json()
  const result = json?.chart?.result?.[0]
  const timestamps = result?.timestamp
  const closes = result?.indicators?.quote?.[0]?.close

  if (!Array.isArray(timestamps) || !Array.isArray(closes)) {
    throw new Error('Resposta inesperada da B3 (Ibovespa).')
  }

  const series = []
  for (let i = 0; i < timestamps.length; i++) {
    const price = closes[i]
    if (price === null || price === undefined || price <= 0) continue
    series.push({ time: timestamps[i] * 1000, price })
  }

  if (series.length === 0) {
    throw new Error('Sem dados do Ibovespa para o período escolhido.')
  }
  return series
}
