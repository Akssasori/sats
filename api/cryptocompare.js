// Serverless Function (Vercel) — proxy da CryptoCompare, chave opcional em env var.
import { proxyJson, floorToHour } from './_proxy.js'

const FSYM = ['BTC', 'ETH']
const TSYM = ['USD', 'BRL']

export default async function handler(req, res) {
  const fsymRaw = String(req.query.fsym || 'BTC').toUpperCase()
  const tsymRaw = String(req.query.tsym || 'USD').toUpperCase()
  const fsym = FSYM.includes(fsymRaw) ? fsymRaw : 'BTC'
  const tsym = TSYM.includes(tsymRaw) ? tsymRaw : 'USD'

  let limit = parseInt(req.query.limit, 10) || 2000
  if (limit < 1) limit = 1
  if (limit > 2000) limit = 2000

  let toTs = parseInt(req.query.toTs, 10) || 0
  if (toTs > 0) toTs = floorToHour(toTs)

  const key = process.env.CRYPTOCOMPARE_KEY || ''
  let url =
    `https://min-api.cryptocompare.com/data/v2/histoday` +
    `?fsym=${fsym}&tsym=${tsym}&limit=${limit}`
  if (toTs > 0) url += `&toTs=${toTs}`

  const headers = key ? { authorization: `Apikey ${key}` } : {}

  // Páginas antigas (toTs no passado) são imutáveis → TTL longo.
  const sMaxAge = toTs > 0 && toTs < Date.now() / 1000 - 2 * 3600 ? 7 * 24 * 3600 : 3600

  await proxyJson(res, { url, headers, sMaxAge })
}
