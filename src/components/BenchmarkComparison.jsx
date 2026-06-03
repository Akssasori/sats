import { Bitcoin, Landmark, Banknote, PiggyBank, Trophy } from 'lucide-react'
import { formatCurrency, formatPercent } from '../utils/formatters'

/**
 * Compara o DCA em cripto com os benchmarks brasileiros (Ibovespa, CDI, Poupança).
 * Renderizado apenas em modo BRL, quando há `result.benchmarks`.
 *
 * Todas as estratégias usam exatamente os mesmos aportes (mesmas datas e valor),
 * então a comparação é justa: muda só o ativo onde o dinheiro foi alocado.
 */
export default function BenchmarkComparison({ result }) {
  const benchmarks = result?.benchmarks
  if (!benchmarks) return null

  const currency = result.config?.currency || 'brl'
  const coinName = result.config?.coin === 'ethereum' ? 'Ethereum' : 'Bitcoin'

  // Monta as estratégias disponíveis (descarta benchmarks que falharam).
  const strategies = [
    {
      key: 'cripto',
      label: `${coinName} (DCA)`,
      icon: <Bitcoin size={15} />,
      value: result.currentValue,
      pct: result.returnPct,
      accent: true,
    },
    benchmarks.b3 && {
      key: 'b3',
      label: 'Ibovespa (B3)',
      icon: <Landmark size={15} />,
      value: benchmarks.b3.currentValue,
      pct: benchmarks.b3.returnPct,
    },
    benchmarks.cdi && {
      key: 'cdi',
      label: 'CDI (renda fixa)',
      icon: <Banknote size={15} />,
      value: benchmarks.cdi.currentValue,
      pct: benchmarks.cdi.returnPct,
    },
    benchmarks.poupanca && {
      key: 'poupanca',
      label: 'Poupança',
      icon: <PiggyBank size={15} />,
      value: benchmarks.poupanca.currentValue,
      pct: benchmarks.poupanca.returnPct,
    },
  ].filter(Boolean)

  // Se nenhum benchmark carregou, avisa de forma discreta.
  if (strategies.length <= 1) {
    return (
      <div className="card comparison-card">
        <h2 className="section-title">
          <Trophy size={18} className="accent-icon" /> Cripto vs. B3 e renda fixa
        </h2>
        <p className="section-subtitle">
          Não foi possível carregar os dados de benchmark (B3/Banco Central) agora.
          Tente novamente em alguns instantes.
        </p>
      </div>
    )
  }

  const max = Math.max(...strategies.map((s) => s.value))
  const totalInvested = result.totalInvested

  // Ranking para destacar o vencedor.
  const winner = strategies.reduce((a, b) => (b.value > a.value ? b : a))

  return (
    <div className="card comparison-card">
      <h2 className="section-title">
        <Trophy size={18} className="accent-icon" /> Cripto vs. B3 e renda fixa
      </h2>
      <p className="section-subtitle">
        Os mesmos aportes — {formatCurrency(totalInvested, currency)} em{' '}
        {result.purchaseCount} compras — aplicados em cada estratégia, nas mesmas
        datas. Quanto você teria hoje em cada uma:
      </p>

      <div className="comparison-card__bars benchmark-bars">
        {strategies.map((s) => {
          const positive = s.pct >= 0
          return (
            <div className="comparison-bar" key={s.key}>
              <div className="comparison-bar__head">
                <span>
                  <span className={s.accent ? 'accent-icon' : ''}>{s.icon}</span>{' '}
                  {s.label}
                  {s.key === winner.key && (
                    <Trophy size={13} className="benchmark-trophy" />
                  )}
                </span>
                <span className="benchmark-bar__values">
                  <span className="mono">{formatCurrency(s.value, currency)}</span>
                  <span className={`mono benchmark-pct ${positive ? 'pos' : 'neg'}`}>
                    {formatPercent(s.pct)}
                  </span>
                </span>
              </div>
              <div className="comparison-bar__track">
                <div
                  className={`comparison-bar__fill ${
                    s.accent
                      ? 'comparison-bar__fill--dca'
                      : 'comparison-bar__fill--benchmark'
                  }`}
                  style={{ width: `${barWidth(s.value, max)}%` }}
                />
              </div>
            </div>
          )
        })}
      </div>

      <p className="benchmark-note">
        Ibovespa via B3 (Yahoo Finance). CDI e Poupança via Banco Central (séries
        SGS 12 e 195). Rentabilidade passada não garante retorno futuro.
      </p>
    </div>
  )
}

function barWidth(value, max) {
  if (!max || max <= 0) return 0
  return Math.max(6, Math.min(100, (value / max) * 100))
}
