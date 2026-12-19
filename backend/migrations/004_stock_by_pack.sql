ALTER TABLE eldersons.stock_additions
    ADD COLUMN pack_id TEXT,
    ADD COLUMN boxes INTEGER,
    ADD CONSTRAINT stock_additions_pack_fk
        FOREIGN KEY (product_id, pack_id) REFERENCES eldersons.product_packs (product_id, pack_id),
    ADD CONSTRAINT stock_additions_pack_quantity
        CHECK (
            (pack_id IS NULL AND boxes IS NULL)
            OR (pack_id IS NOT NULL AND boxes IS NOT NULL AND boxes > 0)
        );
