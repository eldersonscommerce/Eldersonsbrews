import React, { useRef, useState } from 'react'

export function LandingPackButton({ pack, selected, bestseller, soldOut, choosePack, active = true, mobile = false }) {
  return (
    <div className="hero__pack">
      <button
        type="button"
        className={mobile ? `pack-option${selected ? ' selected' : ''}` : 'hero__pack-choice'}
        aria-pressed={selected}
        disabled={soldOut}
        tabIndex={active ? undefined : -1}
        onClick={() => choosePack(pack.id)}
      >
        <span>
          Box of {pack.size}
          {bestseller && !soldOut && (
            <span className="hero__star">
              <span aria-hidden="true">&#9733;</span>
              <span className="hero__star-tip">Bestseller</span>
            </span>
          )}
        </span>
        <span className="hero__pack-price">
          <strong>&#8377;{pack.price.toLocaleString('en-IN')}</strong> <small>incl. tax</small>
        </span>
      </button>
      {soldOut && <small className="pack-stock-status">Out of stock</small>}
    </div>
  )
}

export function LandingBuyLink({ product, active = true, className = 'btn btn--secondary hero__buy-btn' }) {
  return (
    <a href={`#${product.id}`} className={className} tabIndex={active ? undefined : -1} aria-label={`Buy Now: ${product.name}`}>
      Buy Now<span className="hero__buy-product"> {product.name}</span>
    </a>
  )
}

const comingSoonProducts = [
  { id: 'bitter-lemon', name: 'Bitter Lemon', comingSoon: true },
  { id: 'jamun-soda', name: 'Jamun Soda', comingSoon: true },
]

export function MobileFlavours({ products, photos, PurchaseControls }) {
  const track = useRef(null)
  const [active, setActive] = useState(0)
  const allProducts = [...products, ...comingSoonProducts]

  function selectFlavour(index) {
    const carousel = track.current
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    carousel.scrollTo({ left: index * carousel.clientWidth, behavior: reduceMotion ? 'instant' : 'smooth' })
  }

  function updateActive(event) {
    const carousel = event.currentTarget
    const index = Math.round(carousel.scrollLeft / carousel.clientWidth)
    const next = Math.max(0, Math.min(allProducts.length - 1, index))
    if (next !== active) setActive(next)
  }

  return (
    <div className="mobile-flavours" role="region" aria-label="Shop flavours">
      <div className="mobile-flavours__hint">
        {active > 0 && <span aria-hidden="true">←</span>}
        Swipe
        {active < allProducts.length - 1 && <span aria-hidden="true">→</span>}
      </div>
      <div
        className="mobile-flavours__track"
        ref={track}
        onScroll={updateActive}
      >
        {allProducts.map((product, index) => {
          if (product.comingSoon) {
            return (
              <article
                className={`mobile-flavours__slide mobile-flavours__slide--coming-soon`}
                aria-label={`Coming soon: ${product.name}`}
                aria-hidden={active !== index}
                key={product.id}
              >
                <img
                  className="mobile-flavours__photo mobile-flavours__photo--coming-soon"
                  src="/brand-placeholder.png"
                  alt={`Eldersons™ ${product.name} coming soon`}
                  loading="lazy"
                />
                <h2 className="mobile-flavours__title">Eldersons<sup>™</sup> {product.name}</h2>
                <div className="mobile-flavours__swipe-indicator" role="group" aria-label="Slide position">
                  {allProducts.map((_, dotIndex) => (
                    <button
                      key={dotIndex}
                      type="button"
                      className={`mobile-flavours__dot${dotIndex === active ? ' mobile-flavours__dot--active' : ''}`}
                      aria-label={`Go to slide ${dotIndex + 1}`}
                      aria-current={dotIndex === active ? 'true' : undefined}
                      onClick={() => selectFlavour(dotIndex)}
                    />
                  ))}
                </div>
                <p className="mobile-flavours__coming-soon">Coming soon</p>
              </article>
            )
          }
          return (
            <article
              className={`mobile-flavours__slide mobile-flavours__slide--${product.id}`}
              aria-label={product.name}
              aria-hidden={active !== index}
              key={product.id}
            >
              <img
                className="mobile-flavours__photo"
                src={photos[product.id][0]}
                alt={`Eldersons™ ${product.name} bottle`}
                loading="lazy"
              />
              <h2 className="mobile-flavours__title">Eldersons<sup>™</sup> {product.name}</h2>
              <div className="mobile-flavours__swipe-indicator" role="group" aria-label="Slide position">
                {allProducts.map((_, dotIndex) => (
                  <button
                    key={dotIndex}
                    type="button"
                    className={`mobile-flavours__dot${dotIndex === active ? ' mobile-flavours__dot--active' : ''}`}
                    aria-label={`Go to slide ${dotIndex + 1}`}
                    aria-current={dotIndex === active ? 'true' : undefined}
                    onClick={() => selectFlavour(dotIndex)}
                  />
                ))}
              </div>
              <PurchaseControls product={product} active={index === active} preview />
            </article>
          )
        })}
      </div>
    </div>
  )
}

export function ProductTitle({ name, className }) {
  return (
    <header className={`product__intro ${className}`}>
      <h2>
        <span className="product__heading-name">{name}</span>
      </h2>
    </header>
  )
}

const ingredientIcons = {
  water: 'M5 8h14l-2 12H7L5 8Zm2 5h10m-6-9h.01m4 1h.01m2-3h.01',
  ginger: 'M6 17c-2-1-2-4 0-5l3-1-1-3c-1-2 2-4 4-2l2 4 3-2c2-1 4 2 2 4l-3 3 2 2c2 2-1 4-3 3l-4-3-3 2c-2 1-4-1-2-2Z',
  sugar: 'M5 7 12 4l7 3v10l-7 3-7-3V7Zm0 0 7 3 7-3M12 10v10',
  salt: 'M8 9h8l2 11H6L8 9Zm1 0V5h6v4m-4 4h.01m2 3h.01',
  acid: 'M10 3h4m-3 0v7L5 18a2 2 0 0 0 2 3h10a2 2 0 0 0 2-3l-6-8V3M8 15h8',
  extract: 'M12 3c2 4 6 7 6 11a6 6 0 0 1-12 0c0-4 4-7 6-11Zm-3 11a3 3 0 0 0 3 3',
  orange: 'M12 7c-4-1-8 2-8 6a8 8 0 0 0 16 0c0-4-4-7-8-6Zm0 0c0-3 2-5 5-5m-9 13h.01m4 2h.01',
  zest: 'M5 15c0-5 4-9 9-9 4 0 6 2 6 5s-2 5-5 5c-2 0-4-1-4-3s1-3 3-3M5 15c0 3 2 5 5 5',
}

export function ProductIngredients({ items }) {
  return (
    <div className="ingredients">
      <h3>Ingredients</h3>
      <ul>
        {items.map(([icon, label]) => (
          <li key={label}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d={ingredientIcons[icon]} />
            </svg>
            <span>{label}</span>
          </li>
        ))}
      </ul>
    </div>
  )
}
