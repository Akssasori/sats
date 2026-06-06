// Helper compartilhado pelas Serverless Functions do Vercel (runtime Node).
// Arquivos começando com "_" não viram rota — servem só como módulo.

/** Arredonda timestamp (segundos) para o topo da hora. */
export const floorToHour = (s) => s - (s % 3600)

/**
 * Busca uma URL upstream e devolve o JSON cru, com CORS e cache na CDN do Vercel.
 *
 * @param {import('http').ServerResponse} res
 * @param {Object} opts
 * @param {string} opts.url
 * @param {Object} [opts.headers]  cabeçalhos extras (ex.: authorization)
 * @param {number} [opts.sMaxAge]  TTL do cache de borda, em segundos
 */
export async function proxyJson(res, { url, headers = {}, sMaxAge = 3600 }) {
  res.setHeader('Access-Control-Allow-Origin', '*')
  res.setHeader('Content-Type', 'application/json; charset=utf-8')

  try {
    const upstream = await fetch(url, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (compatible; StackSats/1.0)',
        ...headers,
      },
    })

    const body = await upstream.text()

    if (!upstream.ok) {
      res.status(upstream.status === 429 ? 429 : 502).send(
        JSON.stringify({ error: 'Falha ao buscar dados upstream.' })
      )
      return
    }

    // Cache na CDN do Vercel: colapsa requisições idênticas e serve cópia
    // "stale" enquanto revalida em segundo plano (resiliência a rate limit).
    res.setHeader(
      'Cache-Control',
      `public, s-maxage=${sMaxAge}, stale-while-revalidate=86400`
    )
    res.status(200).send(body)
  } catch {
    res.status(502).send(JSON.stringify({ error: 'Falha de conexão upstream.' }))
  }
}

/** Resposta de erro de validação com CORS. */
export function badRequest(res, message) {
  res.setHeader('Access-Control-Allow-Origin', '*')
  res.setHeader('Content-Type', 'application/json; charset=utf-8')
  res.status(400).send(JSON.stringify({ error: message }))
}
