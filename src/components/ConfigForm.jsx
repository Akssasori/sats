import { useState } from 'react'
import { Bitcoin, Calculator, Calendar, DollarSign, Repeat, Coins } from 'lucide-react'
import LoadingSpinner from './LoadingSpinner'

const COINS = [
  { value: 'bitcoin', label: 'Bitcoin (BTC)', symbol: '₿', color: '#f7931a' },
  { value: 'ethereum', label: 'Ethereum (ETH)', symbol: 'Ξ', color: '#8a92b2' },
]

const CURRENCIES = [
  { value: 'usd', label: 'Dólar (US$)', symbol: '$' },
  { value: 'brl', label: 'Real (R$)', symbol: 'R$' },
]

const FREQUENCIES = [
  { value: 'daily', label: 'Diária' },
  { value: 'weekly', label: 'Semanal' },
  { value: 'monthly', label: 'Mensal' },
]

const MIN_DATE = '2015-01-01'

/**
 * Formulário de configuração da simulação de DCA.
 *
 * @param {Object} props
 * @param {Object} props.value  estado controlado do formulário
 * @param {Function} props.onChange  (patch) => void
 * @param {Function} props.onSubmit  () => void
 * @param {boolean} props.loading
 */
export default function ConfigForm({ value, onChange, onSubmit, loading }) {
  const [errors, setErrors] = useState({})

  const today = new Date().toISOString().slice(0, 10)
  const selectedCoin = COINS.find((c) => c.value === value.coin) || COINS[0]
  const selectedCurrency =
    CURRENCIES.find((c) => c.value === value.currency) || CURRENCIES[0]

  function validate() {
    const next = {}
    if (!value.amount || Number(value.amount) <= 0) {
      next.amount = 'Informe um valor maior que zero.'
    }
    if (!value.start) {
      next.start = 'Escolha uma data de início.'
    } else if (value.start < MIN_DATE) {
      next.start = `A data mínima é ${MIN_DATE}.`
    } else if (value.start > today) {
      next.start = 'A data não pode ser no futuro.'
    }
    setErrors(next)
    return Object.keys(next).length === 0
  }

  function handleSubmit(e) {
    e.preventDefault()
    if (validate()) onSubmit()
  }

  return (
    <form className="card config-form" onSubmit={handleSubmit} noValidate>
      <div className="config-form__grid">
        {/* Criptomoeda */}
        <div className="field">
          <label className="field__label" htmlFor="coin">
            <Bitcoin size={14} /> Criptomoeda
          </label>
          <div className="select-wrap" data-symbol={selectedCoin.symbol}>
            <select
              id="coin"
              className="control"
              value={value.coin}
              onChange={(e) => onChange({ coin: e.target.value })}
              disabled={loading}
            >
              {COINS.map((c) => (
                <option key={c.value} value={c.value}>
                  {c.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Moeda de exibição (USD / BRL) */}
        <div className="field">
          <label className="field__label" htmlFor="currency">
            <Coins size={14} /> Moeda
          </label>
          <div className="select-wrap" data-symbol={selectedCurrency.symbol}>
            <select
              id="currency"
              className="control"
              value={value.currency}
              onChange={(e) => onChange({ currency: e.target.value })}
              disabled={loading}
            >
              {CURRENCIES.map((c) => (
                <option key={c.value} value={c.value}>
                  {c.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Valor por período */}
        <div className="field">
          <label className="field__label" htmlFor="amount">
            <DollarSign size={14} /> Valor por período ({selectedCurrency.value.toUpperCase()})
          </label>
          <div className="input-wrap" data-prefix={selectedCurrency.symbol}>
            <input
              id="amount"
              className="control control--prefixed"
              type="number"
              inputMode="decimal"
              min="1"
              step="1"
              placeholder="100"
              value={value.amount}
              onChange={(e) => onChange({ amount: e.target.value })}
              disabled={loading}
            />
          </div>
          {errors.amount && <span className="field__error">{errors.amount}</span>}
        </div>

        {/* Frequência */}
        <div className="field">
          <label className="field__label" htmlFor="frequency">
            <Repeat size={14} /> Frequência
          </label>
          <div className="select-wrap">
            <select
              id="frequency"
              className="control"
              value={value.frequency}
              onChange={(e) => onChange({ frequency: e.target.value })}
              disabled={loading}
            >
              {FREQUENCIES.map((f) => (
                <option key={f.value} value={f.value}>
                  {f.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Data de início */}
        <div className="field">
          <label className="field__label" htmlFor="start">
            <Calendar size={14} /> Data de início
          </label>
          <input
            id="start"
            className="control"
            type="date"
            min={MIN_DATE}
            max={today}
            value={value.start}
            onChange={(e) => onChange({ start: e.target.value })}
            disabled={loading}
          />
          {errors.start && <span className="field__error">{errors.start}</span>}
        </div>
      </div>

      <button type="submit" className="btn btn--primary" disabled={loading}>
        {loading ? (
          <LoadingSpinner label="Calculando..." />
        ) : (
          <>
            <Calculator size={18} /> Calcular
          </>
        )}
      </button>
    </form>
  )
}

export { COINS, CURRENCIES, FREQUENCIES, MIN_DATE }
