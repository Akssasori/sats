// Serverless Function (Vercel) — proxy do Banco Central (SGS): CDI=12 / Poupança=195.
import { proxyJson, badRequest } from './_proxy.js'

const DATE_RE = /^\d{2}\/\d{2}\/\d{4}$/

export default async function handler(req, res) {
  const code = parseInt(req.query.code, 10) || 0
  if (![12, 195].includes(code)) {
    badRequest(res, 'Série não permitida.')
    return
  }

  const di = String(req.query.dataInicial || '').replace(/[^0-9/]/g, '')
  const df = String(req.query.dataFinal || '').replace(/[^0-9/]/g, '')
  if (!DATE_RE.test(di) || !DATE_RE.test(df)) {
    badRequest(res, 'Datas inválidas.')
    return
  }

  const url =
    `https://api.bcb.gov.br/dados/serie/bcdados.sgs.${code}/dados` +
    `?formato=json&dataInicial=${encodeURIComponent(di)}&dataFinal=${encodeURIComponent(df)}`

  await proxyJson(res, { url, sMaxAge: 3600 })
}
