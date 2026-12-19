def pack_inventory(db):
    return db.execute("""
        WITH added AS (
            SELECT product_id, pack_id, sum(boxes) AS boxes
            FROM eldersons.stock_additions WHERE pack_id IS NOT NULL GROUP BY product_id, pack_id
        ), adjusted AS (
            SELECT product_id, pack_id, sum(box_delta) AS boxes
            FROM eldersons.stock_adjustments GROUP BY product_id, pack_id
        ), sold AS (
            SELECT i.product_id, i.pack_id, sum(i.quantity) AS boxes
            FROM eldersons.order_items i JOIN eldersons.orders o ON o.id = i.order_id
            WHERE o.status = 'paid' GROUP BY i.product_id, i.pack_id
        )
        SELECT p.product_id, p.product_name, p.pack_id, p.pack_size,
               coalesce(s.boxes, 0) AS sold,
               (coalesce(a.boxes, 0) + coalesce(j.boxes, 0) - coalesce(s.boxes, 0))::bigint AS in_stock
        FROM eldersons.product_packs p
        LEFT JOIN added a USING (product_id, pack_id)
        LEFT JOIN adjusted j USING (product_id, pack_id)
        LEFT JOIN sold s USING (product_id, pack_id)
        ORDER BY p.product_name, p.product_id, p.pack_size
    """).fetchall()
