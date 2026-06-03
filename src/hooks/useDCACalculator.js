import { useState, useCallback } from 'react'
import { simulateDCA } from '../utils/calculator'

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
async function fetchFromCoinGecko(coin, fromUnix, toUnix) {
  const id = COINS[coin].coingecko
  const url =
    `https://api.coingecko.com/api/v3/coins/${id}/market_chart/range` +
    `?vs_currency=usd&from=${fromUnix}&to=${toUnix}`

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
async function fetchFromCryptoCompare(coin, fromUnix, toUnix) {
  const fsym = COINS[coin].cryptocompare
  const byTime = new Map() // time(sec) -> close
  let toTs = toUnix

  // No máximo ~7 páginas (≈ 38 anos) — folga de sobra.
  for (let page = 0; page < 7; page++) {
    const url =
      `https://min-api.cryptocompare.com/data/v2/histoday` +
      `?fsym=${fsym}&tsym=USD&limit=${CC_MAX}&toTs=${toTs}`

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
 * Busca os dados históricos e roda a simulação de DCA.
 * Expõe estado de loading, erro e resultado.
 */
export function useDCACalculator() {
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)
  const [result, setResult] = useState(null)

  const calculate = useCallback(async (config) => {
    const { coin, amount, frequency, start } = config

    setLoading(true)
    setError(null)

    try {
      if (!COINS[coin]) throw new Error('Moeda não suportada.')

      const startDate = new Date(start + 'T00:00:00')
      const fromUnix = Math.floor(startDate.getTime() / 1000)
      const toUnix = Math.floor(Date.now() / 1000)

      // 1) tenta CoinGecko (silenciosamente); 2) cai para CryptoCompare.
      let prices = null
      try {
        prices = await fetchFromCoinGecko(coin, fromUnix, toUnix)
      } catch {
        prices = null
      }
      if (!prices) {
        prices = await fetchFromCryptoCompare(coin, fromUnix, toUnix)
      }

      const simulation = simulateDCA({
        prices,
        startDate,
        amount: Number(amount),
        frequency,
      })

      setResult({ ...simulation, config })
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
