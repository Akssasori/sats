import { useEffect, useRef, useState } from 'react'
import { AlertTriangle } from 'lucide-react'
import Header from './components/Header'
import ConfigForm from './components/ConfigForm'
import ResultCards from './components/ResultCards'
import EvolutionChart from './components/EvolutionChart'
import ComparisonCard from './components/ComparisonCard'
import BenchmarkComparison from './components/BenchmarkComparison'
import ShareButton from './components/ShareButton'
import { useDCACalculator } from './hooks/useDCACalculator'

const DEFAULT_CONFIG = {
  coin: 'bitcoin',
  currency: 'brl',
  amount: '100',
  frequency: 'monthly',
  start: '2020-01-01',
}

const VALID_COINS = ['bitcoin', 'ethereum']
const VALID_CURRENCIES = ['usd', 'brl']
const VALID_FREQ = ['daily', 'weekly', 'monthly']

/**
 * Lê os parâmetros da URL e devolve uma config válida (ou null se não houver).
 */
function readConfigFromUrl() {
  const p = new URLSearchParams(window.location.search)
  if (!p.has('coin') && !p.has('amount') && !p.has('start')) return null

  const coin = p.get('coin')
  const currency = p.get('currency')
  const frequency = p.get('frequency')
  const amount = p.get('amount')
  const start = p.get('start')

  return {
    coin: VALID_COINS.includes(coin) ? coin : DEFAULT_CONFIG.coin,
    currency: VALID_CURRENCIES.includes(currency) ? currency : DEFAULT_CONFIG.currency,
    amount: amount && Number(amount) > 0 ? amount : DEFAULT_CONFIG.amount,
    frequency: VALID_FREQ.includes(frequency) ? frequency : DEFAULT_CONFIG.frequency,
    start: start || DEFAULT_CONFIG.start,
  }
}

export default function App() {
  const urlConfig = useRef(readConfigFromUrl())
  const [config, setConfig] = useState(urlConfig.current || DEFAULT_CONFIG)
  const { loading, error, result, calculate } = useDCACalculator()
  const resultsRef = useRef(null)
  const didAutoRun = useRef(false)

  function handleChange(patch) {
    setConfig((prev) => ({ ...prev, ...patch }))
  }

  async function handleSubmit() {
    try {
      await calculate(config)
      // rola suavemente até os resultados após o cálculo
      setTimeout(() => {
        resultsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
      }, 100)
    } catch {
      // erro já tratado pelo hook
    }
  }

  // Auto-cálculo quando a página carrega com parâmetros na URL.
  useEffect(() => {
    if (urlConfig.current && !didAutoRun.current) {
      didAutoRun.current = true
      calculate(urlConfig.current).catch(() => {})
    }
  }, [calculate])

  return (
    <div className="app">
      <div className="app__bg" aria-hidden="true" />

      <main className="container">
        <Header />

        <ConfigForm
          value={config}
          onChange={handleChange}
          onSubmit={handleSubmit}
          loading={loading}
        />

        {error && (
          <div className="card alert" role="alert">
            <AlertTriangle size={20} />
            <div>
              <strong>Ops!</strong>
              <p>{error}</p>
            </div>
          </div>
        )}

        <div ref={resultsRef}>
          {(loading || result) && (
            <>
              <ResultCards result={result} loading={loading} />

              {result && !loading && (
                <>
                  <div className="results-actions">
                    <ShareButton config={result.config} />
                  </div>
                  <EvolutionChart result={result} />
                  {result.config.currency === 'brl' && (
                    <BenchmarkComparison result={result} />
                  )}
                  <ComparisonCard result={result} />
                </>
              )}
            </>
          )}
        </div>

        <footer className="footer">
          <p>
            StackSats · cripto por{' '}
            <a href="https://www.coingecko.com" target="_blank" rel="noreferrer">
              CoinGecko
            </a>
            /
            <a href="https://www.cryptocompare.com" target="_blank" rel="noreferrer">
              CryptoCompare
            </a>
            , Ibovespa por{' '}
            <a href="https://finance.yahoo.com" target="_blank" rel="noreferrer">
              Yahoo Finance
            </a>
            , CDI/Poupança pelo{' '}
            <a href="https://www.bcb.gov.br" target="_blank" rel="noreferrer">
              Banco Central
            </a>
            . Ferramenta educacional — não é recomendação de investimento.
          </p>
        </footer>
      </main>
    </div>
  )
}
