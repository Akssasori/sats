import { useState } from 'react'
import { Share2, Check } from 'lucide-react'

/**
 * Botão que monta uma URL com os parâmetros da simulação e copia para a área
 * de transferência (com fallback para Web Share API em mobile).
 */
export default function ShareButton({ config }) {
  const [copied, setCopied] = useState(false)

  function buildUrl() {
    const params = new URLSearchParams({
      coin: config.coin,
      currency: config.currency || 'usd',
      amount: String(config.amount),
      frequency: config.frequency,
      start: config.start,
    })
    return `${window.location.origin}${window.location.pathname}?${params.toString()}`
  }

  async function handleShare() {
    const url = buildUrl()

    // Em mobile, tenta a Web Share API nativa.
    if (navigator.share) {
      try {
        await navigator.share({
          title: 'StackSats — minha simulação de DCA',
          text: 'Veja quanto eu teria acumulado com DCA em cripto:',
          url,
        })
        return
      } catch {
        // usuário cancelou — segue para o fallback de copiar
      }
    }

    try {
      await navigator.clipboard.writeText(url)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      // fallback final: prompt
      window.prompt('Copie o link da sua simulação:', url)
    }
  }

  return (
    <button type="button" className="btn btn--ghost" onClick={handleShare}>
      {copied ? (
        <>
          <Check size={16} /> Link copiado!
        </>
      ) : (
        <>
          <Share2 size={16} /> Compartilhar
        </>
      )}
    </button>
  )
}
