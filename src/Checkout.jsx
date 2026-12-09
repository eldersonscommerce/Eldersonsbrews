import React, { useEffect, useRef, useState } from 'react'
import { getShippingQuote } from './shipping'

const rupees = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 0,
})

function ConfirmationPreview({ dialogRef }) {
  return (
    <dialog ref={dialogRef} className="checkout-confirmation" aria-labelledby="confirmation-title">
      <div className="checkout-confirmation__art" aria-hidden="true">
        <svg viewBox="0 0 64 64" fill="none">
          <path d="m19 32 9 9 17-18" />
        </svg>
        {Array.from({ length: 12 }, (_, index) => (
          <span key={index} style={{ '--confetti-angle': `${index * 30}deg` }} />
        ))}
      </div>
      <p className="checkout-confirmation__label">Confirmation preview</p>
      <h2 id="confirmation-title">Order placed!</h2>
      <p>This is a preview. No order was created and no payment was taken.</p>
      <form method="dialog">
        <button className="checkout__button" autoFocus>Back to checkout</button>
      </form>
    </dialog>
  )
}

export default function Checkout({ lines, editCart }) {
  const preview = useRef(null)
  const shippingDialog = useRef(null)
  const [pin, setPin] = useState('')
  const [quote, setQuote] = useState(null)
  const [shippingMessage, setShippingMessage] = useState('')
  const hasItems = lines.length > 0
  const subtotal = lines.reduce((sum, { pack, quantity }) => sum + pack.price * quantity, 0)

  useEffect(() => {
    if (hasItems && !shippingDialog.current.open) shippingDialog.current.showModal()
  }, [hasItems])

  function calculateShipping(event) {
    event.preventDefault()
    const result = getShippingQuote(pin)
    setQuote(result)
    if (!result) {
      setShippingMessage('Shipping rates are not set for this PIN code yet.')
      return
    }
    setShippingMessage('')
    shippingDialog.current.close()
  }

  function showConfirmation(event) {
    event.preventDefault()
    if (!quote) {
      shippingDialog.current.showModal()
      return
    }
    preview.current.showModal()
  }

  return (
    <main className="checkout">
      <header className="checkout__header">
        <div className="checkout__container checkout__bar">
          <a href="/" className="checkout__brand">
            <img src="/es-monogram.png" alt="Eldersons™ Brews" width="44" height="44" />
          </a>
          <a href="/" className="checkout__back">← Back to shop</a>
        </div>
      </header>

      <div className="checkout__container checkout__body">
        <h1>Checkout</h1>
        {hasItems ? (
          <form className="checkout__layout" onSubmit={showConfirmation}>
            <div className="checkout__details">
              <section className="checkout__card" aria-labelledby="checkout-contact">
                <h2 id="checkout-contact">Contact details</h2>
                <div className="checkout__fields">
                  <label className="checkout__full">
                    <span>Full name <span className="checkout__required-mark" aria-hidden="true">*</span></span>
                    <input name="name" autoComplete="name" required pattern=".*\S.*" />
                  </label>
                  <label>Email address
                    <input name="email" type="email" autoComplete="email" required />
                  </label>
                  <label>
                    <span>Mobile number <span className="checkout__required-mark" aria-hidden="true">*</span></span>
                    <input name="phone" type="tel" autoComplete="tel" pattern="[+]?[0-9]{10,15}" title="Enter 10 to 15 digits, with an optional + country code." required />
                  </label>
                </div>
              </section>
              <section className="checkout__card" aria-labelledby="checkout-address">
                <h2 id="checkout-address">Delivery address</h2>
                <div className="checkout__fields">
                  <label className="checkout__full">
                    <span>Street address <span className="checkout__required-mark" aria-hidden="true">*</span></span>
                    <input name="address" autoComplete="shipping address-line1" placeholder="House or flat number, building and street" required pattern=".*\S.*" />
                  </label>
                  <label>
                    <span>City <span className="checkout__required-mark" aria-hidden="true">*</span></span>
                    <input name="city" autoComplete="shipping address-level2" required pattern=".*\S.*" />
                  </label>
                  <label>
                    <span>State or union territory <span className="checkout__required-mark" aria-hidden="true">*</span></span>
                    <input name="state" autoComplete="shipping address-level1" required pattern=".*\S.*" />
                  </label>
                  <label>
                    <span>PIN code <span className="checkout__required-mark" aria-hidden="true">*</span></span>
                    <input name="postalCode" value={quote?.pin || ''} placeholder="Set your delivery PIN" readOnly />
                  </label>
                  <div className="checkout__country"><span>Country</span><strong>India</strong></div>
                </div>
              </section>
              <section className="checkout__card" aria-labelledby="checkout-payment">
                <h2 id="checkout-payment">Payment</h2>
                <div className="checkout__payment">
                  <strong>Razorpay</strong>
                  <p>Online payments will open in Razorpay once the integration is enabled.</p>
                </div>
              </section>
            </div>

            <aside className="checkout__card checkout__summary" aria-labelledby="checkout-summary">
              <div className="checkout__summary-heading">
                <h2 id="checkout-summary">Order summary</h2>
                <button type="button" className="checkout__edit" onClick={editCart}>Edit cart</button>
              </div>
              <ul className="checkout__lines">
                {lines.map(({ product, pack, quantity }) => (
                  <li key={`${product.id}-${pack.id}`}>
                    <img src={`/${product.id}-bottle.png`} alt="" width="44" height="60" />
                    <div><strong>{product.name}</strong><small>Box of {pack.size} × {quantity}</small></div>
                    <strong>{rupees.format(pack.price * quantity)}</strong>
                  </li>
                ))}
              </ul>
              <dl className="checkout__totals">
                <div><dt>Items subtotal (incl. tax)</dt><dd>{rupees.format(subtotal)}</dd></div>
                <div><dt>Shipping{quote ? ` to ${quote.area}` : ''}</dt><dd>{quote ? rupees.format(quote.fee) : 'Awaiting PIN'}</dd></div>
                {quote && <div className="checkout__grand-total"><dt>Order total</dt><dd>{rupees.format(subtotal + quote.fee)}</dd></div>}
              </dl>
              <button type="button" className="checkout__edit checkout__shipping-edit" onClick={() => {
                setPin(quote?.pin || '')
                setShippingMessage('')
                shippingDialog.current.showModal()
              }}>{quote ? 'Change delivery PIN' : 'Enter delivery PIN'}</button>
              <button type="button" className="checkout__button" disabled>Continue to Razorpay</button>
              <button type="submit" className="checkout__preview">Preview order confirmation</button>
            </aside>
          </form>
        ) : (
          <section className="checkout__card checkout__empty">
            <h2>Your cart is empty</h2>
            <a href="/" className="checkout__button">Continue shopping</a>
          </section>
        )}
      </div>
      <dialog ref={shippingDialog} className="checkout-confirmation checkout-shipping" aria-labelledby="shipping-title">
        <h2 id="shipping-title">Where are we delivering?</h2>
        <p>Enter your PIN code to check the shipping cost.</p>
        <form onSubmit={calculateShipping}>
          <label htmlFor="shipping-pin">Delivery PIN code <span className="checkout__required-mark" aria-hidden="true">*</span></label>
          <input id="shipping-pin" value={pin} onChange={event => {
            setPin(event.target.value)
            setShippingMessage('')
          }} inputMode="numeric" autoComplete="shipping postal-code" pattern="[1-9][0-9]{5}" maxLength={6} title="Enter a six-digit Indian PIN code." required autoFocus />
          {shippingMessage && <p role="status" className="checkout-shipping__message">{shippingMessage}</p>}
          <button type="submit" className="checkout__button">Calculate shipping</button>
          <button type="button" className="checkout__edit" onClick={() => shippingDialog.current.close()}>Not now</button>
        </form>
      </dialog>
      <ConfirmationPreview dialogRef={preview} />
    </main>
  )
}
