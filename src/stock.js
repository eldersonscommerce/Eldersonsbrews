import { useEffect, useState } from 'react'

export function stockKey(productId, packId) {
  return `${productId}/${packId}`
}

export function useStoreStock() {
  const [stock, setStock] = useState({ counts: null, status: 'loading' })

  useEffect(() => {
    let controller
    async function refresh() {
      if (document.hidden) return
      controller?.abort()
      controller = new AbortController()
      const { signal } = controller
      try {
        const response = await fetch('/api/availability', { signal })
        if (!response.ok) throw new Error('Availability unavailable')
        const packs = await response.json()
        const counts = new Map(packs.map(pack => [stockKey(pack.product_id, pack.pack_id), pack.in_stock]))
        if (!signal.aborted) setStock({ counts, status: 'ready' })
      } catch {
        if (!signal.aborted) setStock({ counts: null, status: 'error' })
      }
    }
    refresh()
    const timer = window.setInterval(refresh, 30000)
    window.addEventListener('focus', refresh)
    document.addEventListener('visibilitychange', refresh)
    return () => {
      controller?.abort()
      window.clearInterval(timer)
      window.removeEventListener('focus', refresh)
      document.removeEventListener('visibilitychange', refresh)
    }
  }, [])

  return stock
}
