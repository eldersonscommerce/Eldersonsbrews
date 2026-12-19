const checkoutUrl = 'https://checkout.razorpay.com/v1/checkout.js'
const storageKey = 'eldersons-razorpay-checkout'
let checkoutScript

export function checkoutKey() {
  const bytes = crypto.getRandomValues(new Uint8Array(16))
  bytes[6] = (bytes[6] & 15) | 64
  bytes[8] = (bytes[8] & 63) | 128
  const hex = Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join('')
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`
}

export function loadPaymentSession() {
  try {
    return JSON.parse(sessionStorage.getItem(storageKey))
  } catch {
    return null
  }
}

export function savePaymentSession(session) {
  try {
    if (session) sessionStorage.setItem(storageKey, JSON.stringify(session))
    else sessionStorage.removeItem(storageKey)
  } catch {
    // The checkout can still run when storage is unavailable.
  }
}

export async function paymentRequest(path, key, body) {
  const headers = { 'Idempotency-Key': key }
  if (body) headers['Content-Type'] = 'application/json'
  const response = await fetch(`/api/payments/razorpay/${path}`, {
    method: body ? 'POST' : 'GET',
    headers,
    cache: 'no-store',
    body: body ? JSON.stringify(body) : undefined,
  })
  const result = await response.json().catch(() => null)
  if (!response.ok || !result) {
    throw new Error(typeof result?.detail === 'string' ? result.detail : 'Payment is unavailable. Please try again.')
  }
  return result
}

export function loadRazorpay() {
  if (window.Razorpay) return Promise.resolve(window.Razorpay)
  if (!checkoutScript) {
    checkoutScript = new Promise((resolve, reject) => {
      const script = document.createElement('script')
      script.src = checkoutUrl
      script.async = true
      script.onload = () => window.Razorpay ? resolve(window.Razorpay) : reject(new Error('Razorpay Checkout could not load.'))
      script.onerror = () => {
        script.remove()
        reject(new Error('Razorpay Checkout could not load.'))
      }
      document.head.append(script)
    }).catch(error => {
      checkoutScript = undefined
      throw error
    })
  }
  return checkoutScript
}
