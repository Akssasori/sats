import { Bitcoin } from 'lucide-react'

/**
 * Spinner com o símbolo do Bitcoin girando, usado no botão e em estados de carga.
 */
export default function LoadingSpinner({ size = 18, label }) {
  return (
    <span className="spinner" role="status" aria-live="polite">
      <Bitcoin size={size} className="spinner__icon" />
      {label && <span className="spinner__label">{label}</span>}
    </span>
  )
}
