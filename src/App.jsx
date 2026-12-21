import React, { useState, useEffect, useRef } from 'react'
import Checkout from './Checkout'
import { LandingBuyLink, LandingPackButton, MobileFlavours, ProductIngredients, ProductTitle } from './MobileShop'
import { stockKey, useStoreStock } from './stock'

// Configuration - Single source of truth for business data
const CONFIG = {
  phone: import.meta.env.VITE_ELDERSONS_PHONE,
  whatsapp: import.meta.env.VITE_ELDERSONS_WHATSAPP?.replace(/[^0-9]/g, ''),
  email: 'eldersonsbrews@gmail.com',
  // Social URLs
  social: {
    instagram: 'https://instagram.com/eldersonsbrews',
    facebook: 'https://facebook.com/eldersonsbrews',
  },
  // Product variants (TODO: verify from actual shop)
  products: {
    gingerAle: {
      id: 'ginger-ale',
      name: 'Ginger Ale',
      price: 0, // TODO: Verify price
      packs: [
        { id: 'pack-4', size: 4, price: 312 },
        { id: 'pack-16', size: 16, price: 1248 },
      ],
      defaultPack: 'pack-4',
    },
    orangeBoy: {
      id: 'orange-boy',
      name: 'Orange Boy',
      price: 0, // TODO: Verify price
      packs: [
        { id: 'pack-4', size: 4, price: 312 },
        { id: 'pack-16', size: 16, price: 1248 },
      ],
      defaultPack: 'pack-4',
    },
  },
  // Navigation sections
  sections: [
    { id: 'hero', label: 'Home' },
    { id: 'ginger-ale', label: 'Shop' },
    { id: 'locate-us', label: 'Locate Us' },
    { id: 'business', label: 'B2B' },
    { id: 'support', label: 'Support' },
  ],
}

const businessMessage = 'Hi Eldersons™, I would like to discuss a business partnership. My business name and city are: '

function whatsappUrl(message) {
  return `https://wa.me/${CONFIG.whatsapp || ''}?text=${encodeURIComponent(message)}`
}

// Cart state management
const CartContext = React.createContext(null)
const cartStorageKey = 'eldersons-cart'
const orderBoxLimits = { 'pack-16': 2, 'pack-4': 6 }

function boxesOfSize(items, packId) {
  return items.reduce((total, item) => total + (item.packId === packId ? item.quantity : 0), 0)
}

function boxesForPack(items, productId, packId) {
  return items.reduce((total, item) => total + (
    item.productId === productId && item.packId === packId ? item.quantity : 0
  ), 0)
}

function getCartLines(items) {
  return items.flatMap(item => {
    const product = Object.values(CONFIG.products).find(product => product.id === item.productId)
    const pack = product?.packs.find(pack => pack.id === item.packId)
    return pack && Number.isSafeInteger(item.quantity) && item.quantity > 0
      ? [{ ...item, product, pack }]
      : []
  })
}

function loadCart() {
  try {
    const saved = JSON.parse(sessionStorage.getItem(cartStorageKey))
    return Array.isArray(saved) ? getCartLines(saved.filter(Boolean)).map(({ productId, packId, quantity }) => ({
      productId, packId, quantity,
    })) : []
  } catch {
    return []
  }
}

function CartProvider({ children, openCheckout }) {
  const [items, setItems] = useState(loadCart)
  const [isOpen, setIsOpen] = useState(false)
  const [preferredPacks, setPreferredPacks] = useState({})
  const { counts, status, bestsellers } = useStoreStock()
  const stockForPack = (productId, packId) => counts ? counts.get(stockKey(productId, packId)) ?? 0 : null
  const cartQuantity = (productId, packId) => boxesForPack(items, productId, packId)
  const boxLimitReached = packId => boxesOfSize(items, packId) >= orderBoxLimits[packId]
  const cartLimitExceeded = Object.entries(orderBoxLimits).some(([packId, limit]) => boxesOfSize(items, packId) > limit)
  const stockMessage = status === 'loading' ? 'Checking stock…' : 'Stock temporarily unavailable'
  const cartIssue = cartLimitExceeded ? 'Per order, you can buy up to 6 boxes of 4 and 2 boxes of 16 across both flavors.' : items.length === 0 ? '' : !counts ? stockMessage : items.some(
    item => item.quantity > stockForPack(item.productId, item.packId)
  ) ? 'Some boxes in your cart are out of stock or exceed available stock.' : ''

  useEffect(() => {
    try {
      sessionStorage.setItem(cartStorageKey, JSON.stringify(items))
    } catch {
      // Keep the cart available in memory when storage is unavailable.
    }
  }, [items])

  const addItem = (productId, packId, quantity = 1, showCart = true) => {
    const available = stockForPack(productId, packId)
    if (available === null || cartQuantity(productId, packId) + quantity > available
      || boxesOfSize(items, packId) + quantity > orderBoxLimits[packId]) return false
    setItems(prev => {
      const existing = prev.find(i => i.productId === productId && i.packId === packId)
      const nextQuantity = boxesForPack(prev, productId, packId) + quantity
      if (nextQuantity > available || boxesOfSize(prev, packId) + quantity > orderBoxLimits[packId]) return prev
      if (existing) {
        return prev.map(i => i === existing ? { ...i, quantity: i.quantity + quantity } : i)
      }
      return [...prev, { productId, packId, quantity }]
    })
    if (showCart) setIsOpen(true)
    return true
  }

  const checkout = () => {
    if (cartIssue) {
      setIsOpen(true)
      return
    }
    setIsOpen(false)
    openCheckout()
  }

  const buyNow = (productId, packId) => {
    if (addItem(productId, packId, 1, false)) checkout()
  }

  const removeItem = (productId, packId) => {
    setItems(prev => prev.filter(i => !(i.productId === productId && i.packId === packId)))
  }

  const updateQuantity = (productId, packId, quantity) => {
    if (quantity <= 0) {
      removeItem(productId, packId)
      return
    }
    setItems(prev => prev.map(item => {
      if (item.productId !== productId || item.packId !== packId) return item
      const increase = quantity - item.quantity
      if (increase > 0 && (quantity > (stockForPack(productId, packId) ?? 0)
        || boxesOfSize(prev, packId) + increase > orderBoxLimits[packId])) return item
      return { ...item, quantity }
    }))
  }

  const totalItems = items.reduce((sum, i) => sum + i.quantity, 0)
  const completePurchase = purchased => {
    const quantities = new Map(purchased.map(item => [stockKey(item.productId, item.packId), item.quantity]))
    setItems(previous => previous.flatMap(item => {
      const quantity = item.quantity - (quantities.get(stockKey(item.productId, item.packId)) ?? 0)
      return quantity > 0 ? [{ ...item, quantity }] : []
    }))
  }

  return (
    <CartContext.Provider value={{
      items, isOpen, setIsOpen, addItem, removeItem, updateQuantity, totalItems, checkout, buyNow,
      bestsellers, stockForPack, cartQuantity, stockMessage, cartIssue, boxLimitReached, completePurchase,
      preferredPacks, setPreferredPacks,
    }}>
      {children}
    </CartContext.Provider>
  )
}

function useCart() {
  const context = React.useContext(CartContext)
  if (!context) throw new Error('useCart must be used within CartProvider')
  return context
}

function usePackPurchase(product) {
  const { bestsellers, stockForPack, cartQuantity, stockMessage, boxLimitReached, preferredPacks, setPreferredPacks } = useCart()
  const preferredPack = preferredPacks[product.id] ?? product.defaultPack
  const selectedPack = stockForPack(product.id, preferredPack) === 0
    ? product.packs.find(pack => stockForPack(product.id, pack.id) > 0)?.id ?? preferredPack
    : preferredPack
  const available = stockForPack(product.id, selectedPack)
  const atLimit = available > 0 && boxLimitReached(selectedPack)
  const unavailable = available === null ? stockMessage
    : available === 0 ? 'Out of stock'
      : atLimit ? `Max ${orderBoxLimits[selectedPack]} boxes per order`
        : available <= cartQuantity(product.id, selectedPack) ? 'Stock limit in cart' : ''
  const choosePack = packId => setPreferredPacks(previous => ({ ...previous, [product.id]: packId }))
  const isBestseller = pack => bestsellers?.get(stockKey(product.id, pack.id)) ?? (pack.size === 4)
  return { selectedPack, choosePack, unavailable, atLimit, isBestseller, isSoldOut: packId => stockForPack(product.id, packId) === 0 }
}

// Navigation Component
function Navigation() {
  const [visible, setVisible] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)
  const menuButton = useRef(null)
  const { totalItems, setIsOpen } = useCart()

  useEffect(() => {
    const hero = document.getElementById('hero')
    const updateVisibility = () => {
      const { top, height } = hero.getBoundingClientRect()
      const show = top + height / 2 <= 0
      setVisible(show)
      if (!show) setMenuOpen(false)
    }
    updateVisibility()
    const observer = new ResizeObserver(updateVisibility)
    observer.observe(hero)
    window.addEventListener('scroll', updateVisibility, { passive: true })
    return () => {
      observer.disconnect()
      window.removeEventListener('scroll', updateVisibility)
    }
  }, [])

  const scrollToSection = (id) => {
    const element = document.getElementById(id)
    if (element) {
      const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
      setMenuOpen(false)
      element.scrollIntoView({ block: 'start', behavior: reduceMotion ? 'instant' : 'smooth' })
    }
  }

  return (
    <nav
      className={visible ? 'nav nav--scrolled nav--visible' : 'nav'}
      inert={visible ? undefined : ''}
      role="navigation"
      aria-label="Main navigation"
      onKeyDown={event => {
        if (event.key === 'Escape' && menuOpen) {
          setMenuOpen(false)
          menuButton.current.focus()
        }
      }}
    >
      <button
        ref={menuButton}
        type="button"
        className="nav__mobile-toggle"
        aria-label={menuOpen ? 'Close menu' : 'Open menu'}
        aria-expanded={menuOpen}
        aria-controls="site-navigation"
        onClick={() => setMenuOpen(open => !open)}
      >
        <span aria-hidden="true" />
        <span aria-hidden="true" />
        <span aria-hidden="true" />
      </button>
      <a href="#hero" className="nav__brand" aria-label="Eldersons™ Brews - Home" onClick={e => { e.preventDefault(); scrollToSection('hero') }}>
        <img src="/es-monogram.png" alt="Eldersons™ Brews" className="nav__logo" />
      </a>
      <ul className={`nav__links${menuOpen ? ' nav__links--open' : ''}`} id="site-navigation">
        <li className="nav__mobile-about">
          <a href="#about-us" className="nav__link" onClick={event => { event.preventDefault(); scrollToSection('about-us') }}>About Us</a>
        </li>
        {CONFIG.sections.map(section => (
          <li key={section.id}>
            <a href={`#${section.id}`} className="nav__link" onClick={e => { e.preventDefault(); scrollToSection(section.id) }}>
              {section.label}
            </a>
          </li>
        ))}
      </ul>
      <button
        className="nav__cart"
        onClick={() => { setMenuOpen(false); setIsOpen(true) }}
        aria-label={`Shopping cart, ${totalItems} items`}
      >
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
          <circle cx="9" cy="21" r="1" />
          <circle cx="20" cy="21" r="1" />
          <path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6" />
        </svg>
        <span>Cart</span>
        {totalItems > 0 && <span className="nav__cart-count">{totalItems}</span>}
      </button>
    </nav>
  )
}

// Hero Section - Centered yellow logo with PC-only flanking bottles
function DesktopLandingPurchase({ product, centered = false }) {
  const { selectedPack, choosePack, isBestseller, isSoldOut } = usePackPurchase(product)
  return (
    <div className={`hero__purchase${centered ? ` hero__purchase--centered hero__purchase--${product.id}` : ''}`} role="group" aria-label={`Choose a pack of ${product.name}`}>
      {product.packs.map(pack => (
        <LandingPackButton key={pack.id} pack={pack} selected={selectedPack === pack.id}
          bestseller={isBestseller(pack)} soldOut={isSoldOut(pack.id)} choosePack={choosePack} />
      ))}
      <LandingBuyLink product={product} />
    </div>
  )
}

const heroPhotos = {
  'ginger-ale': ['/hero-ginger-ale-bottle.webp'],
  'orange-boy': ['/hero-orange-boy-bottle.webp'],
}

function Hero() {
  const [desktopProduct, setDesktopProduct] = useState(CONFIG.products.gingerAle)
  const products = [CONFIG.products.gingerAle, CONFIG.products.orangeBoy]

  return (
    <section id="hero" className="hero" aria-labelledby="hero-title">
      <div className="hero__logo-stack" id="hero-title">
        <span className="hero__logo-main" role="img" aria-label="Eldersons™ Brews" />
        <sup className="hero__wordmark-tm" aria-hidden="true">™</sup>
        <p className="hero__tagline">Real fruit soft drink</p>
      </div>

      {/* Product shortcuts on the landing page */}
      <div className="hero__bottles-stage">
        {products.map(product => (
            <div className={`hero__bottle-card hero__bottle-card--${product.id}`} key={product.id}>
              <img src={heroPhotos[product.id][0]} alt={`Eldersons™ ${product.name}`} className="hero__bottle-card-img" />
              <div className="hero__product-details">
                <h2 className="hero__flavour-name">
                  <button type="button" className="hero__flavour-select" aria-pressed={desktopProduct.id === product.id} onClick={() => setDesktopProduct(product)}>
                    Eldersons<sup>™</sup> {product.id === 'orange-boy' ? 'Orange boy' : product.name}
                  </button>
                </h2>
              </div>
              <DesktopLandingPurchase product={product} />
            </div>
        ))}
        <DesktopLandingPurchase product={desktopProduct} centered />
      </div>
      <MobileFlavours products={products} photos={heroPhotos} PurchaseControls={ProductPurchaseControls} />
    </section>
  )
}

// ============================================================================
// ABOUT US PAGE / SECTION
// ============================================================================
function AboutUsSection() {
  return (
    <section id="about-us" className="about-us" aria-label="About Us">
      {/* Desktop-only left character (cut in half from the middle, right half visible) */}
      <img
        src="/about-us-left-character.png"
        alt=""
        className="about-us__character about-us__character--left"
        aria-hidden="true"
      />

      {/* Desktop-only right character (cut in half from the middle, left half visible) */}
      <img
        src="/about-us-right-character.png"
        alt=""
        className="about-us__character about-us__character--right"
        aria-hidden="true"
      />

      <div className="about-us__content">
        <img
          src="/about-us-logo.png"
          alt="About Us"
          className="about-us__logo"
        />
        <p className="about-us__text">
          The founders, Kunal and Utkarsh have known each other since school, and both have spent an ungodly amount of hours in the kitchen, experimenting with flavours. After spending years in their family businesses, they wanted to build something of their own, and to take on a problem you've probably noticed yourself: shelves crammed with extra-sugary soft drinks that are rife with false claims. Eldersons puts the fruit back in the soft drink, so that what you're drinking is real fruit and not some pretend flavour chemicals. Why Eldersons? It comes from the two founders being the eldest sons of their families. Simple and straightforward, just like the drink you're holding.
        </p>
      </div>
    </section>
  )
}

// ============================================================================
function FoundersSection() {
  return (
    <section className="founders" aria-labelledby="founders-heading">
      <div className="founders__inner">
        <img
          className="founders__photo"
          src="/eldersons-founders.jpeg"
          alt="Kunal and Utkarsh, founders of Eldersons"
          width="1023"
          height="1280"
          loading="lazy"
        />
        <div className="founders__content container">
          <h2 id="founders-heading">Meet The Eldersons<sup>™</sup></h2>
          <p className="about-us__text">Hi, this is Kunal and Utkarsh, we’re the founders of eldersons real fruit soft drinks. We've been friends since school and both come from the real estate industry.</p>
          <p className="about-us__text">We have been active in our family business for the last 7 years and we wanted to start something on our own and also solve for the very big issue of extra sugary, falsely marketed "good for you" soft drinks that cram the market shelves today. With eldersons, we want to put back the fruit in the softdrink. Why the name Eldersons? Because we are the eldest sons of our respective families. We like to keep it simple.</p>
        </div>
      </div>
    </section>
  )
}

// ============================================================================
// GINGER ALE SECTION
// ============================================================================
const gingerAleImages = [
  'MUN07619-Edit-2.jpg',
  'MUN08591-2.jpg',
  'MUN08591-2.png',
  'MUN08594.jpg',
  'MUN08595.jpg',
]
const orangeBoyImages = [
  'MUN08596.jpg',
  'MUN07561.jpg',
  'MUN08598.jpg',
  'MUN08599.jpg',
  'MUN07583.png',
]

const productPhotos = Object.fromEntries([
  ['ginger-ale', gingerAleImages],
  ['orange-boy', orangeBoyImages],
].map(([id, files]) => [id, [...heroPhotos[id], ...files.map(file => `/product-photos/${id}/${file}`)]]))

function ProductGallery({ product, images }) {
  const [imageIndex, setImageIndex] = useState(0)
  const drag = useRef(null)

  function startDrag(event) {
    if (!event.isPrimary || event.button !== 0) return
    event.currentTarget.setPointerCapture(event.pointerId)
    drag.current = { x: event.clientX, y: event.clientY }
  }

  function endDrag(event) {
    if (!event.isPrimary || !drag.current) return
    const dx = event.clientX - drag.current.x
    const dy = event.clientY - drag.current.y
    drag.current = null
    if (Math.abs(dx) > 35 && Math.abs(dx) > Math.abs(dy)) {
      changeImage(dx < 0 ? 1 : -1)
    }
  }

  const isCover = imageIndex === 0
  const photo = images[imageIndex]

  function changeImage(direction) {
    setImageIndex(index => (index + direction + images.length) % images.length)
  }

  function moveLens(event) {
    if (event.pointerType !== 'mouse') return

    const frame = event.currentTarget
    const { left, top, width, height } = frame.getBoundingClientRect()
    frame.style.setProperty('--lens-x', `${(event.clientX - left) / width * 100}%`)
    frame.style.setProperty('--lens-y', `${(event.clientY - top) / height * 100}%`)
    frame.dataset.zoom = 'active'
  }

  function closeLens(event) {
    delete event.currentTarget.dataset.zoom
  }

  return (
    <div className="product__gallery" role="group" aria-label={`${product.name} product images`}>
      <div
        className="product__gallery-frame"
        onPointerDown={startDrag}
        onPointerUp={endDrag}
        onLostPointerCapture={() => { drag.current = null }}
        onDragStart={event => event.preventDefault()}
      >
        <div
          key={photo}
          className={`product__gallery-image${isCover ? ' product__gallery-image--cover' : ''}`}
          aria-live="polite"
          onPointerMove={moveLens}
          onPointerLeave={closeLens}
          onPointerCancel={closeLens}
        >
          <img src={photo} alt={`${product.name} product photo ${imageIndex + 1} of ${images.length}`} loading="lazy" />
          <div className="product__gallery-magnified" aria-hidden="true">
            <img src={photo} alt="" loading="lazy" />
          </div>
        </div>
      </div>
      <div className="product__gallery-dots" role="group" aria-label="Choose a product image">
        {images.map((image, index) => (
          <button
            key={image}
            type="button"
            aria-label={`Show image ${index + 1} of ${images.length}`}
            aria-current={index === imageIndex ? 'true' : undefined}
            onClick={() => setImageIndex(index)}
          />
        ))}
      </div>
    </div>
  )
}

function ProductPurchaseControls({ product, preview = false, active = true }) {
  const { addItem, buyNow } = useCart()
  const { selectedPack, choosePack, unavailable, atLimit, isBestseller, isSoldOut } = usePackPurchase(product)
  const labelId = React.useId()

  return (
    <>
      <div className="product__pack-picker" role="group" aria-labelledby={labelId}>
        <p className="product__pack-label" id={labelId}>Choose your pack</p>
        <div className="product__pack-options">
          {product.packs.map(pack => preview ? (
            <LandingPackButton key={pack.id} pack={pack} selected={selectedPack === pack.id}
              bestseller={isBestseller(pack)} soldOut={isSoldOut(pack.id)} choosePack={choosePack} active={active} mobile />
          ) : (
            <button
              type="button"
              key={pack.id}
              className={`pack-option ${selectedPack === pack.id ? 'selected' : ''}`}
              aria-pressed={selectedPack === pack.id}
              disabled={isSoldOut(pack.id)}
              tabIndex={active ? undefined : -1}
              onClick={() => choosePack(pack.id)}
            >
              {`Box of ${pack.size}: Rs. ${pack.price}/- (incl tax)`}
              {isSoldOut(pack.id) && <small className="pack-stock-status">Out of stock</small>}
            </button>
          ))}
        </div>
      </div>
      {preview ? (
        <div className="product__purchase-actions hero__preview-actions">
          <LandingBuyLink product={product} active={active} className="btn btn--secondary btn--lg product__buy" />
        </div>
      ) : (
        <div className="product__purchase-actions">
          <button className="btn btn--primary btn--lg product__cart" disabled={Boolean(unavailable)} onClick={() => addItem(product.id, selectedPack)}>
            <svg
              width="20"
              height="20"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              aria-hidden="true"
              className="icon"
            >
              <path d="M6 6h15l-1.5 9h-12L6 6z" />
              <circle cx="9" cy="21" r="1" />
              <circle cx="20" cy="21" r="1" />
            </svg>
            Add to Cart
          </button>
          <button className="btn btn--secondary btn--lg product__buy" disabled={Boolean(unavailable)} onClick={() => buyNow(product.id, selectedPack)}>
            {atLimit ? 'Buy Now' : unavailable || 'Buy Now'}
          </button>
        </div>
      )}
    </>
  )
}

function GingerAleSection() {
  const product = CONFIG.products.gingerAle

  return (
    <section
      id="ginger-ale"
      className="product product--ginger-ale"
      aria-label="Ginger Ale"
    >
      <div className="product__layout">
        <ProductTitle name={product.name} className="product__mobile-intro" />
        <div className="product__media product__media--bottle">
          <ProductGallery product={product} images={productPhotos[product.id]} />
        </div>

        <div className="product__content-wrapper">
          <ProductTitle name={product.name} className="product__desktop-intro" />
          <p className="product__label">200 ML GLASS BOTTLE</p>
          <p className="product__copy">
            Tastes light, refreshing and properly gingery with just the right amount of sweetness and saltiness to balance this into the tastiest Ginger Ale you have ever had. Brewed with real ginger from Karnataka.
          </p>
          <ul className="product__bullets">
            <li>NO synthetic flavours or colours.</li>
            <li>Only 57 calories.</li>
          </ul>
          <ProductIngredients items={[
            ['water', 'Carbonated water'],
            ['ginger', 'Raw ginger'],
            ['sugar', 'Organic cane sugar'],
            ['salt', 'Salt'],
            ['acid', 'Edible acids and preservatives'],
            ['extract', 'Dried ginger extract'],
          ]} />
          <ProductPurchaseControls product={product} />
        </div>
      </div>
    </section>
  )
}

// ============================================================================
// ORANGE BOY SECTION
// ============================================================================
function OrangeBoySection() {
  const product = CONFIG.products.orangeBoy

  return (
    <section
      id="orange-boy"
      className="product product--orange-boy"
      aria-label="Orange Boy"
    >
      <div className="product__layout">
        <ProductTitle name={product.name} className="product__mobile-intro" />
        <div className="product__content-wrapper">
          <ProductTitle name={product.name} className="product__desktop-intro" />
          <p className="product__label">200 ML GLASS BOTTLE</p>
          <p className="product__copy">
            Tastes light, crisp and has a gentle citrus punch which reminds you of Orange, the fruit and not the colour. Made with imported Valencia Oranges from Africa for the most intense orange flavor. Tastes exactly how an orange soft drink should, on a hot sunny day.
          </p>
          <ul className="product__bullets">
            <li>NO synthetic flavours or colours.</li>
            <li>Only 69 calories.</li>
          </ul>
          <ProductIngredients items={[
            ['water', 'Carbonated water'],
            ['orange', 'Cold-pressed orange juice'],
            ['sugar', 'Organic cane sugar'],
            ['acid', 'Edible acids and preservatives'],
            ['zest', 'Orange zest'],
            ['extract', 'Orange zest extract'],
          ]} />
          <ProductPurchaseControls product={product} />
        </div>

        <div className="product__media product__media--bottle">
          <ProductGallery product={product} images={productPhotos[product.id]} />
        </div>
      </div>
    </section>
  )
}

// ============================================================================
// LOCATE US SECTION
// ============================================================================
const goaRegions = {
  all: 'All Goa',
  northGoa: 'North Goa',
  southGoa: 'South Goa',
}

function LocateUsSection() {
  const [stores, setStores] = useState([])
  const [storeStatus, setStoreStatus] = useState('loading')
  const [region, setRegion] = useState('all')
  const mapRegion = goaRegions[region]
  const visibleStores = region === 'all' ? stores : stores.filter(store => store.region === region)

  useEffect(() => {
    let controller
    async function refreshStores() {
      controller?.abort()
      controller = new AbortController()
      const { signal } = controller
      try {
        const response = await fetch('/api/locations', { signal })
        if (!response.ok) throw new Error('Store list unavailable')
        const locations = await response.json()
        if (!Array.isArray(locations)) throw new Error('Invalid store list')
        if (signal.aborted) return
        setStores(locations)
        setStoreStatus('ready')
      } catch {
        if (!signal.aborted) setStoreStatus('error')
      }
    }
    refreshStores()
    window.addEventListener('focus', refreshStores)
    return () => {
      controller?.abort()
      window.removeEventListener('focus', refreshStores)
    }
  }, [])
  return (
    <section id="locate-us" className="locate-us" aria-labelledby="locate-us-heading">
      <div className="locate-us__inner container">
        <p className="locate-us__announcement">Coming soon to Bangalore, Mumbai and Delhi</p>
        <header className="locate-us__header">
          <h2 id="locate-us-heading" className="locate-us__headline">LOCATE US</h2>
          <p>Find Eldersons™ in Goa.</p>
        </header>

        <div className="locate-us__stage">
          <div className="locate-us__map-card">
            <div className="locate-us__map"><img src="/locate-us-map.webp" alt="Illustrated map with storefront markers" loading="lazy" /></div>
          </div>

          <aside className="locate-us__details">
            <h3>{region === 'all' ? 'Stores across Goa' : `Stores in ${mapRegion}`}</h3>
            <div className="locate-us__filters" role="group" aria-label="Filter by Goa region">
              {Object.entries(goaRegions).map(([id, label]) => (
                <button key={id} type="button" aria-pressed={region === id} onClick={() => setRegion(id)}>
                  {label}
                </button>
              ))}
            </div>
            {storeStatus === 'loading' && <p role="status">Loading store locations…</p>}
            {storeStatus === 'error' && <p role="status">Store locations are temporarily unavailable.</p>}
            {storeStatus === 'ready' && visibleStores.length === 0 && <p>No stores listed in this region yet.</p>}
            <ul className="locate-us__store-list" aria-label="Store directions">
              {visibleStores.map(store => (
                <li key={store.id}>
                  <a
                    href={store.hyperlink}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={`Open location for ${store.name}`}
                  >
                    <span><strong>{store.name}</strong><small>{store.area || goaRegions[store.region]}</small></span>
                    <span aria-hidden="true">↗</span>
                  </a>
                </li>
              ))}
            </ul>
            <div className="locate-us__delivery">
              <h3>Delivery by PIN code</h3>
              <p>Enter your delivery PIN code at checkout to see availability and shipping.</p>
            </div>
          </aside>
        </div>
      </div>
    </section>
  )
}

// B2B Section
function BusinessSection() {
  const [draftOpened, setDraftOpened] = useState(false)

  function handleSubmit(event) {
    event.preventDefault()
    const fields = new FormData(event.currentTarget)
    const subject = `B2B enquiry: ${fields.get('type')}`
    const body = [
      `Name: ${fields.get('name')}`,
      `Business: ${fields.get('business')}`,
      `Email: ${fields.get('email')}`,
      `Phone: ${fields.get('phone') || 'Not provided'}`,
      '',
      fields.get('message'),
    ].join('\n')

    window.location.href = `mailto:${CONFIG.email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`
    setDraftOpened(true)
  }

  return (
    <section id="business" className="b2b" aria-labelledby="b2b-headline">
      <div className="b2b__inner container">
        <div className="b2b__poster">
          <div className="b2b__intro">
            <h2 id="b2b-headline"><span>B2B</span> Partner with us</h2>
            <p>Bring Eldersons™ soft drinks to your shelves, restaurant, or distribution network.</p>
          </div>
          <svg className="b2b__handshake" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="m11 17 2 2a1 1 0 1 0 3-3" />
            <path d="m14 14 2.5 2.5a1 1 0 1 0 3-3l-3.88-3.88a3 3 0 0 0-4.24 0l-.88.88a1 1 0 1 1-3-3l2.81-2.81a5.79 5.79 0 0 1 7.06-.87l.47.28a2 2 0 0 0 1.42.24L21 4" />
            <path d="m21 3 1 11h-2M3 3 2 14l6.5 6.5a1 1 0 1 0 3-3M3 4h8" />
          </svg>
        </div>

        <a className="b2b__whatsapp" href={whatsappUrl(businessMessage)} target="_blank" rel="noopener noreferrer">
          Chat on WhatsApp
        </a>

        <div className="b2b__form-card">
          <header>
            <h3>Let’s talk business</h3>
            <p>Tell us about your business and what you’re looking for.</p>
          </header>

          <form className="b2b-form" onSubmit={handleSubmit}>
            <div className="b2b-form__row">
              <label>
                <span>Your name <span className="b2b-form__required-mark" aria-hidden="true">*</span></span>
                <input name="name" autoComplete="name" required pattern=".*\S.*" />
              </label>
              <label>
                Business name
                <input name="business" autoComplete="organization" required />
              </label>
            </div>
            <div className="b2b-form__row">
              <label>
                <span>Work email <span className="b2b-form__required-mark" aria-hidden="true">*</span></span>
                <input name="email" type="email" autoComplete="email" required />
              </label>
              <label>
                Phone (optional)
                <input name="phone" type="tel" autoComplete="tel" />
              </label>
            </div>
            <label>
              Enquiry type
              <select name="type" defaultValue="" required>
                <option value="" disabled>Choose an enquiry type</option>
                <option>Custom order</option>
                <option>Store partnership</option>
                <option>Restaurant or café partnership</option>
                <option>Distribution</option>
              </select>
            </label>
            <label>
              Message
              <textarea name="message" rows="3" placeholder="Tell us where you’re based and how you’d like to work together." required />
            </label>
            <button className="b2b-form__submit" type="submit">
              Draft enquiry email <span aria-hidden="true">↗</span>
            </button>
            {draftOpened && <p className="b2b-form__status" role="status">Send the draft from your email app. You can also email us at {CONFIG.email}.</p>}
          </form>
        </div>
      </div>
    </section>
  )
}

// Support Section
function SupportSection() {
  return (
    <section id="support" className="support section--spacious" aria-labelledby="support-headline">
      <div className="support__inner container">
        <h2 id="support-headline" className="support__headline">NEED A HAND? WE'RE HERE.</h2>
        <p className="support__copy">
          Have questions about your order, delivery, or our products? Reach out — we'd love to help.
        </p>

        <div className="support__options">
          <div className="support__option-group">
            <a
              href={CONFIG.phone ? `tel:${CONFIG.phone}` : undefined} aria-disabled={!CONFIG.phone}
              className="support__option support__option--image"
              aria-label="Call us"
            >
              <img
                src="/call-btn.png"
                alt="Call Us"
                className="support__option-img"
                loading="lazy"
              />
              <svg className="support__option-icon-outside" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z" />
              </svg>
            </a>
          </div>

          <div className="support__option-group">
            <a
              href={whatsappUrl('Hi Eldersons™, I would like some help.')}
              target="_blank"
              rel="noopener noreferrer"
              className="support__option support__option--image"
              aria-label="WhatsApp us"
            >
              <img
                src="/whatsapp-btn.png"
                alt="WhatsApp"
                className="support__option-img"
                loading="lazy"
              />
              <svg className="support__option-icon-outside" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z" />
              </svg>
            </a>
          </div>

          <div className="support__option-group">
            <a
              href={`mailto:${CONFIG.email}?subject=Order%20enquiry`}
              className="support__option support__option--image"
              aria-label="Order Enquiries"
            >
              <img
                src="/order-enq-btn.png"
                alt="Order Enquiries"
                className="support__option-img"
                loading="lazy"
              />
              <svg className="support__option-icon-outside" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M21 12V7H5a2 2 0 0 1 0-4h14v4" />
                <path d="M3 5v14a2 2 0 0 0 2 2h16v-5" />
                <path d="M18 12a2 2 0 0 0 0 4 2 2 0 0 0 4-4v-4a2 2 0 0 0-4 4z" />
              </svg>
            </a>
          </div>
        </div>


        <hr className="support__divider" aria-hidden="true" />

        <div className="support__footer-links">
          <a href="#" className="support__footer-link">FAQs</a>
          <a href="#" className="support__footer-link">Shipping Policy</a>
          <a href="#" className="support__footer-link">Returns & Refunds</a>
          <a href="#" className="support__footer-link">Contact Form</a>
        </div>
      </div>
    </section>
  )
}

// Footer / Location Section
function FooterSection() {
  return (
    <footer id="contact" className="footer-section" aria-labelledby="contact-heading">
      <div className="footer-section__inner container">
        <h2 id="contact-heading" className="visually-hidden">Contact</h2>

        <div className="location__contact">
          <a href={CONFIG.phone ? `tel:${CONFIG.phone}` : undefined} aria-disabled={!CONFIG.phone} className="location__contact-item">
            <svg className="location__contact-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
              <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z" />
            </svg>
            <span>Call us</span>
          </a>

          <a href={whatsappUrl('Hi Eldersons™, I would like some help.')} target="_blank" rel="noopener noreferrer" className="location__contact-item">
            <svg className="location__contact-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
              <path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z" />
            </svg>
            <span>WhatsApp</span>
          </a>

          <a href={`mailto:${CONFIG.email}`} className="location__contact-item">
            <svg className="location__contact-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
              <path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z" />
              <polyline points="22,6 12,13 2,6" />
            </svg>
            <span>Email us</span>
          </a>
        </div>

        <div className="social" role="list" aria-label="Social media links">
          <a href={CONFIG.social.instagram} target="_blank" rel="noopener noreferrer" className="social__link" aria-label="Follow us on Instagram">
            <svg className="social__icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
              <rect x="2" y="2" width="20" height="20" rx="5" ry="5" />
              <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
              <line x1="17.5" y1="6.5" x2="17.51" y2="6.5" />
            </svg>
          </a>
          <a href={CONFIG.social.facebook} target="_blank" rel="noopener noreferrer" className="social__link" aria-label="Follow us on Facebook">
            <svg className="social__icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
              <path d="M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z" />
            </svg>
          </a>
        </div>

      </div>
      <div className="footer" role="contentinfo">
        <div className="footer__inner">
          <span className="footer__wordmark">
            <img src="/logo-bold.png" alt="Eldersons™ Brews" className="footer__logo" />
            <sup aria-hidden="true">™</sup>
          </span>

          <nav className="footer__nav" aria-label="Footer navigation">
            <a href="#hero" className="footer__nav-link">Home</a>
            <a href="#ginger-ale" className="footer__nav-link">Ginger Ale</a>
            <a href="#orange-boy" className="footer__nav-link">Orange Boy</a>
            <a href="#business" className="footer__nav-link">B2B</a>
            <a href="#support" className="footer__nav-link">Support</a>
          </nav>

          <p className="footer__copyright">
            © {new Date().getFullYear()} Eldersons™ Brews. All rights reserved.
          </p>
        </div>
      </div>
    </footer>
  )
}

// Cart Drawer Component
function CartDrawer() {
  const { items, isOpen, setIsOpen, removeItem, updateQuantity, checkout, stockForPack, cartIssue, boxLimitReached } = useCart()

  if (!isOpen) return null

  const lines = getCartLines(items)
  const subtotal = lines.reduce((sum, { pack, quantity }) => sum + pack.price * quantity, 0)

  return (
    <>
      <div className="cart-drawer__overlay" onClick={() => setIsOpen(false)} aria-hidden="true" />
      <aside className="cart-drawer cart-drawer--open" role="dialog" aria-label="Shopping cart" aria-modal="true">
        <div style={{ padding: 'var(--space-6)', borderBottom: '1px solid #eee', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <h3 style={{ fontSize: 'var(--fs-xl)', fontWeight: 'var(--weight-bold)' }}>Cart ({items.length})</h3>
          <button onClick={() => setIsOpen(false)} aria-label="Close cart" style={{ background: 'none', border: 'none', fontSize: 'var(--fs-2xl)', cursor: 'pointer', color: 'var(--color-text)', opacity: 0.5 }}>×</button>
        </div>

        <div style={{ flex: 1, overflow: 'auto', padding: 'var(--space-6)' }}>
          {items.length === 0 ? (
            <p style={{ textAlign: 'center', color: '#999', marginTop: 'var(--space-12)' }}>Your cart is empty</p>
          ) : (
            <ul style={{ listStyle: 'none', display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
              {lines.map(item => {
                const { product, pack } = item
                const available = stockForPack(item.productId, item.packId)
                return (
                  <li key={`${item.productId}-${item.packId}`} style={{ display: 'flex', gap: 'var(--space-4)', alignItems: 'center' }}>
                    <img src={item.productId === 'ginger-ale' ? '/ginger-ale-bottle.png' : '/orange-boy-bottle.png'} alt="" style={{ width: 60, height: 'auto', borderRadius: 'var(--btn-radius)' }} />
                    <div style={{ flex: 1 }}>
                      <div style={{ fontWeight: 'var(--weight-bold)', fontSize: 'var(--fs-sm)' }}>{product?.name} — Box of {pack?.size}</div>
                      <div style={{ fontSize: 'var(--fs-sm)', color: '#666' }}>₹{pack?.price || 0} each</div>
                      {available === 0 && <small className="pack-stock-status">Out of stock</small>}
                      {available > 0 && item.quantity > available && <small className="pack-stock-status">Only {available} available</small>}
                      {boxLimitReached(item.packId) && <small className="pack-stock-status">Max {orderBoxLimits[item.packId]} boxes per order</small>}
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)' }}>
                      <button onClick={() => updateQuantity(item.productId, item.packId, item.quantity - 1)} aria-label="Decrease quantity" style={{ width: 32, height: 32, border: '1px solid #ddd', borderRadius: 'var(--btn-radius)', background: 'white', cursor: 'pointer' }}>−</button>
                      <span style={{ minWidth: 32, textAlign: 'center' }}>{item.quantity}</span>
                      <button disabled={available === null || item.quantity >= available || boxLimitReached(item.packId)} onClick={() => updateQuantity(item.productId, item.packId, item.quantity + 1)} aria-label="Increase quantity" style={{ width: 32, height: 32, border: '1px solid #ddd', borderRadius: 'var(--btn-radius)', background: 'white', cursor: 'pointer' }}>+</button>
                      <button onClick={() => removeItem(item.productId, item.packId)} aria-label="Remove item" style={{ width: 32, height: 32, border: 'none', background: 'none', cursor: 'pointer', color: '#999' }}>×</button>
                    </div>
                  </li>
                )
              })}
            </ul>
          )}
        </div>

        {items.length > 0 && (
          <div style={{ padding: 'var(--space-6)', borderTop: '1px solid #eee', display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 'var(--fs-lg)', fontWeight: 'var(--weight-bold)' }}>
              <span>Subtotal</span>
              <span>₹{subtotal}</span>
            </div>
            {cartIssue && <p role="status">{cartIssue}</p>}
            <button className="btn btn--primary btn--lg" disabled={Boolean(cartIssue)} style={{ width: '100%' }} onClick={checkout}>
              {window.location.pathname === '/checkout' ? 'Return to checkout' : 'Proceed to checkout'}
            </button>
            <button className="btn btn--outline" style={{ width: '100%' }} onClick={() => setIsOpen(false)}>
              Close cart
            </button>
          </div>
        )}
      </aside>
    </>
  )
}

// Main App Component
function CheckoutPage() {
  const { items, setIsOpen, cartIssue, completePurchase } = useCart()
  return <Checkout lines={getCartLines(items)} editCart={() => setIsOpen(true)} stockMessage={cartIssue} onPaid={completePurchase} />
}

function App() {
  const [isCheckout, setIsCheckout] = useState(() => window.location.pathname === '/checkout')

  useEffect(() => {
    const syncPage = () => setIsCheckout(window.location.pathname === '/checkout')
    window.addEventListener('popstate', syncPage)
    return () => window.removeEventListener('popstate', syncPage)
  }, [])

  useEffect(() => {
    document.title = isCheckout ? 'Checkout | Eldersons™ Brews' : 'Eldersons™ Brews'
    if (isCheckout) window.scrollTo({ top: 0, behavior: 'instant' })
  }, [isCheckout])

  useEffect(() => {
    const section = document.getElementById(window.location.hash.slice(1))
    if (section?.matches('.storefront > [id]')) section.scrollIntoView({ behavior: 'instant', block: 'start' })
  }, [])

  function openCheckout() {
    if (window.location.pathname !== '/checkout') {
      window.history.pushState(null, '', '/checkout')
      setIsCheckout(true)
    }
  }

  return (
    <CartProvider openCheckout={openCheckout}>
      {isCheckout ? <CheckoutPage /> : (
        <>
          <Navigation />
          <main className="storefront">
            <Hero />
            <AboutUsSection />
            <FoundersSection />
            <GingerAleSection />
            <OrangeBoySection />
            <LocateUsSection />
            <BusinessSection />
            <SupportSection />
            <FooterSection />
          </main>
        </>
      )}
      <CartDrawer />
    </CartProvider>
  )
}

export default App
