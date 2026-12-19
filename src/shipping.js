export async function getShippingQuote(value) {
  const pin = value.trim()
  if (!/^[1-9][0-9]{5}$/.test(pin)) throw new Error('Enter a six-digit Indian PIN code.')

  try {
    const response = await fetch(`/api/shipping/quote?postal_code=${encodeURIComponent(pin)}`, { cache: 'no-store' })
    if (!response.ok) throw new Error('Invalid shipping response')
    const quote = await response.json()
    return { pin: quote.postal_code, area: quote.area, fee: quote.fee_paise / 100 }
  } catch {
    throw new Error('Could not check shipping. Please try again.')
  }
}
