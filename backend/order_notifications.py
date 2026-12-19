import json
import os
from urllib.request import Request, urlopen

from db import database


def send_order_notification(order_id):
    api_key = os.getenv("RESEND_API_KEY", "").strip()
    sender = os.getenv("ORDER_EMAIL_FROM", "").strip()
    if not api_key or not sender:
        return

    with database() as db:
        order = db.execute("""
            SELECT total_paise, customer FROM eldersons.orders
            WHERE id = %s AND status = 'paid' AND order_notification_sent_at IS NULL
              AND left(razorpay_key_id, 9) = 'rzp_live_'
            FOR UPDATE
        """, (order_id,)).fetchone()
        if order is None:
            return

        items = db.execute("""
            SELECT product_name, pack_size, quantity FROM eldersons.order_items
            WHERE order_id = %s ORDER BY product_id, pack_size
        """, (order_id,)).fetchall()
        lines = [
            f"{item['product_name']} — Box of {item['pack_size']} × {item['quantity']}"
            for item in items
        ]
        customer = order["customer"]
        address = ", ".join(
            customer[field] for field in ("address", "city", "state", "postalCode") if customer.get(field)
        )
        rupees, paise = divmod(order["total_paise"], 100)
        body = "\n".join([
            f"Order: {str(order_id)[:8].upper()}",
            *lines,
            f"Total paid: ₹{rupees:,}.{paise:02d}",
            "",
            f"Customer: {customer.get('name') or 'Unavailable'}",
            f"Email: {customer.get('email') or 'Unavailable'}",
            f"Phone: {customer.get('phone') or 'Unavailable'}",
            f"Delivery address: {address or 'Unavailable'}",
            "",
            "View order details at https://www.eldersonsbrews.com/admin",
        ])
        request = Request(
            "https://api.resend.com/emails",
            data=json.dumps({
                "from": sender,
                "to": ["eldersonscommerce@gmail.com"],
                "subject": f"Order Confirmed — {str(order_id)[:8].upper()}",
                "text": body,
            }).encode(),
            headers={
                "Authorization": f"Bearer {api_key}",
                "Content-Type": "application/json",
                "Idempotency-Key": f"eldersons-order/{order_id}",
            },
        )
        with urlopen(request, timeout=5):
            pass
        db.execute("""
            UPDATE eldersons.orders SET order_notification_sent_at = now() WHERE id = %s
        """, (order_id,))
