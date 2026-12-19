import React, { useEffect, useRef, useState } from 'react'
import { getShippingQuote } from './shipping'
import { checkoutKey, loadPaymentSession, loadRazorpay, paymentRequest, savePaymentSession } from './razorpay'

const rupees = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 0,
})

export default function Checkout({ lines, editCart, stockMessage, onPaid }) {
  const shippingDialog = useRef(null)
  const [pin, setPin] = useState('')
  const [quote, setQuote] = useState(null)
  const [shippingMessage, setShippingMessage] = useState('')
  const [shippingBusy, setShippingBusy] = useState(false)
  const hasItems = lines.length > 0
  const [payment, setPayment] = useState(loadPaymentSession)
  const [paidOrder, setPaidOrder] = useState(null)
  const [busy, setBusy] = useState(false)
  const [paymentMessage, setPaymentMessage] = useState('')
  const attempt = useRef(null)
  const canPay = hasItems && !stockMessage && !payment && !paidOrder
  const subtotal = lines.reduce((sum, { pack, quantity }) => sum + pack.price * quantity, 0)

  useEffect(() => {
    if (canPay && !quote && !shippingDialog.current.open) shippingDialog.current.showModal()
    if (!canPay && shippingDialog.current.open) shippingDialog.current.close()
  }, [canPay, quote])

  async function calculateShipping(event) {
    event.preventDefault()
    if (shippingBusy) return
    setShippingBusy(true)
    setShippingMessage('')
    try {
      setQuote(await getShippingQuote(pin))
      shippingDialog.current?.close()
    } catch (error) {
      setQuote(null)
      setShippingMessage(error.message)
    } finally {
      setShippingBusy(false)
    }
  }

  function remember(session) {
    savePaymentSession(session)
    setPayment(session)
  }

  function handlePaymentStatus(session, status) {
    if (status === 'paid') {
      setPaidOrder(session.order.id)
      remember(null)
      onPaid(session.items)
    } else if (status === 'payment_review') {
      remember({ ...session, order: { ...session.order, status } })
    }
    return status
  }

  async function verifyPayment(session, result) {
    const pending = { ...session, result }
    remember(pending)
    try {
      const verified = await paymentRequest(`${session.order.id}/verify`, session.key, result)
      if (handlePaymentStatus(pending, verified.status) === 'pending_payment') {
        setPaymentMessage('Payment is awaiting confirmation. Check its status before trying again.')
      }
    } catch (error) {
      setPaymentMessage(`${error.message} Check payment status before trying again.`)
    } finally {
      setBusy(false)
    }
  }

  async function openPayment(session, customer) {
    const Razorpay = await loadRazorpay()
    let verifying = false
    const checkout = new Razorpay({
      key: session.order.key,
      order_id: session.order.razorpay_order_id,
      amount: session.order.amount,
      currency: session.order.currency,
      name: 'Eldersons Brews',
      prefill: customer ? { name: customer.name, email: customer.email, contact: customer.phone } : undefined,
      handler: ({ razorpay_order_id, razorpay_payment_id, razorpay_signature }) => {
        verifying = true
        verifyPayment(session, { razorpay_order_id, razorpay_payment_id, razorpay_signature })
      },
      modal: { ondismiss: () => { if (!verifying) setBusy(false) } },
      theme: { color: '#0080c7' },
    })
    checkout.on('payment.failed', () => setPaymentMessage('Payment failed. You can retry this order in Razorpay.'))
    checkout.open()
  }

  async function startPayment(event) {
    event.preventDefault()
    if (!canPay || busy) return
    if (!quote) {
      shippingDialog.current.showModal()
      return
    }
    const customer = Object.fromEntries(new FormData(event.currentTarget))
    const items = lines.map(({ productId, packId, quantity }) => ({ productId, packId, quantity }))
    const payload = { customer, items, expected_total_paise: (subtotal + quote.fee) * 100 }
    const fingerprint = JSON.stringify(payload)
    if (attempt.current?.fingerprint !== fingerprint) attempt.current = { fingerprint, key: checkoutKey() }
    const { key } = attempt.current
    setBusy(true)
    setPaymentMessage('')
    try {
      const order = await paymentRequest('checkout', key, payload)
      const session = { order, key, items }
      remember(session)
      if (handlePaymentStatus(session, order.status) === 'pending_payment') await openPayment(session, customer)
      else setBusy(false)
    } catch (error) {
      setPaymentMessage(error.message)
      setBusy(false)
    }
  }

  async function resumePayment(reopen) {
    if (busy) return
    setBusy(true)
    setPaymentMessage('')
    try {
      const status = await paymentRequest(`${payment.order.id}/status`, payment.key)
      if (handlePaymentStatus(payment, status.status) === 'pending_payment') {
        if (payment.result) {
          await verifyPayment(payment, payment.result)
          return
        }
        if (reopen) {
          await openPayment(payment)
          return
        }
        setPaymentMessage('Payment is still pending.')
      }
    } catch (error) {
      setPaymentMessage(error.message)
    }
    setBusy(false)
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
        {paidOrder ? (
          <section className="checkout__card checkout__empty">
            <h2>Order placed!</h2>
            <p>Payment confirmed. Order reference {paidOrder}.</p>
            <a href="/" className="checkout__button">Continue shopping</a>
          </section>
        ) : payment ? (
          <section className="checkout__card checkout__empty">
            <h2>{payment.order.status === 'payment_review' ? 'Payment received' : 'Your payment'}</h2>
            <p>Order reference {payment.order.id}.</p>
            {payment.order.status === 'payment_review' ? (
              <p>Your payment was received and the store is reviewing stock for your order. Contact support with your order reference.</p>
            ) : (
              <>
                {!payment.result && <button type="button" className="checkout__button" disabled={busy} onClick={() => resumePayment(true)}>Continue to Razorpay</button>}
                <button type="button" className="checkout__edit" disabled={busy} onClick={() => resumePayment(false)}>Check payment status</button>
              </>
            )}
            {paymentMessage && <p role="status">{paymentMessage}</p>}
          </section>
        ) : hasItems ? (
          <form className="checkout__layout" onSubmit={startPayment}>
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
                  <p>Complete your payment securely in Razorpay.</p>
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
                <div><dt>Shipping{quote ? ` (${quote.area})` : ''}</dt><dd>{quote ? (quote.fee === 0 ? 'Free' : rupees.format(quote.fee)) : 'Awaiting PIN'}</dd></div>
                {quote && <div className="checkout__grand-total"><dt>Order total</dt><dd>{rupees.format(subtotal + quote.fee)}</dd></div>}
              </dl>
              <button type="button" className="checkout__edit checkout__shipping-edit" onClick={() => {
                setPin(quote?.pin || '')
                setShippingMessage('')
                shippingDialog.current.showModal()
              }}>{quote ? 'Change delivery PIN' : 'Enter delivery PIN'}</button>
              <button type="submit" className="checkout__button" disabled={!canPay || busy}>{busy ? 'Opening Razorpay…' : 'Continue to Razorpay'}</button>
              {stockMessage && <p role="status">{stockMessage}</p>}
              {paymentMessage && <p role="status">{paymentMessage}</p>}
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
          }} disabled={shippingBusy} inputMode="numeric" autoComplete="shipping postal-code" pattern="[1-9][0-9]{5}" maxLength={6} title="Enter a six-digit Indian PIN code." required autoFocus />
          {shippingMessage && <p role="status" className="checkout-shipping__message">{shippingMessage}</p>}
          <button type="submit" className="checkout__button" disabled={shippingBusy}>{shippingBusy ? 'Checking shipping…' : 'Calculate shipping'}</button>
          <button type="button" className="checkout__edit" onClick={() => shippingDialog.current.close()}>Not now</button>
        </form>
      </dialog>
    </main>
  )
}
