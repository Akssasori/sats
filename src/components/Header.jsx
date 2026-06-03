import { Bitcoin, TrendingUp } from 'lucide-react'

/**
 * Cabeçalho com logo e subtítulo da aplicação.
 */
export default function Header() {
  return (
    <header className="header">
      <div className="header__brand">
        <span className="header__logo">
          <Bitcoin size={28} strokeWidth={2.5} />
        </span>
        <div>
          <h1 className="header__title">
            Stack<span className="accent">Sats</span>
          </h1>
          <p className="header__tagline">
            <TrendingUp size={13} />
            Calculadora de DCA para cripto
          </p>
        </div>
      </div>
      <p className="header__intro">
        Descubra quanto você teria hoje investindo <strong>aos poucos</strong> em
        Bitcoin ou Ethereum. Simule a estratégia de{' '}
        <em>Dollar Cost Averaging</em> com dados históricos reais.
      </p>
    </header>
  )
}
