import { PiggyBank, Sparkles, ArrowRight } from 'lucide-react'
import { formatCurrency, formatPercent } from '../utils/formatters'

/**
 * Card comparativo: DCA vs. guardar o mesmo valor em dólar (sem rendimento).
 */
export default function ComparisonCard({ result }) {
  if (!result) return null

  const currency = result.config?.currency || 'usd'
  const cashWord = currency === 'brl' ? 'real' : 'dólar'

  const { totalInvested, currentValue } = result
  // Guardar em caixa sem rendimento = exatamente o total investido.
  const savings = totalInvested
  const diffAbs = currentValue - savings
  const diffPct = (diffAbs / savings) * 100
  const better = diffAbs >= 0

  return (
    <div className="card comparison-card">
      <h2 className="section-title">
        <Sparkles size={18} className="accent-icon" /> DCA vs. guardar em {cashWord}
      </h2>
      <p className="section-subtitle">
        Se você simplesmente guardasse o mesmo dinheiro embaixo do colchão (sem
        rendimento), teria apenas o valor aportado.
      </p>

      <div className="comparison-card__bars">
        <div className="comparison-bar">
          <div className="comparison-bar__head">
            <span>
              <PiggyBank size={15} /> Guardado em {cashWord}
            </span>
            <span className="mono">{formatCurrency(savings, currency)}</span>
          </div>
          <div className="comparison-bar__track">
            <div
              className="comparison-bar__fill comparison-bar__fill--savings"
              style={{ width: `${barWidth(savings, currentValue)}%` }}
            />
          </div>
        </div>

        <div className="comparison-bar">
          <div className="comparison-bar__head">
            <span>
              <Sparkles size={15} className="accent-icon" /> Estratégia DCA
            </span>
            <span className="mono accent">{formatCurrency(currentValue, currency)}</span>
          </div>
          <div className="comparison-bar__track">
            <div
              className="comparison-bar__fill comparison-bar__fill--dca"
              style={{ width: `${barWidth(currentValue, currentValue)}%` }}
            />
          </div>
        </div>
      </div>

      <div className={`comparison-card__verdict ${better ? 'pos' : 'neg'}`}>
        <ArrowRight size={16} />
        <span>
          O DCA te deixou{' '}
          <strong className="mono">{formatCurrency(Math.abs(diffAbs), currency)}</strong>{' '}
          {better ? 'à frente' : 'atrás'} ({' '}
          <strong className="mono">{formatPercent(diffPct)}</strong> )
        </span>
      </div>
    </div>
  )
}

function barWidth(value, max) {
  if (!max || max <= 0) return 0
  return Math.max(6, Math.min(100, (value / max) * 100))
}
