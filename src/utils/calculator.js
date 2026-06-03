// Simulação pura de DCA (Dollar Cost Averaging) — sem dependência de API.
// Recebe os preços históricos já carregados e devolve o resultado da simulação.

const MS_PER_DAY = 24 * 60 * 60 * 1000

/**
 * Gera a lista de datas de compra entre `start` e `end` conforme a frequência.
 * @param {Date} start
 * @param {Date} end
 * @param {'daily'|'weekly'|'monthly'} frequency
 * @returns {Date[]}
 */
export function generatePurchaseDates(start, end, frequency) {
  const dates = []
  const cursor = new Date(start.getTime())

  while (cursor.getTime() <= end.getTime()) {
    dates.push(new Date(cursor.getTime()))

    if (frequency === 'daily') {
      cursor.setDate(cursor.getDate() + 1)
    } else if (frequency === 'weekly') {
      cursor.setDate(cursor.getDate() + 7)
    } else {
      // monthly
      cursor.setMonth(cursor.getMonth() + 1)
    }
  }

  return dates
}

/**
 * Encontra o preço mais próximo de uma data alvo dentro de uma série ordenada.
 * @param {Array<{ time: number, price: number }>} prices  série ordenada por tempo (asc)
 * @param {number} targetTime  timestamp (ms)
 * @param {number} [toleranceDays=4] janela máxima de busca
 * @returns {number|null}
 */
export function findPriceAt(prices, targetTime, toleranceDays = 4) {
  if (!prices || prices.length === 0) return null

  // Busca binária pelo ponto mais próximo.
  let lo = 0
  let hi = prices.length - 1
  let best = null
  let bestDiff = Infinity

  while (lo <= hi) {
    const mid = (lo + hi) >> 1
    const diff = prices[mid].time - targetTime

    if (Math.abs(diff) < bestDiff) {
      bestDiff = Math.abs(diff)
      best = prices[mid]
    }

    if (diff === 0) break
    if (diff < 0) lo = mid + 1
    else hi = mid - 1
  }

  if (!best) return null
  if (bestDiff > toleranceDays * MS_PER_DAY) return null
  return best.price
}

/**
 * Executa a simulação de DCA.
 *
 * @param {Object} params
 * @param {Array<{ time: number, price: number }>} params.prices  série histórica (asc)
 * @param {Date} params.startDate
 * @param {number} params.amount  valor investido por período (USD)
 * @param {'daily'|'weekly'|'monthly'} params.frequency
 * @param {Date[]} [params.dates]  datas de aporte explícitas (override). Quando
 *   informado, ignora `frequency` para gerar as datas — útil para comparar
 *   estratégias diferentes (cripto vs Ibovespa) usando exatamente os mesmos aportes.
 * @returns {{
 *   totalInvested: number,
 *   totalCoin: number,
 *   currentValue: number,
 *   currentPrice: number,
 *   returnPct: number,
 *   returnAbs: number,
 *   purchaseCount: number,
 *   averagePrice: number,
 *   series: Array<{ time: number, invested: number, value: number }>,
 * }}
 */
export function simulateDCA({ prices, startDate, amount, frequency, dates }) {
  if (!prices || prices.length === 0) {
    throw new Error('Sem dados de preço para simular.')
  }

  const sorted = [...prices].sort((a, b) => a.time - b.time)
  const currentPrice = sorted[sorted.length - 1].price
  const endTime = sorted[sorted.length - 1].time
  const endDate = new Date(endTime)

  // Usa datas explícitas (override) ou gera a partir da frequência.
  const purchaseDates = dates && dates.length
    ? dates
    : generatePurchaseDates(startDate, endDate, frequency)

  let totalInvested = 0
  let totalCoin = 0
  let purchaseCount = 0
  const series = []

  for (const date of purchaseDates) {
    const price = findPriceAt(sorted, date.getTime())
    if (price === null || price <= 0) continue

    const coinBought = amount / price
    totalCoin += coinBought
    totalInvested += amount
    purchaseCount += 1

    series.push({
      time: date.getTime(),
      invested: totalInvested,
      // valor da carteira na data da compra, considerando o preço daquele dia
      value: totalCoin * price,
    })
  }

  if (purchaseCount === 0) {
    throw new Error('Nenhuma compra pôde ser simulada no período escolhido.')
  }

  const currentValue = totalCoin * currentPrice
  const returnAbs = currentValue - totalInvested
  const returnPct = (returnAbs / totalInvested) * 100
  const averagePrice = totalInvested / totalCoin

  // Garante que o último ponto da série reflita o valor atual da carteira.
  series.push({
    time: endTime,
    invested: totalInvested,
    value: currentValue,
  })

  return {
    totalInvested,
    totalCoin,
    currentValue,
    currentPrice,
    returnPct,
    returnAbs,
    purchaseCount,
    averagePrice,
    series,
  }
}
