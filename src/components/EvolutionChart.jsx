import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from 'recharts'
import { formatCurrency, formatDate, formatDateShort } from '../utils/formatters'

/**
 * Tooltip customizado dark.
 */
function CustomTooltip({ active, payload, label }) {
  if (!active || !payload || payload.length === 0) return null

  const value = payload.find((p) => p.dataKey === 'value')?.value
  const invested = payload.find((p) => p.dataKey === 'invested')?.value

  return (
    <div className="chart-tooltip">
      <p className="chart-tooltip__date">{formatDate(label)}</p>
      <p className="chart-tooltip__row">
        <span className="dot dot--wallet" /> Carteira
        <strong className="mono">{formatCurrency(value)}</strong>
      </p>
      <p className="chart-tooltip__row">
        <span className="dot dot--invested" /> Investido
        <strong className="mono">{formatCurrency(invested)}</strong>
      </p>
    </div>
  )
}

function compactUSD(v) {
  if (v >= 1_000_000) return `$${(v / 1_000_000).toFixed(1)}M`
  if (v >= 1_000) return `$${(v / 1_000).toFixed(0)}k`
  return `$${v.toFixed(0)}`
}

/**
 * Gráfico de evolução da carteira vs. total investido.
 */
export default function EvolutionChart({ result }) {
  if (!result || !result.series || result.series.length === 0) return null

  const data = result.series

  return (
    <div className="card chart-card">
      <div className="chart-card__head">
        <h2 className="section-title">Evolução da carteira</h2>
        <p className="section-subtitle">
          Valor acumulado ao longo do tempo comparado ao total aportado.
        </p>
      </div>

      <div className="chart-card__body">
        <ResponsiveContainer width="100%" height={340}>
          <AreaChart data={data} margin={{ top: 10, right: 8, left: 0, bottom: 0 }}>
            <defs>
              <linearGradient id="walletGradient" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#f7931a" stopOpacity={0.45} />
                <stop offset="100%" stopColor="#f7931a" stopOpacity={0} />
              </linearGradient>
            </defs>

            <CartesianGrid stroke="#222" strokeDasharray="3 3" vertical={false} />

            <XAxis
              dataKey="time"
              tickFormatter={formatDateShort}
              tick={{ fill: '#777', fontSize: 11, fontFamily: 'JetBrains Mono' }}
              axisLine={{ stroke: '#2a2a2a' }}
              tickLine={false}
              minTickGap={40}
            />
            <YAxis
              tickFormatter={compactUSD}
              tick={{ fill: '#777', fontSize: 11, fontFamily: 'JetBrains Mono' }}
              axisLine={false}
              tickLine={false}
              width={56}
            />

            <Tooltip content={<CustomTooltip />} />
            <Legend
              verticalAlign="top"
              height={32}
              iconType="plainline"
              wrapperStyle={{ fontSize: 12, color: '#aaa' }}
            />

            <Area
              type="monotone"
              dataKey="value"
              name="Valor da Carteira"
              stroke="#f7931a"
              strokeWidth={2.5}
              fill="url(#walletGradient)"
              activeDot={{ r: 4, fill: '#f7931a', stroke: '#0a0a0a', strokeWidth: 2 }}
            />
            <Area
              type="monotone"
              dataKey="invested"
              name="Total Investido"
              stroke="#e8e8e8"
              strokeWidth={1.5}
              strokeDasharray="5 4"
              fill="none"
              dot={false}
              activeDot={{ r: 3, fill: '#e8e8e8' }}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </div>
  )
}
