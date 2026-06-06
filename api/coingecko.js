// Serverless Function (Vercel) — proxy da CoinGecko, com a chave em env var.
import { proxyJson, floorToHour, badRequest } from './_proxy.js'

const IDS = ['bitcoin', 'ethereum']
const VS = ['usd', 'brl']

export default async function handler(req, res) {
  const id = IDS.includes(req.query.id) ? req.query.id : 'bitcoin'
  const vs = VS.includes(req.query.vs_currency) ? req.query.vs_currency : 'usd'
  const from = parseInt(req.query.from, 10) || 0
  let to = parseInt(req.query.to, 10) || 0

  if (from <= 0 || to <= 0 || to <= from) {
    badRequest(res, 'Parâmetros inválidos.')
    return
  }

  to = floorToHour(to) // estabiliza a URL/chave de cache

  const key = process.env.COINGECKO_DEMO_KEY || ''
  let url =
    `https://api.coingecko.com/api/v3/coins/${id}/market_chart/range` +
    `?vs_currency=${vs}&from=${from}&to=${to}`
  if (key) url += `&x_cg_demo_api_key=${key}`

  // TTL longo para janelas inteiramente no passado (imutáveis).
  const sMaxAge = to < Date.now() / 1000 - 2 * 3600 ? 7 * 24 * 3600 : 3600

  await proxyJson(res, { url, sMaxAge })
}
