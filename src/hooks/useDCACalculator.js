import { useState, useCallback } from 'react'
import { simulateDCA, generatePurchaseDates } from '../utils/calculator'
import { fetchIbovespa } from '../utils/b3'
import { fetchCDI, fetchPoupanca, simulateRendaFixa } from '../utils/rendaFixa'

// Mapeamento de moeda -> identificadores em cada provedor de dados.
const COINS = {
  bitcoin: { coingecko: 'bitcoin', cryptocompare: 'BTC' },
  ethereum: { coingecko: 'ethereum', cryptocompare: 'ETH' },
}

const DAY = 86400 // segundos
const CC_MAX = 2000 // limite de pontos por chamada da CryptoCompare

// O plano Demo da CoinGecko só dá acesso a histórico dos últimos 365 dias no
// /market_chart/range — por isso só usamos a CoinGecko quando o período cabe
// nessa janela; o resto fica com a CryptoCompare.
const CG_MAX_DAYS = 360 // margem de segurança abaixo do teto de 365 dias

// Arredonda um timestamp (segundos) para o topo da hora. Mantém as URLs estáveis
// dentro da mesma hora → o cache do proxy/browser/CDN passa a "pegar".
const floorToHour = (sec) => sec - (sec % 3600)

/**
 * Monta a URL da CoinGecko conforme o ambiente:
 *   - dev:  chamada direta com a chave do .env (fica só na máquina local).
 *   - prod: proxy serverless (./api/coingecko no Vercel; ./api/coingecko.php
 *           via .htaccess na Hostinger) que injeta a chave no servidor, de modo
 *           que ela nunca entra no bundle publicado.
 *
 * A referência à chave fica DENTRO do ramo `import.meta.env.DEV`, que vira
 * `false` no build de produção — o minificador remove esse trecho (e a chave).
 */
function buildCoinGeckoUrl(id, vs, fromUnix, toUnix) {
  const to = floorToHour(toUnix) // estabiliza a URL p/ cache
  if (import.meta.env.DEV) {
    const key = import.meta.env.VITE_COINGECKO_DEMO_KEY || ''
    return (
      `https://api.coingecko.com/api/v3/coins/${id}/market_chart/range` +
      `?vs_currency=${vs}&from=${fromUnix}&to=${to}` +
      (key ? `&x_cg_demo_api_key=${key}` : '')
    )
  }
  return (
    `./api/coingecko` +
    `?id=${id}&vs_currency=${vs}&from=${fromUnix}&to=${to}`
  )
}

/**
 * Busca preços na CoinGecko (via proxy em produção).
 * Só deve ser chamada para períodos dentro dos últimos ~365 dias.
 *
 * @returns {Array<{time:number, price:number}>|null}  null se indisponível
 */
async function fetchFromCoinGecko(coin, fromUnix, toUnix, currency) {
  const id = COINS[coin].coingecko
  const vs = currency === 'brl' ? 'brl' : 'usd'
  const url = buildCoinGeckoUrl(id, vs, fromUnix, toUnix)

  const res = await fetch(url)
  if (!res.ok) return null // 401/429/etc -> dispara o fallback

  const data = await res.json()
  if (!data.prices || data.prices.length === 0) return null

  // CoinGecko retorna [timestamp_ms, price]
  return data.prices.map(([time, price]) => ({ time, price }))
}

/**
 * Monta a URL da CryptoCompare conforme o ambiente:
 *   - dev:  chamada direta ao min-api (chave opcional do .env, só local).
 *   - prod: proxy serverless (./api/cryptocompare; .php via .htaccess na Hostinger).
 *
 * A referência à chave fica no ramo `import.meta.env.DEV`, removido do build
 * de produção pelo minificador.
 */
function buildCryptoCompareUrl(fsym, tsym, limit, toTs) {
  const ts = floorToHour(toTs) // estabiliza a URL p/ cache
  if (import.meta.env.DEV) {
    const key = import.meta.env.VITE_CRYPTOCOMPARE_KEY || ''
    return (
      `https://min-api.cryptocompare.com/data/v2/histoday` +
      `?fsym=${fsym}&tsym=${tsym}&limit=${limit}&toTs=${ts}` +
      (key ? `&api_key=${key}` : '')
    )
  }
  return (
    `./api/cryptocompare` +
    `?fsym=${fsym}&tsym=${tsym}&limit=${limit}&toTs=${ts}`
  )
}

/**
 * Fallback CryptoCompare (histoday). Pagina para trás até cobrir todo o período.
 *
 * @returns {Array<{time:number, price:number}>}
 */
async function fetchFromCryptoCompare(coin, fromUnix, toUnix, currency) {
  const fsym = COINS[coin].cryptocompare
  const tsym = currency === 'brl' ? 'BRL' : 'USD'
  const byTime = new Map() // time(sec) -> close
  let toTs = toUnix

  // No máximo ~7 páginas (≈ 38 anos) — folga de sobra.
  for (let page = 0; page < 7; page++) {
    const url = buildCryptoCompareUrl(fsym, tsym, CC_MAX, toTs)

    const res = await fetch(url)
    if (!res.ok) {
      throw new Error('Não foi possível carregar os dados. Tente novamente.')
    }

    const json = await res.json()
    if (json.Response !== 'Success' || !json.Data?.Data?.length) {
      if (byTime.size > 0) break // já temos algo utilizável
      throw new Error('Não foi possível carregar os dados. Tente novamente.')
    }

    const points = json.Data.Data
    let earliest = Infinity
    for (const p of points) {
      // ignora pontos "vazios" (close 0) que a API às vezes devolve no início
      if (p.close > 0) byTime.set(p.time, p.close)
      if (p.time < earliest) earliest = p.time
    }

    // Já cobrimos o início do período? Então paramos.
    if (earliest <= fromUnix) break
    toTs = earliest - DAY
  }

  const series = [...byTime.entries()]
    .filter(([time]) => time >= fromUnix - DAY)
    .sort((a, b) => a[0] - b[0])
    .map(([time, price]) => ({ time: time * 1000, price }))

  if (series.length === 0) {
    throw new Error(
      'Não há dados de preço para o período escolhido. Tente uma data de início diferente.'
    )
  }
  return series
}

/**
 * Busca e simula os benchmarks em BRL (Ibovespa via B3, CDI e Poupança via BCB).
 * Cada benchmark é independente: se um falhar, vira `null` e os demais seguem.
 *
 * @returns {Promise<{ b3:object|null, cdi:object|null, poupanca:object|null }>}
 */
async function fetchBenchmarks({ fromUnix, toUnix, startDate, purchaseDates, amount }) {
  const endDate = new Date()

  const [b3Res, cdiRes, poupRes] = await Promise.allSettled([
    // Ibovespa: mesma estratégia de DCA, nas mesmas datas, reusando simulateDCA.
    fetchIbovespa(fromUnix, toUnix).then((prices) =>
      simulateDCA({ prices, startDate, amount, dates: purchaseDates })
    ),
    // CDI
    fetchCDI(startDate, endDate).then((entries) =>
      simulateRendaFixa({ entries, purchaseDates, amount })
    ),
    // Poupança
    fetchPoupanca(startDate, endDate).then((entries) =>
      simulateRendaFixa({ entries, purchaseDates, amount })
    ),
  ])

  return {
    b3: b3Res.status === 'fulfilled' ? b3Res.value : null,
    cdi: cdiRes.status === 'fulfilled' ? cdiRes.value : null,
    poupanca: poupRes.status === 'fulfilled' ? poupRes.value : null,
  }
}

/**
 * Busca os dados históricos e roda a simulação de DCA.
 * Expõe estado de loading, erro e resultado.
 */
export function useDCACalculator() {
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)
  const [result, setResult] = useState(null)

  const calculate = useCallback(async (config) => {
    const { coin, amount, frequency, start } = config
    const currency = config.currency === 'brl' ? 'brl' : 'usd'
    const amountNum = Number(amount)

    setLoading(true)
    setError(null)

    try {
      if (!COINS[coin]) throw new Error('Moeda não suportada.')

      const startDate = new Date(start + 'T00:00:00')
      const fromUnix = Math.floor(startDate.getTime() / 1000)
      const toUnix = Math.floor(Date.now() / 1000)

      // Datas de aporte compartilhadas por todas as estratégias (apples-to-apples).
      const purchaseDates = generatePurchaseDates(startDate, new Date(), frequency)

      // 1) CoinGecko só serve para os últimos ~365 dias (limite do plano Demo);
      //    fora disso a chamada falharia, então vamos direto à CryptoCompare.
      // 2) CryptoCompare (keyless) cobre todo o histórico como fallback.
      const withinDemoRange = fromUnix >= toUnix - CG_MAX_DAYS * DAY
      let prices = null
      if (withinDemoRange) {
        try {
          prices = await fetchFromCoinGecko(coin, fromUnix, toUnix, currency)
        } catch {
          prices = null
        }
      }
      if (!prices) {
        prices = await fetchFromCryptoCompare(coin, fromUnix, toUnix, currency)
      }

      const simulation = simulateDCA({
        prices,
        startDate,
        amount: amountNum,
        frequency,
        dates: purchaseDates,
      })

      // Benchmarks (Ibovespa, CDI, Poupança) só fazem sentido em BRL.
      let benchmarks = null
      if (currency === 'brl') {
        benchmarks = await fetchBenchmarks({
          fromUnix,
          toUnix,
          startDate,
          purchaseDates,
          amount: amountNum,
        })
      }

      setResult({ ...simulation, config: { ...config, currency }, benchmarks })
      return simulation
    } catch (err) {
      const message =
        err instanceof TypeError
          ? 'Falha de conexão. Verifique sua internet e tente novamente.'
          : err.message || 'Não foi possível carregar os dados. Tente novamente.'
      setError(message)
      setResult(null)
      throw err
    } finally {
      setLoading(false)
    }
  }, [])

  const reset = useCallback(() => {
    setResult(null)
    setError(null)
  }, [])

  return { loading, error, result, calculate, reset }
}
