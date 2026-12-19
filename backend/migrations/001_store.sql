CREATE TABLE eldersons.product_packs (
    product_id TEXT NOT NULL,
    pack_id TEXT NOT NULL,
    product_name TEXT NOT NULL,
    pack_size INTEGER NOT NULL CHECK (pack_size > 0),
    unit_price_paise INTEGER NOT NULL CHECK (unit_price_paise > 0),
    PRIMARY KEY (product_id, pack_id)
);

CREATE TABLE eldersons.shipping_pins (
    postal_code TEXT PRIMARY KEY CHECK (postal_code ~ '^[1-9][0-9]{5}$'),
    area TEXT NOT NULL,
    fee_paise INTEGER NOT NULL CHECK (fee_paise >= 0)
);

CREATE TABLE eldersons.orders (
    id UUID PRIMARY KEY,
    idempotency_key UUID NOT NULL UNIQUE,
    request_hash TEXT NOT NULL,
    customer JSONB NOT NULL,
    shipping_area TEXT NOT NULL,
    currency TEXT NOT NULL DEFAULT 'INR' CHECK (currency = 'INR'),
    status TEXT NOT NULL DEFAULT 'pending_payment',
    subtotal_paise BIGINT NOT NULL CHECK (subtotal_paise > 0),
    shipping_fee_paise INTEGER NOT NULL CHECK (shipping_fee_paise >= 0),
    total_paise BIGINT GENERATED ALWAYS AS (subtotal_paise + shipping_fee_paise) STORED,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE eldersons.order_items (
    order_id UUID NOT NULL REFERENCES eldersons.orders (id),
    product_id TEXT NOT NULL,
    pack_id TEXT NOT NULL,
    product_name TEXT NOT NULL,
    pack_size INTEGER NOT NULL CHECK (pack_size > 0),
    unit_price_paise INTEGER NOT NULL CHECK (unit_price_paise > 0),
    quantity INTEGER NOT NULL CHECK (quantity > 0),
    PRIMARY KEY (order_id, product_id, pack_id)
);

INSERT INTO eldersons.product_packs
    (product_id, pack_id, product_name, pack_size, unit_price_paise)
VALUES
    ('ginger-ale', 'pack-4', 'Ginger Ale', 4, 31200),
    ('ginger-ale', 'pack-16', 'Ginger Ale', 16, 124800),
    ('orange-boy', 'pack-4', 'Orange Boy', 4, 31200),
    ('orange-boy', 'pack-16', 'Orange Boy', 16, 124800);
