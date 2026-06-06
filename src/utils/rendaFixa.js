// Renda fixa brasileira (CDI e Poupança) via API aberta do Banco Central (BCB SGS).
// Séries usadas:
//   - 12  : CDI (taxa diária, % ao dia útil)
//   - 195 : Poupança (rendimento mensal, %)
// A API é keyless e envia CORS (access-control-allow-origin: *).

const SGS_CDI = 12
const SGS_POUPANCA = 195
const MS_PER_DAY = 86400 * 1000

/** Formata Date -> "dd/mm/aaaa" (formato exigido pela API do BCB). */
function fmtBR(date) {
  const d = String(date.getDate()).padStart(2, '0')
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const y = date.getFullYear()
  return `${d}/${m}/${y}`
}

/** Converte "dd/mm/aaaa" -> timestamp (ms). */
function parseBR(str) {
  const [d, m, y] = str.split('/').map(Number)
  return new Date(y, m - 1, d).getTime()
}

/**
 * Monta a URL do BCB conforme o ambiente:
 *   - dev:  chamada direta (o BCB envia CORS).
 *   - prod: serverless ./api/bcb (Vercel) — ou ./api/bcb.php via .htaccess (Hostinger).
 */
function buildBcbUrl(code, dataInicial, dataFinal) {
  if (import.meta.env.DEV) {
    return (
      `https://api.bcb.gov.br/dados/serie/bcdados.sgs.${code}/dados` +
      `?formato=json&dataInicial=${dataInicial}&dataFinal=${dataFinal}`
    )
  }
  return (
    `./api/bcb?code=${code}` +
    `&dataInicial=${encodeURIComponent(dataInicial)}` +
    `&dataFinal=${encodeURIComponent(dataFinal)}`
  )
}

/**
 * Busca uma série do SGS paginando em janelas de até 9 anos (a série diária do
 * BCB tem limite ~10 anos por requisição).
 *
 * @param {number} code  código da série SGS
 * @param {Date} start
 * @param {Date} end
 * @returns {Promise<Array<{ time:number, rate:number }>>}  rate em fração (não %)
 */
async function fetchSGS(code, start, end) {
  const windows = []
  let cursor = new Date(start.getTime())

  while (cursor.getTime() <= end.getTime()) {
    const winEnd = new Date(cursor.getTime())
    winEnd.setFullYear(winEnd.getFullYear() + 9)
    if (winEnd.getTime() > end.getTime()) winEnd.setTime(end.getTime())
    windows.push([new Date(cursor.getTime()), new Date(winEnd.getTime())])
    cursor = new Date(winEnd.getTime() + MS_PER_DAY)
  }

  const all = []
  for (const [winStart, winEnd] of windows) {
    const url = buildBcbUrl(code, fmtBR(winStart), fmtBR(winEnd))

    const res = await fetch(url)
    if (!res.ok) {
      throw new Error('Falha ao carregar dados de renda fixa (Banco Central).')
    }
    const rows = await res.json()
    for (const row of rows) {
      const rate = Number(row.valor) / 100 // % -> fração
      if (!Number.isFinite(rate)) continue
      all.push({ time: parseBR(row.data), rate })
    }
  }

  all.sort((a, b) => a.time - b.time)
  return all
}

export function fetchCDI(start, end) {
  // Série 12: taxa diária (% ao dia útil) — compõe diariamente.
  return fetchSGS(SGS_CDI, start, end)
}

export async function fetchPoupanca(start, end) {
  // Série 195: rendimento MENSAL (% a.m.), publicado para cada data de
  // aniversário (≈28 entradas/mês). Para compor corretamente, mantemos apenas
  // uma entrada por mês-calendário (a primeira), tratando o valor como taxa mensal.
  const raw = await fetchSGS(SGS_POUPANCA, start, end)
  return keepOnePerMonth(raw)
}

/** Mantém apenas a primeira entrada de cada mês-calendário (datas em ms, asc). */
function keepOnePerMonth(entries) {
  const seen = new Set()
  const out = []
  for (const e of entries) {
    const d = new Date(e.time)
    const key = `${d.getFullYear()}-${d.getMonth()}`
    if (seen.has(key)) continue
    seen.add(key)
    out.push(e)
  }
  return out
}

/**
 * Pré-computa fatores acumulados a partir das taxas.
 * @param {Array<{time:number, rate:number}>} entries
 * @returns {{ times:number[], cum:number[], endFactor:number }}
 *   cum[i] = produto de (1+rate) de entries[0..i]
 */
function cumulativeFactors(entries) {
  const times = new Array(entries.length)
  const cum = new Array(entries.length)
  let f = 1
  for (let i = 0; i < entries.length; i++) {
    f *= 1 + entries[i].rate
    times[i] = entries[i].time
    cum[i] = f
  }
  return { times, cum, endFactor: f }
}

/**
 * Fator acumulado até `t` (produto das taxas com time <= t). 1 se antes do início.
 */
function factorUpTo(times, cum, t) {
  if (times.length === 0 || t < times[0]) return 1
  // busca binária pelo último índice com time <= t
  let lo = 0
  let hi = times.length - 1
  let idx = -1
  while (lo <= hi) {
    const mid = (lo + hi) >> 1
    if (times[mid] <= t) {
      idx = mid
      lo = mid + 1
    } else {
      hi = mid - 1
    }
  }
  return idx === -1 ? 1 : cum[idx]
}

/**
 * Simula aportes periódicos (DCA) em um instrumento de renda fixa.
 * Cada aporte rende pela taxa acumulada da data do aporte até o fim.
 *
 * @param {Object} params
 * @param {Array<{time:number, rate:number}>} params.entries  taxas (asc)
 * @param {Date[]} params.purchaseDates  mesmas datas do DCA em cripto
 * @param {number} params.amount  valor por aporte
 * @returns {{ totalInvested:number, currentValue:number, returnAbs:number, returnPct:number }}
 */
export function simulateRendaFixa({ entries, purchaseDates, amount }) {
  if (!entries || entries.length === 0) {
    throw new Error('Sem dados de renda fixa para simular.')
  }
  const { times, cum, endFactor } = cumulativeFactors(entries)

  let totalInvested = 0
  let currentValue = 0
  for (const date of purchaseDates) {
    const f = factorUpTo(times, cum, date.getTime())
    totalInvested += amount
    currentValue += amount * (endFactor / f)
  }

  const returnAbs = currentValue - totalInvested
  const returnPct = totalInvested > 0 ? (returnAbs / totalInvested) * 100 : 0
  return { totalInvested, currentValue, returnAbs, returnPct }
}
