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

/**
 * Tenta a API pública da CoinGecko (sem chave).
 * Observação: desde mudanças recentes de política, este endpoint pode exigir
 * uma chave (HTTP 401) e tem rate limit agressivo. Por isso usamos a
 * CryptoCompare como fallback automático em caso de falha.
 *
 * @returns {Array<{time:number, price:number}>|null}  null se indisponível
 */
async function fetchFromCoinGecko(coin, fromUnix, toUnix, currency) {
  const id = COINS[coin].coingecko
  const vs = currency === 'brl' ? 'brl' : 'usd'
  const url =
    `https://api.coingecko.com/api/v3/coins/${id}/market_chart/range` +
    `?vs_currency=${vs}&from=${fromUnix}&to=${toUnix}`

  const res = await fetch(url)
  if (!res.ok) return null // 401/429/etc -> dispara o fallback

  const data = await res.json()
  if (!data.prices || data.prices.length === 0) return null

  // CoinGecko retorna [timestamp_ms, price]
  return data.prices.map(([time, price]) => ({ time, price }))
}

/**
 * Fallback keyless: CryptoCompare (histoday). Pagina para trás até cobrir
 * todo o período solicitado.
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
    const url =
      `https://min-api.cryptocompare.com/data/v2/histoday` +
      `?fsym=${fsym}&tsym=${tsym}&limit=${CC_MAX}&toTs=${toTs}`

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

      // 1) tenta CoinGecko (silenciosamente); 2) cai para CryptoCompare.
      let prices = null
      try {
        prices = await fetchFromCoinGecko(coin, fromUnix, toUnix, currency)
      } catch {
        prices = null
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
