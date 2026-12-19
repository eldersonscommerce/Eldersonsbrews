CREATE TABLE eldersons.stock_adjustments (
    id UUID PRIMARY KEY,
    product_id TEXT NOT NULL,
    pack_id TEXT NOT NULL,
    box_delta BIGINT NOT NULL CHECK (box_delta <> 0),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    FOREIGN KEY (product_id, pack_id) REFERENCES eldersons.product_packs (product_id, pack_id)
);

CREATE INDEX stock_adjustments_pack_idx ON eldersons.stock_adjustments (product_id, pack_id);
