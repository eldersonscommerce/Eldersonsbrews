import React, { useState, useEffect, useRef } from 'react'

// Configuration - Single source of truth for business data
const CONFIG = {
  // Contact information (verify from official website)
  phone: '+91-832-240-XXXX', // TODO: Verify from eldersonsbrews.com
  whatsapp: '91832240XXXX',  // TODO: Verify from eldersonsbrews.com
  email: 'hello@eldersonsbrews.com', // TODO: Verify
  address: {
    line1: 'Eldersons Brews',
    line2: 'Panjim, Goa, India',
  },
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
    { id: 'ginger-ale', label: 'Ginger Ale' },
    { id: 'orange-boy', label: 'Orange Boy' },
    { id: 'locate-us', label: 'Locate Us' },
    { id: 'business', label: 'B2B' },
    { id: 'support', label: 'Support' },
  ],
}

// Cart state management
const CartContext = React.createContext(null)

function CartProvider({ children }) {
  const [items, setItems] = useState([])
  const [isOpen, setIsOpen] = useState(false)

  const addItem = (productId, packId, quantity = 1) => {
    setItems(prev => {
      const existing = prev.find(i => i.productId === productId && i.packId === packId)
      if (existing) {
        return prev.map(i => i === existing ? { ...i, quantity: i.quantity + quantity } : i)
      }
      return [...prev, { productId, packId, quantity }]
    })
    setIsOpen(true)
  }

  const removeItem = (productId, packId) => {
    setItems(prev => prev.filter(i => !(i.productId === productId && i.packId === packId)))
  }

  const updateQuantity = (productId, packId, quantity) => {
    if (quantity <= 0) {
      removeItem(productId, packId)
      return
    }
    setItems(prev => prev.map(i =>
      i.productId === productId && i.packId === packId ? { ...i, quantity } : i
    ))
  }

  const totalItems = items.reduce((sum, i) => sum + i.quantity, 0)

  return (
    <CartContext.Provider value={{ items, isOpen, setIsOpen, addItem, removeItem, updateQuantity, totalItems }}>
      {children}
    </CartContext.Provider>
  )
}

function useCart() {
  const context = React.useContext(CartContext)
  if (!context) throw new Error('useCart must be used within CartProvider')
  return context
}

// Navigation Component
function Navigation() {
  const [scrolled, setScrolled] = useState(false)
  const [visible, setVisible] = useState(false)
  const { totalItems, setIsOpen } = useCart()

  useEffect(() => {
    const handleScroll = () => {
      const scrollY = window.scrollY
      setScrolled(scrollY > 20)
      setVisible(scrollY > 100)
    }
    window.addEventListener('scroll', handleScroll, { passive: true })
    return () => window.removeEventListener('scroll', handleScroll)
  }, [])

  const scrollToSection = (id) => {
    const element = document.getElementById(id)
    if (element) {
      const top = element.getBoundingClientRect().top + window.scrollY
      window.scrollTo({ top, behavior: 'smooth' })
    }
  }

  return (
    <nav className={`nav ${scrolled ? 'nav--scrolled' : ''} ${visible ? 'nav--visible' : ''}`} role="navigation" aria-label="Main navigation">
      <a href="#hero" className="nav__brand" aria-label="Eldersons Brews - Home" onClick={e => { e.preventDefault(); scrollToSection('hero') }}>
        <img src="/es-monogram.png" alt="Eldersons Brews" className="nav__logo" />
      </a>
      <ul className="nav__links">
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
        onClick={() => setIsOpen(true)}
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
function Hero() {
  const { addItem } = useCart()

  return (
    <section id="hero" className="hero" aria-labelledby="hero-title">
      {/* Yellow Eldersons logo at top center with blue shadow */}
      <div className="hero__logo-stack" id="hero-title">
        <img
          src="/logo-yellow-text.png"
          alt="Eldersons Brews"
          className="hero__logo-main"
        />
      </div>

      {/* PC-only left & right bottles with Buy Now buttons */}
      <div className="hero__bottles-stage">
        <div className="hero__bottle-card">
          <img
            src="/ginger-ale-bottle.png"
            alt="Eldersons Ginger Ale"
            className="hero__bottle-card-img"
          />
          <button
            type="button"
            className="btn btn--secondary hero__buy-btn"
            onClick={() => addItem(CONFIG.products.gingerAle.id, CONFIG.products.gingerAle.defaultPack)}
          >
            Buy Now
          </button>
        </div>

        <div className="hero__bottle-card">
          <img
            src="/orange-boy-bottle.png"
            alt="Eldersons Orange Boy"
            className="hero__bottle-card-img"
          />
          <button
            type="button"
            className="btn btn--secondary hero__buy-btn"
            onClick={() => addItem(CONFIG.products.orangeBoy.id, CONFIG.products.orangeBoy.defaultPack)}
          >
            Buy Now
          </button>
        </div>
      </div>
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
          Eldersons is a homegrown soft drink brand from the coast of Goa. Real fruit, real flavour, it’s as simple as that. While everyone else is busy out-functioning each other, we focused on what matters: the ingredients and the taste. And we’ve paid extra careful attention to both to make sure you get what you’re worth.
        </p>
      </div>
    </section>
  )
}

// ============================================================================
// GINGER ALE SECTION
// ============================================================================
function GingerAleSection() {
  const product = CONFIG.products.gingerAle
  const { addItem } = useCart()
  const [selectedPack, setSelectedPack] = useState(
    product.defaultPack || (product.packs && product.packs[0] && product.packs[0].id) || ''
  )

  return (
    <section
      id="ginger-ale"
      className="product product--ginger-ale"
      aria-label="Ginger Ale"
    >
      <img
        src="/section-leaves-right.png"
        alt=""
        className="product__leaves-bg"
        aria-hidden="true"
      />
      <div className="product__layout">
        <div className="product__media product__media--bottle">
          <img
            src="/ginger-ale-bottle.png"
            alt="Eldersons Ginger Ale 200ml Glass Bottle"
            className="product__bottle-img"
          />
        </div>

        <div className="product__content-wrapper">
          <p className="ginger-ale__label">200 ML GLASS BOTTLE</p>
          <p className="ginger-ale__description">
            Tastes light, refreshing and properly gingery with just the right amount of sweetness and saltiness to balance this into the tastiest Ginger Ale you have ever had. Brewed with real ginger from Karnataka.
          </p>
          <ul className="ginger-ale__bullets">
            <li>NO synthetic flavours or colours.</li>
            <li>Only 57 calories.</li>
          </ul>
          <img
            src="/ginger-ingredients.png"
            alt="Ingredients: Carbonated Water, Raw Ginger, Organic Cane Sugar, Salt, Acids and Preservatives, Dried Ginger Extract"
            className="product__ingredients-img"
          />
          <div className="ginger-ale__pack-options">
            {product.packs.map(pack => (
              <button
                key={pack.id}
                className={`pack-option ${selectedPack === pack.id ? 'selected' : ''}`}
                onClick={() => setSelectedPack(pack.id)}
              >
                Box of {pack.size}: Rs. {pack.price}/- (incl GST)
              </button>
            ))}
          </div>
          <div className="ginger-ale__actions">
            <button className="btn btn--primary btn--lg ginger-ale__cart" onClick={() => addItem(product.id, selectedPack)}>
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
            <button className="btn btn--secondary btn--lg ginger-ale__buy" onClick={() => addItem(product.id, selectedPack)}>
              Buy Now
            </button>
          </div>
        </div>

        <div className="product__media product__media--character">
          <img
            src="/right-character.png"
            alt=""
            className="product__character-img"
            aria-hidden="true"
          />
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
  const { addItem } = useCart()
  const [selectedPack, setSelectedPack] = useState(
    product.defaultPack || (product.packs && product.packs[0] && product.packs[0].id) || ''
  )

  return (
    <section
      id="orange-boy"
      className="product product--orange-boy"
      aria-label="Orange Boy"
    >
      <img
        src="/section-leaves-left.png"
        alt=""
        className="product__leaves-bg"
        aria-hidden="true"
      />
      <div className="product__layout">
        <div className="product__media product__media--character">
          <img
            src="/left-character.png"
            alt=""
            className="product__character-img"
            aria-hidden="true"
          />
        </div>

        <div className="product__content-wrapper">
          <p className="ginger-ale__label">200 ML GLASS BOTTLE</p>
          <p className="ginger-ale__description">
            Tastes light, crisp and has a gentle citrus punch which reminds you of Orange, the fruit and not the colour. Made with imported Valencia Oranges from Africa for the most intense orange flavor. Tastes exactly how an orange soft drink should, on a hot sunny day.
          </p>
          <ul className="ginger-ale__bullets">
            <li>NO synthetic flavours or colours.</li>
            <li>Only 69 calories.</li>
          </ul>
          <img
            src="/orange-ingredients.png"
            alt="Ingredients: Carbonated Water, Cold Pressed Orange Juice, Organic Cane Sugar, Acids and Preservatives, Orange Zest, Orange Zest Extract"
            className="product__ingredients-img"
          />
          <div className="ginger-ale__pack-options">
            {product.packs.map(pack => (
              <button
                key={pack.id}
                className={`pack-option ${selectedPack === pack.id ? 'selected' : ''}`}
                onClick={() => setSelectedPack(pack.id)}
              >
                Box of {pack.size}: Rs. {pack.price}/- (incl GST)
              </button>
            ))}
          </div>
          <div className="ginger-ale__actions">
            <button className="btn btn--primary btn--lg ginger-ale__cart" onClick={() => addItem(product.id, selectedPack)}>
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
            <button className="btn btn--secondary btn--lg ginger-ale__buy" onClick={() => addItem(product.id, selectedPack)}>
              Buy Now
            </button>
          </div>
        </div>

        <div className="product__media product__media--bottle">
          <img
            src="/orange-boy-bottle.png"
            alt="Eldersons Orange Boy 200ml Glass Bottle"
            className="product__bottle-img"
          />
        </div>
      </div>
    </section>
  )
}

// ============================================================================
// LOCATE US SECTION (Dynamic Goa Map + Collapsible Details + Admin-Managed Store Lists)
// ============================================================================
const STORES_STORAGE_KEY = 'eldersons_stores_v1'

const DEFAULT_STORES = {
  northGoa: [
    {
      id: 'ng-1',
      name: 'Eldersons Flagship Pantry',
      area: 'Panjim',
      address: '18th June Road, Near Municipal Garden, Panjim, North Goa 403001',
      timings: '10:00 AM – 9:30 PM',
      x: 175,
      y: 235,
    },
    {
      id: 'ng-2',
      name: 'Assagao Craft Corner',
      area: 'Assagao',
      address: 'Bairo Alto, Mapusa–Anjuna Road, Assagao, North Goa 403507',
      timings: '9:30 AM – 10:00 PM',
      x: 152,
      y: 162,
    },
    {
      id: 'ng-3',
      name: 'Mapusa Fresh Mart',
      area: 'Mapusa',
      address: 'Shop 4, Municipal Market Complex, Mapusa, North Goa 403507',
      timings: '9:00 AM – 9:00 PM',
      x: 185,
      y: 150,
    },
    {
      id: 'ng-4',
      name: 'Calangute Beach Provisions',
      area: 'Calangute',
      address: 'Holiday Street, Gauravaddo, Calangute, North Goa 403516',
      timings: '10:00 AM – 11:00 PM',
      x: 146,
      y: 196,
    },
  ],
  southGoa: [
    {
      id: 'sg-1',
      name: 'Margao Heritage Grocers',
      area: 'Margao',
      address: 'Abade Faria Road, Comba, Margao, South Goa 403601',
      timings: '9:00 AM – 9:00 PM',
      x: 245,
      y: 365,
    },
    {
      id: 'sg-2',
      name: 'Vasco Harbour Beverages',
      area: 'Vasco da Gama',
      address: 'Swatantra Path, Near Pilot Point, Vasco, South Goa 403802',
      timings: '10:00 AM – 9:30 PM',
      x: 175,
      y: 300,
    },
    {
      id: 'sg-3',
      name: 'Colva Coast General Store',
      area: 'Colva',
      address: 'Colva Beach Road, 4th Ward, Colva, South Goa 403708',
      timings: '9:30 AM – 10:30 PM',
      x: 215,
      y: 375,
    },
    {
      id: 'sg-4',
      name: 'Palolem Sun & Soda',
      area: 'Canacona',
      address: 'Palolem Beach Road, Canacona, South Goa 403702',
      timings: '10:00 AM – 10:30 PM',
      x: 270,
      y: 475,
    },
  ],
}

function loadStores() {
  try {
    const raw = localStorage.getItem(STORES_STORAGE_KEY)
    if (raw) {
      const parsed = JSON.parse(raw)
      if (parsed && Array.isArray(parsed.northGoa) && Array.isArray(parsed.southGoa)) {
        return parsed
      }
    }
  } catch {
    // fallback to defaults
  }
  return DEFAULT_STORES
}

function LocateUsSection() {
  const [stores, setStores] = useState(loadStores)
  const [activeRegion, setActiveRegion] = useState(null) // null | 'southGoa' | 'northGoa'
  const [detailsCollapsed, setDetailsCollapsed] = useState(false)
  const [hoveredStore, setHoveredStore] = useState(null)
  const [mapFocus, setMapFocus] = useState('all') // 'all' | 'north' | 'south'
  const [adminOpen, setAdminOpen] = useState(false)
  const [adminTab, setAdminTab] = useState('northGoa')
  const [newStore, setNewStore] = useState({ name: '', area: '', address: '', timings: '10:00 AM – 9:30 PM' })
  const [editingId, setEditingId] = useState(null)
  const [editDraft, setEditDraft] = useState({ name: '', area: '', address: '', timings: '' })

  useEffect(() => {
    try {
      localStorage.setItem(STORES_STORAGE_KEY, JSON.stringify(stores))
    } catch {
      // ignore storage errors
    }
  }, [stores])

  const handleOpenRegion = (region) => {
    if (activeRegion === region) {
      setActiveRegion(null)
      setDetailsCollapsed(false)
    } else {
      setActiveRegion(region)
      setDetailsCollapsed(true)
    }
  }

  const handleBackToMap = () => {
    setActiveRegion(null)
    setDetailsCollapsed(false)
  }

  const handleAddStore = (e) => {
    e.preventDefault()
    if (!newStore.name.trim() || !newStore.area.trim()) return
    const isNorth = adminTab === 'northGoa'
    const entry = {
      id: `${adminTab}-${Date.now()}`,
      name: newStore.name.trim(),
      area: newStore.area.trim(),
      address: newStore.address.trim() || `${newStore.area.trim()}, ${isNorth ? 'North Goa' : 'South Goa'}`,
      timings: newStore.timings.trim() || '10:00 AM – 9:30 PM',
      x: isNorth ? 165 + Math.floor(Math.random() * 40 - 20) : 230 + Math.floor(Math.random() * 45 - 20),
      y: isNorth ? 190 + Math.floor(Math.random() * 55 - 25) : 370 + Math.floor(Math.random() * 85 - 40),
    }
    setStores(prev => ({
      ...prev,
      [adminTab]: [...prev[adminTab], entry],
    }))
    setNewStore({ name: '', area: '', address: '', timings: '10:00 AM – 9:30 PM' })
  }

  const handleDeleteStore = (region, id) => {
    setStores(prev => ({
      ...prev,
      [region]: prev[region].filter(s => s.id !== id),
    }))
  }

  const handleStartEdit = (store) => {
    setEditingId(store.id)
    setEditDraft({ name: store.name, area: store.area, address: store.address, timings: store.timings })
  }

  const handleSaveEdit = (region, id) => {
    setStores(prev => ({
      ...prev,
      [region]: prev[region].map(s => (s.id === id ? { ...s, ...editDraft } : s)),
    }))
    setEditingId(null)
  }

  const handleResetStores = () => {
    setStores(DEFAULT_STORES)
  }

  const viewBoxByFocus = {
    all: '60 60 320 480',
    north: '80 75 230 230',
    south: '110 250 260 280',
  }

  const allPins = [
    ...stores.northGoa.map(s => ({ ...s, region: 'northGoa' })),
    ...stores.southGoa.map(s => ({ ...s, region: 'southGoa' })),
  ]

  const activeList = activeRegion ? stores[activeRegion] : []
  const isListOpen = activeRegion !== null

  return (
    <section id="locate-us" className="locate-us" aria-labelledby="locate-us-heading">
      <div className="locate-us__inner container">
        <div className="locate-us__header">
          <h2 id="locate-us-heading" className="locate-us__headline">LOCATE US</h2>
          <p className="locate-us__subheadline">Goa State Store Locator &amp; Pan-India Delivery</p>
        </div>

        {/* Collapsible Map + Right Details Stage */}
        <div className={`locate-us__stage ${isListOpen ? 'locate-us__stage--collapsed' : ''}`}>
          {/* Centre: Dynamic Goa-Only Map */}
          <div className="locate-us__map-card">
            <div className="locate-us__map-toolbar">
              <span className="locate-us__map-badge">GOA STATE ONLY</span>
              <div className="locate-us__zoom-controls" role="group" aria-label="Map region focus">
                <button
                  type="button"
                  className={`locate-us__zoom-btn ${mapFocus === 'all' ? 'active' : ''}`}
                  onClick={() => setMapFocus('all')}
                >
                  All Goa
                </button>
                <button
                  type="button"
                  className={`locate-us__zoom-btn ${mapFocus === 'north' ? 'active' : ''}`}
                  onClick={() => setMapFocus('north')}
                >
                  North
                </button>
                <button
                  type="button"
                  className={`locate-us__zoom-btn ${mapFocus === 'south' ? 'active' : ''}`}
                  onClick={() => setMapFocus('south')}
                >
                  South
                </button>
              </div>
            </div>

            <div className="locate-us__map-canvas">
              <svg
                viewBox={viewBoxByFocus[mapFocus]}
                className="locate-us__svg"
                role="img"
                aria-label="Interactive map of Goa showing North Goa and South Goa store locations"
              >
                <defs>
                  <linearGradient id="goaSeaGrad" x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0%" stopColor="#e8f4fc" />
                    <stop offset="100%" stopColor="#d4ebfb" />
                  </linearGradient>
                </defs>
                <rect x="0" y="0" width="500" height="620" fill="url(#goaSeaGrad)" />

                {/* North Goa silhouette */}
                <path
                  d="M148,92 L188,88 L225,112 L254,142 L265,182 L248,225 L220,250 L180,258 L148,248 L134,210 L138,162 L134,124 Z"
                  className={`goa-region ${mapFocus === 'north' ? 'goa-region--active' : ''}`}
                  onClick={() => setMapFocus(mapFocus === 'north' ? 'all' : 'north')}
                />

                {/* South Goa silhouette */}
                <path
                  d="M148,248 L180,258 L220,250 L248,225 L278,255 L298,312 L308,376 L296,435 L295,495 L268,512 L245,480 L225,430 L198,382 L175,342 L152,302 L154,274 Z"
                  className={`goa-region goa-region--south ${mapFocus === 'south' ? 'goa-region--active' : ''}`}
                  onClick={() => setMapFocus(mapFocus === 'south' ? 'all' : 'south')}
                />

                {/* Region labels */}
                <text x="195" y="130" className="goa-label">NORTH GOA</text>
                <text x="235" y="335" className="goa-label">SOUTH GOA</text>
                <text x="95" y="380" className="goa-sea-label" transform="rotate(-75 95 380)">ARABIAN SEA</text>

                {/* Dynamic Store Pins */}
                {allPins.map(pin => {
                  const isActive = hoveredStore && hoveredStore.id === pin.id
                  return (
                    <g
                      key={pin.id}
                      transform={`translate(${pin.x}, ${pin.y})`}
                      className={`goa-pin ${isActive ? 'goa-pin--active' : ''}`}
                      onMouseEnter={() => setHoveredStore(pin)}
                      onClick={() => setHoveredStore(pin)}
                    >
                      <circle r="12" className="goa-pin__pulse" />
                      <circle r="6" className="goa-pin__dot" />
                    </g>
                  )
                })}
              </svg>

              {hoveredStore && (
                <div className="locate-us__tooltip" role="status">
                  <strong>{hoveredStore.name}</strong>
                  <span>{hoveredStore.area} • {hoveredStore.timings}</span>
                  <small>{hoveredStore.address}</small>
                </div>
              )}
            </div>
          </div>

          {/* Right: Collapsible Shipping & Store Details */}
          <aside className={`locate-us__details ${detailsCollapsed || isListOpen ? 'locate-us__details--collapsed' : ''}`}>
            <button
              type="button"
              className="locate-us__collapse-toggle"
              onClick={() => setDetailsCollapsed(prev => !prev)}
              aria-expanded={!detailsCollapsed}
            >
              <span>SHIPPING &amp; AVAILABILITY</span>
              <span>{detailsCollapsed ? '+' : '−'}</span>
            </button>

            {!detailsCollapsed && !isListOpen && (
              <div className="locate-us__details-body">
                <div className="locate-us__info-block">
                  <h3>We Ship Across India</h3>
                  <p>
                    Craving Eldersons outside Goa? Order online anytime — we deliver across India straight from our coastal brewery to your doorstep.
                  </p>
                </div>
                <div className="locate-us__info-block">
                  <h3>Find Us in Stores Across Goa</h3>
                  <p>
                    Prefer picking up chilled bottles locally? Eldersons is stocked at partner stores, bottle shops, and cafes across North &amp; South Goa.
                  </p>
                </div>
                <div className="locate-us__stats">
                  <div className="locate-us__stat">
                    <strong>{stores.northGoa.length}</strong>
                    <span>North Goa Stores</span>
                  </div>
                  <div className="locate-us__stat">
                    <strong>{stores.southGoa.length}</strong>
                    <span>South Goa Stores</span>
                  </div>
                </div>
              </div>
            )}
          </aside>
        </div>

        {/* Two Store List Trigger Buttons Below Map */}
        <div className="locate-us__tabs">
          <button
            type="button"
            className={`btn btn--lg ${activeRegion === 'southGoa' ? 'btn--primary' : 'btn--secondary'} locate-us__tab-btn`}
            onClick={() => handleOpenRegion('southGoa')}
            aria-expanded={activeRegion === 'southGoa'}
          >
            South Goa Stores ({stores.southGoa.length})
          </button>
          <button
            type="button"
            className={`btn btn--lg ${activeRegion === 'northGoa' ? 'btn--primary' : 'btn--secondary'} locate-us__tab-btn`}
            onClick={() => handleOpenRegion('northGoa')}
            aria-expanded={activeRegion === 'northGoa'}
          >
            North Goa Stores ({stores.northGoa.length})
          </button>
        </div>

        {/* Expanded Store List Panel (opens when either button is tapped) */}
        {isListOpen && (
          <div className="locate-us__store-panel" role="region" aria-label={activeRegion === 'southGoa' ? 'South Goa Stores' : 'North Goa Stores'}>
            <div className="locate-us__store-panel-header">
              <div>
                <h3>{activeRegion === 'southGoa' ? 'SOUTH GOA STORES' : 'NORTH GOA STORES'}</h3>
                <p>Chilled bottles available in-store</p>
              </div>
              <div className="locate-us__store-panel-actions">
                <button type="button" className="btn btn--outline" onClick={handleBackToMap}>
                  ← Back to Goa Map
                </button>
                <button type="button" className="btn btn--secondary" onClick={() => { setAdminTab(activeRegion); setAdminOpen(true) }}>
                  Admin Portal
                </button>
              </div>
            </div>

            {activeList.length === 0 ? (
              <p className="locate-us__empty">No stores listed in this region yet. Add stores via the Admin Portal.</p>
            ) : (
              <ul className="locate-us__store-grid">
                {activeList.map(store => (
                  <li key={store.id} className="locate-us__store-card">
                    <span className="locate-us__store-area">{store.area}</span>
                    <h4>{store.name}</h4>
                    <p>{store.address}</p>
                    <span className="locate-us__store-timings">{store.timings}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}

        <div className="locate-us__admin-bar">
          <button type="button" className="locate-us__admin-trigger" onClick={() => setAdminOpen(true)}>
            Manage Stores (Admin Portal)
          </button>
        </div>
      </div>

      {/* Admin Portal Modal for updating North & South Goa store lists */}
      {adminOpen && (
        <div className="locate-admin__overlay" role="dialog" aria-modal="true" aria-label="Store Admin Portal">
          <div className="locate-admin__modal">
            <div className="locate-admin__header">
              <h3>STORE ADMIN PORTAL</h3>
              <button type="button" className="locate-admin__close" onClick={() => setAdminOpen(false)} aria-label="Close Admin Portal">×</button>
            </div>

            <div className="locate-admin__tabs">
              <button
                type="button"
                className={`pack-option ${adminTab === 'northGoa' ? 'selected' : ''}`}
                onClick={() => { setAdminTab('northGoa'); setEditingId(null) }}
              >
                North Goa Stores ({stores.northGoa.length})
              </button>
              <button
                type="button"
                className={`pack-option ${adminTab === 'southGoa' ? 'selected' : ''}`}
                onClick={() => { setAdminTab('southGoa'); setEditingId(null) }}
              >
                South Goa Stores ({stores.southGoa.length})
              </button>
            </div>

            <form className="locate-admin__form" onSubmit={handleAddStore}>
              <input
                type="text"
                placeholder="Store Name *"
                value={newStore.name}
                onChange={e => setNewStore(prev => ({ ...prev, name: e.target.value }))}
                required
              />
              <input
                type="text"
                placeholder="Area (e.g. Panjim, Margao) *"
                value={newStore.area}
                onChange={e => setNewStore(prev => ({ ...prev, area: e.target.value }))}
                required
              />
              <input
                type="text"
                placeholder="Full Address"
                value={newStore.address}
                onChange={e => setNewStore(prev => ({ ...prev, address: e.target.value }))}
              />
              <input
                type="text"
                placeholder="Timings"
                value={newStore.timings}
                onChange={e => setNewStore(prev => ({ ...prev, timings: e.target.value }))}
              />
              <button type="submit" className="btn btn--primary">Add Store</button>
            </form>

            <ul className="locate-admin__list">
              {stores[adminTab].map(store => (
                <li key={store.id} className="locate-admin__item">
                  {editingId === store.id ? (
                    <div className="locate-admin__edit-row">
                      <input value={editDraft.name} onChange={e => setEditDraft(p => ({ ...p, name: e.target.value }))} placeholder="Name" />
                      <input value={editDraft.area} onChange={e => setEditDraft(p => ({ ...p, area: e.target.value }))} placeholder="Area" />
                      <input value={editDraft.address} onChange={e => setEditDraft(p => ({ ...p, address: e.target.value }))} placeholder="Address" />
                      <input value={editDraft.timings} onChange={e => setEditDraft(p => ({ ...p, timings: e.target.value }))} placeholder="Timings" />
                      <div className="locate-admin__item-btns">
                        <button type="button" className="pack-option selected" onClick={() => handleSaveEdit(adminTab, store.id)}>Save</button>
                        <button type="button" className="pack-option" onClick={() => setEditingId(null)}>Cancel</button>
                      </div>
                    </div>
                  ) : (
                    <>
                      <div>
                        <strong>{store.name}</strong> <span>({store.area})</span>
                        <div className="locate-admin__addr">{store.address} • {store.timings}</div>
                      </div>
                      <div className="locate-admin__item-btns">
                        <button type="button" className="pack-option" onClick={() => handleStartEdit(store)}>Edit</button>
                        <button type="button" className="pack-option" onClick={() => handleDeleteStore(adminTab, store.id)}>Delete</button>
                      </div>
                    </>
                  )}
                </li>
              ))}
            </ul>

            <div className="locate-admin__footer">
              <button type="button" className="locate-us__admin-trigger" onClick={handleResetStores}>
                Reset to Default Goa Stores
              </button>
              <button type="button" className="btn btn--secondary" onClick={() => setAdminOpen(false)}>
                Done
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  )
}

// B2B Section
function BusinessSection() {
  const [enquiry, setEnquiry] = useState({
    name: '', business: '', phone: '', email: '', type: '', message: ''
  })
  const [submitted, setSubmitted] = useState(false)

  const handleChange = (field) => (e) => setEnquiry(prev => ({ ...prev, [field]: e.target.value }))

  const handleSubmit = () => {
    setSubmitted(true)
  }

  const scrollToSupport = () => {
    const el = document.getElementById('support')
    if (el) {
      const nav = document.querySelector('.nav')
      const navHeight = nav?.classList.contains('nav--scrolled') ? 72 : 80
      const top = el.getBoundingClientRect().top + window.scrollY - navHeight
      window.scrollTo({ top, behavior: 'smooth' })
    }
  }

  return (
    <section id="business" className="b2b section--spacious" aria-labelledby="b2b-headline">
      <div className="b2b__inner container">
        <h2 id="b2b-headline" className="b2b__headline">B2B</h2>
        <p className="b2b__copy">
          We're looking for retailers, restaurants, distributors, and partners who share our passion for exceptional beverages.
          Let's build something great together.
        </p>
        <div className="b2b__actions btn-group">
          <a
            href={`tel:${CONFIG.phone}`}
            className="btn btn--primary btn--lg"
            aria-label={`Call us at ${CONFIG.phone}`}
          >
            CALL US
          </a>
          <a
            href={`https://wa.me/${CONFIG.whatsapp}`}
            target="_blank"
            rel="noopener noreferrer"
            className="btn btn--secondary btn--lg"
            aria-label="Chat with us on WhatsApp"
          >
            CHAT WITH US
          </a>
        </div>

        {submitted ? (
          <p className="b2b-form__thanks">Thanks, we'll get back to you.</p>
        ) : (
          <div className="b2b-form">
            <div className="b2b-form__row">
              <label className="b2b-form__label">
                Name
                <input className="b2b-form__input" type="text" value={enquiry.name} onChange={handleChange('name')} />
              </label>
              <label className="b2b-form__label">
                Business name
                <input className="b2b-form__input" type="text" value={enquiry.business} onChange={handleChange('business')} />
              </label>
            </div>
            <div className="b2b-form__row">
              <label className="b2b-form__label">
                Phone
                <input className="b2b-form__input" type="tel" value={enquiry.phone} onChange={handleChange('phone')} />
              </label>
              <label className="b2b-form__label">
                Email
                <input className="b2b-form__input" type="email" value={enquiry.email} onChange={handleChange('email')} />
              </label>
            </div>
            <label className="b2b-form__label">
              Enquiry type
              <select className="b2b-form__input b2b-form__select" value={enquiry.type} onChange={handleChange('type')}>
                <option value="">Select…</option>
                <option value="custom-order">Custom order</option>
                <option value="store-partnership">Store partnership</option>
              </select>
            </label>
            <label className="b2b-form__label">
              Message
              <textarea className="b2b-form__input b2b-form__textarea" rows="4" value={enquiry.message} onChange={handleChange('message')} />
            </label>
            <button className="btn btn--primary btn--lg b2b-form__submit" onClick={handleSubmit}>SEND ENQUIRY</button>
          </div>
        )}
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
              href={`tel:${CONFIG.phone}`}
              className="support__option support__option--image"
              aria-label="Call us"
            >
              <img
                src="/call-btn.png"
                alt="Call Us"
                className="support__option-img"
                loading="lazy"
              />
            </a>
            <svg className="support__option-icon-outside" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z" />
            </svg>
          </div>

          <div className="support__option-group">
            <a
              href={`https://wa.me/${CONFIG.whatsapp}`}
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
            </a>
            <svg className="support__option-icon-outside" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z" />
            </svg>
          </div>

          <div className="support__option-group">
            <a
              href="#"
              className="support__option support__option--image"
              aria-label="Order Enquiries"
            >
              <img
                src="/order-enq-btn.png"
                alt="Order Enquiries"
                className="support__option-img"
                loading="lazy"
              />
            </a>
            <svg className="support__option-icon-outside" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M21 12V7H5a2 2 0 0 1 0-4h14v4" />
              <path d="M3 5v14a2 2 0 0 0 2 2h16v-5" />
              <path d="M18 12a2 2 0 0 0 0 4 2 2 0 0 0 4-4v-4a2 2 0 0 0-4 4z" />
            </svg>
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
        <h2 id="contact-heading" className="visually-hidden">Contact & Location</h2>

        <div className="location">
          <div className="location__info">
            <h3 className="location__title">FIND US</h3>
            <address className="location__address">
              <div>{CONFIG.address.line1}</div>
              <div>{CONFIG.address.line2}</div>
            </address>

            <div className="location__contact">
              <a href={`tel:${CONFIG.phone}`} className="location__contact-item">
                <svg className="location__contact-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                  <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z" />
                </svg>
                <span>{CONFIG.phone}</span>
              </a>

              <a href={`https://wa.me/${CONFIG.whatsapp}`} target="_blank" rel="noopener noreferrer" className="location__contact-item">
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
                <span>{CONFIG.email}</span>
              </a>
            </div>
          </div>

          <div className="location__map">
            <iframe
              title="Eldersons Brews Location"
              src="https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d3887.XXXXXXXX!2d73.XXXX!3d15.XXXX!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x0%3A0x0!2zMTXCsDMwJzAwLjAiTiA3M8KwMjQnMDAuMCJF!5e0!3m2!1sen!2sin!4vXXXXXXXX"
              loading="lazy"
              referrerPolicy="no-referrer-when-downgrade"
              aria-label="Map showing Eldersons Brews location"
            ></iframe>
          </div>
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

        <div className="footer" role="contentinfo">
          <div className="footer__inner">
            <img src="/logo-bold.png" alt="Eldersons Brews" className="footer__logo" style={{ filter: 'brightness(0) invert(1)' }} />

            <nav className="footer__nav" aria-label="Footer navigation">
              <a href="#hero" className="footer__nav-link">Home</a>
              <a href="#ginger-ale" className="footer__nav-link">Ginger Ale</a>
              <a href="#orange-boy" className="footer__nav-link">Orange Boy</a>
              <a href="#business" className="footer__nav-link">B2B</a>
              <a href="#support" className="footer__nav-link">Support</a>
            </nav>

            <p className="footer__copyright">
              © {new Date().getFullYear()} Eldersons Brews. All rights reserved.
            </p>
          </div>
        </div>
      </div>
    </footer>
  )
}

// Cart Drawer Component
function CartDrawer() {
  const { items, isOpen, setIsOpen, removeItem, updateQuantity } = useCart()

  if (!isOpen) return null

  const findProduct = (id) => Object.values(CONFIG.products).find(p => p.id === id)

  const subtotal = items.reduce((sum, item) => {
    const product = findProduct(item.productId)
    const pack = product?.packs.find(p => p.id === item.packId)
    return sum + (pack?.price || 0) * item.quantity
  }, 0)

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
              {items.map((item, index) => {
                const product = findProduct(item.productId)
                const pack = product?.packs.find(p => p.id === item.packId)
                return (
                  <li key={`${item.productId}-${item.packId}-${index}`} style={{ display: 'flex', gap: 'var(--space-4)', alignItems: 'center' }}>
                    <img src={item.productId === 'ginger-ale' ? '/ginger-ale-bottle.png' : '/orange-boy-bottle.png'} alt="" style={{ width: 60, height: 'auto', borderRadius: 'var(--btn-radius)' }} />
                    <div style={{ flex: 1 }}>
                      <div style={{ fontWeight: 'var(--weight-bold)', fontSize: 'var(--fs-sm)' }}>{product?.name} — Box of {pack?.size}</div>
                      <div style={{ fontSize: 'var(--fs-sm)', color: '#666' }}>₹{pack?.price || 0} each</div>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)' }}>
                      <button onClick={() => updateQuantity(item.productId, item.packId, item.quantity - 1)} aria-label="Decrease quantity" style={{ width: 32, height: 32, border: '1px solid #ddd', borderRadius: 'var(--btn-radius)', background: 'white', cursor: 'pointer' }}>−</button>
                      <span style={{ minWidth: 32, textAlign: 'center' }}>{item.quantity}</span>
                      <button onClick={() => updateQuantity(item.productId, item.packId, item.quantity + 1)} aria-label="Increase quantity" style={{ width: 32, height: 32, border: '1px solid #ddd', borderRadius: 'var(--btn-radius)', background: 'white', cursor: 'pointer' }}>+</button>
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
            <button className="btn btn--primary btn--lg" style={{ width: '100%' }} onClick={() => { /* checkout logic */ }}>
              PROCEED TO CHECKOUT
            </button>
            <button className="btn btn--outline" style={{ width: '100%' }} onClick={() => setIsOpen(false)}>
              CONTINUE SHOPPING
            </button>
          </div>
        )}
      </aside>
    </>
  )
}

// Main App Component
function App() {
  return (
    <CartProvider>
      <Navigation />
      <main>
        <Hero />
        <AboutUsSection />
        <GingerAleSection />
        <OrangeBoySection />
        <LocateUsSection />
        <BusinessSection />
        <SupportSection />
        <FooterSection />
      </main>
      <CartDrawer />
    </CartProvider>
  )
}

export default App