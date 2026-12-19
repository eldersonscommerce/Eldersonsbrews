CREATE TABLE eldersons.stock_additions (
    id UUID PRIMARY KEY,
    product_id TEXT NOT NULL,
    bottles INTEGER NOT NULL CHECK (bottles > 0),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX stock_additions_product_id_idx ON eldersons.stock_additions (product_id);
