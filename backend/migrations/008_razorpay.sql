ALTER TABLE eldersons.orders
    ADD COLUMN razorpay_order_id TEXT UNIQUE,
    ADD COLUMN razorpay_key_id TEXT,
    ADD COLUMN razorpay_payment_id TEXT UNIQUE,
    ADD COLUMN paid_at TIMESTAMPTZ;
