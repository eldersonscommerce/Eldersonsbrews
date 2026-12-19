import hashlib
import hmac
import json
import logging
import os
from base64 import b64encode
from typing import Annotated
from urllib.error import URLError
from urllib.parse import urlencode
from urllib.request import Request as HttpRequest, urlopen
from uuid import UUID

from fastapi import APIRouter, Header, HTTPException, Request
from pydantic import BaseModel, StringConstraints
from starlette.concurrency import run_in_threadpool

from db import database
from order_notifications import send_order_notification
from stock import pack_inventory

router = APIRouter(prefix="/api/payments/razorpay")
logger = logging.getLogger(__name__)


def credentials():
    key = os.getenv("RAZORPAY_KEY_ID", "").strip()
    secret = os.getenv("RAZORPAY_KEY_SECRET", "").strip()
    live_enabled = os.getenv("RAZORPAY_ALLOW_LIVE", "").lower() == "true"
    if not secret or not (key.startswith("rzp_test_") or (live_enabled and key.startswith("rzp_live_"))):
        raise HTTPException(503, "Online payment is currently unavailable.")
    return key, secret


def gateway(path, auth, payload=None):
    authorization = b64encode(f"{auth[0]}:{auth[1]}".encode()).decode()
    request = HttpRequest(
        f"https://api.razorpay.com/v1/{path}",
        data=json.dumps(payload).encode() if payload is not None else None,
        headers={"Authorization": f"Basic {authorization}", "Content-Type": "application/json"},
    )
    try:
        with urlopen(request, timeout=10) as response:
            return json.load(response)
    except (URLError, OSError, ValueError):
        raise HTTPException(502, "Razorpay is unavailable. Please try again.") from None


def require_stock(db, items):
    counts = {(pack["product_id"], pack["pack_id"]): pack["in_stock"] for pack in pack_inventory(db)}
    return all(counts.get((item["product_id"], item["pack_id"]), 0) >= item["quantity"] for item in items)


def begin_checkout(order_id, auth):
    with database() as db:
        order = db.execute("""
            SELECT id, status, currency, total_paise, razorpay_order_id, razorpay_key_id
            FROM eldersons.orders WHERE id = %s FOR UPDATE
        """, (order_id,)).fetchone()
        if order["status"] in ("paid", "payment_review"):
            return {"id": order_id, "status": order["status"]}
        if order["razorpay_key_id"] and order["razorpay_key_id"] != auth[0]:
            raise HTTPException(409, "This checkout belongs to a different payment environment.")
        items = db.execute("""
            SELECT product_id, pack_id, quantity FROM eldersons.order_items WHERE order_id = %s
        """, (order_id,)).fetchall()
        if not require_stock(db, items):
            raise HTTPException(409, "Your cart exceeds the available stock. Please update it.")
        remote_id = order["razorpay_order_id"]
        if not remote_id:
            receipt = order_id.hex
            found = gateway("orders?" + urlencode({"receipt": receipt}), auth).get("items", [])
            remote = found[0] if found else gateway("orders", auth, {
                "amount": order["total_paise"], "currency": order["currency"], "receipt": receipt,
            })
            remote_id = remote.get("id")
            if not remote_id or remote.get("receipt") != receipt or remote.get("amount") != order["total_paise"] or remote.get("currency") != order["currency"]:
                raise HTTPException(502, "Razorpay returned an invalid order.")
            db.execute("""
                UPDATE eldersons.orders SET razorpay_order_id = %s, razorpay_key_id = %s WHERE id = %s
            """, (remote_id, auth[0], order_id))
        return {
            "id": order_id, "status": order["status"], "key": auth[0],
            "razorpay_order_id": remote_id, "amount": order["total_paise"], "currency": order["currency"],
        }


def valid_signature(secret, payload, signature):
    expected = hmac.new(secret.encode(), payload, hashlib.sha256).hexdigest()
    return hmac.compare_digest(expected.encode(), signature.encode())


def record_capture(payment):
    with database() as db:
        order = db.execute("""
            SELECT id, status, currency, total_paise, razorpay_payment_id
            FROM eldersons.orders WHERE razorpay_order_id = %s FOR UPDATE
        """, (payment.get("order_id"),)).fetchone()
        if order is None:
            return None
        if (payment.get("status") != "captured" or not payment.get("id")
                or payment.get("amount") != order["total_paise"] or payment.get("currency") != order["currency"]):
            raise HTTPException(409, "The captured payment does not match the order.")
        if order["razorpay_payment_id"]:
            if order["razorpay_payment_id"] != payment["id"]:
                raise HTTPException(409, "This order already has a different payment.")
            return {"id": order["id"], "status": order["status"]}
        if order["status"] != "pending_payment":
            raise HTTPException(409, "This order is no longer awaiting payment.")
        items = db.execute("""
            SELECT i.product_id, i.pack_id, i.quantity FROM eldersons.order_items i
            JOIN eldersons.product_packs p USING (product_id, pack_id)
            WHERE i.order_id = %s ORDER BY i.product_id, i.pack_id FOR NO KEY UPDATE OF p
        """, (order["id"],)).fetchall()
        status = "paid" if items and require_stock(db, items) else "payment_review"
        db.execute("""
            UPDATE eldersons.orders SET status = %s, razorpay_payment_id = %s, paid_at = now()
            WHERE id = %s
        """, (status, payment["id"], order["id"]))
        return {"id": order["id"], "status": status}


class CheckoutResult(BaseModel):
    razorpay_order_id: Annotated[str, StringConstraints(pattern=r"^order_[a-zA-Z0-9]+$", max_length=80)]
    razorpay_payment_id: Annotated[str, StringConstraints(pattern=r"^pay_[a-zA-Z0-9]+$", max_length=80)]
    razorpay_signature: Annotated[str, StringConstraints(pattern=r"^[a-f0-9]{64}$")]


@router.post("/{order_id}/verify")
def verify(order_id: UUID, result: CheckoutResult, idempotency_key: Annotated[UUID, Header()]):
    auth = credentials()
    with database() as db:
        order = db.execute("""
            SELECT razorpay_order_id, razorpay_key_id FROM eldersons.orders
            WHERE id = %s AND idempotency_key = %s
        """, (order_id, idempotency_key)).fetchone()
    if not order or order["razorpay_key_id"] != auth[0] or order["razorpay_order_id"] != result.razorpay_order_id:
        raise HTTPException(404, "Payment session not found.")
    signed = f"{order['razorpay_order_id']}|{result.razorpay_payment_id}".encode()
    if not valid_signature(auth[1], signed, result.razorpay_signature):
        raise HTTPException(400, "Payment signature is invalid.")
    payment = gateway(f"payments/{result.razorpay_payment_id}", auth)
    if payment.get("id") != result.razorpay_payment_id or payment.get("order_id") != order["razorpay_order_id"]:
        raise HTTPException(409, "Razorpay returned a different payment.")
    if payment.get("status") == "authorized":
        return {"id": order_id, "status": "pending_payment"}
    return record_capture(payment)


@router.get("/{order_id}/status")
def payment_status(order_id: UUID, idempotency_key: Annotated[UUID, Header()]):
    with database() as db:
        order = db.execute("""
            SELECT id, status FROM eldersons.orders WHERE id = %s AND idempotency_key = %s
        """, (order_id, idempotency_key)).fetchone()
    if order is None:
        raise HTTPException(404, "Payment session not found.")
    return order


@router.post("/webhook")
async def webhook(request: Request, x_razorpay_signature: Annotated[str, Header()]):
    secret = os.getenv("RAZORPAY_WEBHOOK_SECRET", "").strip()
    if not secret:
        raise HTTPException(503, "Razorpay webhook is not configured.")
    raw = await request.body()
    if not valid_signature(secret, raw, x_razorpay_signature):
        raise HTTPException(400, "Webhook signature is invalid.")
    event = json.loads(raw)
    if event.get("event") == "payment.captured":
        order = await run_in_threadpool(record_capture, event["payload"]["payment"]["entity"])
        if order and order["status"] == "paid":
            try:
                await run_in_threadpool(send_order_notification, order["id"])
            except (URLError, OSError) as error:
                logger.warning("Order notification failed for %s (%s)", order["id"], type(error).__name__)
                raise HTTPException(503, "Order notification temporarily unavailable.") from None
    return {"ok": True}
