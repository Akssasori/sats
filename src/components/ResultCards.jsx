import { useEffect, useRef, useState } from 'react'
import {
  Wallet,
  TrendingUp,
  Coins,
  Rocket,
  CalendarCheck,
  Receipt,
} from 'lucide-react'
import { formatCurrency, formatCrypto, formatPercent } from '../utils/formatters'

/**
 * Hook de count-up: anima de 0 até `target` ao montar / quando target muda.
 */
function useCountUp(target, duration = 900) {
  const [value, setValue] = useState(0)
  const rafRef = useRef()

  useEffect(() => {
    if (target === null || target === undefined || Number.isNaN(target)) return
    const start = performance.now()

    function tick(now) {
      const elapsed = now - start
      const t = Math.min(elapsed / duration, 1)
      // easeOutCubic
      const eased = 1 - Math.pow(1 - t, 3)
      setValue(target * eased)
      if (t < 1) rafRef.current = requestAnimationFrame(tick)
    }

    rafRef.current = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(rafRef.current)
  }, [target, duration])

  return value
}

function MetricCard({ icon, label, children, accent, delay = 0 }) {
  return (
    <div
      className={`card metric-card ${accent ? `metric-card--${accent}` : ''}`}
      style={{ animationDelay: `${delay}ms` }}
    >
      <div className="metric-card__head">
        <span className="metric-card__icon">{icon}</span>
        <span className="metric-card__label">{label}</span>
      </div>
      <div className="metric-card__value mono">{children}</div>
    </div>
  )
}

function SkeletonCard({ delay = 0 }) {
  return (
    <div
      className="card metric-card metric-card--skeleton"
      style={{ animationDelay: `${delay}ms` }}
    >
      <div className="skeleton skeleton--line skeleton--short" />
      <div className="skeleton skeleton--line skeleton--long" />
    </div>
  )
}

/**
 * Conteúdo (renderizado só quando há resultado) — concentra os hooks de count-up.
 */
function ResultContent({ result }) {
  const positive = result.returnAbs >= 0
  const coinSymbol = result.config?.coin === 'ethereum' ? 'ETH' : 'BTC'
  const currency = result.config?.currency || 'usd'

  const invested = useCountUp(result.totalInvested)
  const current = useCountUp(result.currentValue)
  const coin = useCountUp(result.totalCoin)
  const retAbs = useCountUp(result.returnAbs)
  const retPct = useCountUp(result.returnPct)
  const avg = useCountUp(result.averagePrice)

  return (
    <section className="result-grid">
      <MetricCard icon={<Wallet size={18} />} label="💰 Total Investido" delay={0}>
        {formatCurrency(invested, currency)}
      </MetricCard>

      <MetricCard icon={<TrendingUp size={18} />} label="📈 Valor Atual da Carteira" delay={60}>
        {formatCurrency(current, currency)}
      </MetricCard>

      <MetricCard icon={<Coins size={18} />} label={`₿ ${coinSymbol} Acumulado`} delay={120}>
        {formatCrypto(coin)} <span className="metric-card__unit">{coinSymbol}</span>
      </MetricCard>

      <MetricCard
        icon={<Rocket size={18} />}
        label="🚀 Retorno Total"
        accent={positive ? 'positive' : 'negative'}
        delay={180}
      >
        <span className={positive ? 'pos' : 'neg'}>{formatPercent(retPct)}</span>
        <span className="metric-card__sub">{formatCurrency(retAbs, currency)}</span>
      </MetricCard>

      <MetricCard icon={<CalendarCheck size={18} />} label="📅 Compras Realizadas" delay={240}>
        {result.purchaseCount}
      </MetricCard>

      <MetricCard icon={<Receipt size={18} />} label="💵 Preço Médio de Compra" delay={300}>
        {formatCurrency(avg, currency)}
      </MetricCard>
    </section>
  )
}

/**
 * Grade de cards de resultado da simulação. Mostra skeletons enquanto carrega.
 */
export default function ResultCards({ result, loading }) {
  if (loading) {
    return (
      <section className="result-grid" aria-busy="true">
        {Array.from({ length: 6 }).map((_, i) => (
          <SkeletonCard key={i} delay={i * 60} />
        ))}
      </section>
    )
  }

  if (!result) return null

  return <ResultContent result={result} />
}
