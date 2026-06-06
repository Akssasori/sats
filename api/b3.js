// Serverless Function (Vercel) — proxy do Yahoo Finance (Ibovespa ^BVSP).
// Necessário porque o Yahoo não envia headers de CORS.
import { proxyJson } from './_proxy.js'

export default async function handler(req, res) {
  const range = (String(req.query.range || '10y').replace(/[^0-9a-z]/g, '')) || '10y'
  const interval = (String(req.query.interval || '1d').replace(/[^0-9a-z]/g, '')) || '1d'

  const url =
    `https://query1.finance.yahoo.com/v8/finance/chart/%5EBVSP` +
    `?range=${range}&interval=${interval}`

  await proxyJson(res, { url, sMaxAge: 3600 })
}
