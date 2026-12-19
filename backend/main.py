import hashlib
import json
import logging
from typing import Annotated
from uuid import UUID, uuid4

import psycopg
from fastapi import FastAPI, Header, HTTPException, Request, Response
from fastapi.responses import JSONResponse
from psycopg.types.json import Jsonb
from pydantic import BaseModel, ConfigDict, EmailStr, Field, StringConstraints

from admin import login_router, router as admin_router
from db import database
from locations import router as locations_router
from payments import begin_checkout, credentials, require_stock, router as payments_router
from stock import pack_inventory

app = FastAPI(title="Eldersons Brews API")
app.include_router(login_router)
app.include_router(admin_router)
app.include_router(locations_router)
app.include_router(payments_router)
logger = logging.getLogger(__name__)

ShortText = Annotated[str, StringConstraints(min_length=1, max_length=120)]
PostalCode = Annotated[str, StringConstraints(strip_whitespace=True, pattern=r"^[1-9][0-9]{5}$")]
ORDER_SUMMARY = "id, status, currency, subtotal_paise, shipping_fee_paise, total_paise, created_at"
ORDER_BOX_LIMITS = {16: 2, 4: 6}


class Customer(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)

    name: ShortText
    email: EmailStr
    phone: Annotated[str, StringConstraints(pattern=r"^\+?[0-9]{10,15}$")]
    address: Annotated[str, StringConstraints(min_length=1, max_length=400)]
    city: ShortText
    state: ShortText
    postalCode: PostalCode


class CartItem(BaseModel):
    model_config = ConfigDict(extra="forbid")

    productId: ShortText
    packId: ShortText
    quantity: Annotated[int, Field(strict=True, gt=0, le=10000)]


class OrderRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    customer: Customer
    items: Annotated[list[CartItem], Field(min_length=1, max_length=100)]


class PaymentOrderRequest(OrderRequest):
    expected_total_paise: Annotated[int, Field(strict=True, gt=0)]


@app.exception_handler(psycopg.Error)
def database_error(_request: Request, error: psycopg.Error):
    logger.error("Database request failed (%s).", type(error).__name__)
    return JSONResponse(status_code=503, content={"detail": "Database unavailable."})


def shipping_quote(db, postal_code):
    quote = db.execute("""
        SELECT postal_code, area, fee_paise FROM eldersons.shipping_pins
        WHERE postal_code = %s
    """, (postal_code,)).fetchone()
    if quote is not None:
        return quote
    in_goa = postal_code.startswith("403")
    return {
        "postal_code": postal_code,
        "area": "Goa" if in_goa else "Outside Goa",
        "fee_paise": 0 if in_goa else 35000,
    }


@app.get("/api/health")
def health():
    return {"status": "ok"}


@app.get("/api/ready")
def ready():
    with database() as db:
        for table in ("product_packs", "shipping_pins", "orders", "order_items", "store_locations", "stock_adjustments"):
            row = db.execute("SELECT to_regclass(%s) AS table_name", (f"eldersons.{table}",)).fetchone()
            if row["table_name"] is None:
                raise HTTPException(503, "Database migrations are required.")
    return {"status": "ready"}


@app.get("/api/catalog")
def catalog():
    with database() as db:
        packs = db.execute("""
            SELECT product_id, pack_id, product_name, pack_size, unit_price_paise
            FROM eldersons.product_packs ORDER BY product_id, pack_size
        """).fetchall()
    return {"currency": "INR", "packs": packs}


@app.get("/api/shipping/quote")
def quote_shipping(postal_code: PostalCode):
    with database() as db:
        return shipping_quote(db, postal_code)


@app.get("/api/availability")
def availability(response: Response):
    response.headers["Cache-Control"] = "no-store"
    with database() as db:
        return [
            {"product_id": pack["product_id"], "pack_id": pack["pack_id"],
             "in_stock": max(0, pack["in_stock"])}
            for pack in pack_inventory(db)
        ]


@app.post("/api/orders", status_code=201)
def create_order(order: OrderRequest, response: Response, idempotency_key: Annotated[UUID, Header()]):
    return save_order(order, response, idempotency_key)


@app.post("/api/payments/razorpay/checkout", status_code=201)
def create_payment_order(order: PaymentOrderRequest, response: Response, idempotency_key: Annotated[UUID, Header()]):
    auth = credentials()
    saved = save_order(order, response, idempotency_key, order.expected_total_paise)
    return begin_checkout(saved["id"], auth)


def save_order(order, response, idempotency_key, expected_total=None):
    items = sorted(order.items, key=lambda item: (item.productId, item.packId))
    keys = {(item.productId, item.packId) for item in items}
    if len(keys) != len(items):
        raise HTTPException(422, "Combine quantities for duplicate product packs.")

    customer = order.customer.model_dump()
    canonical = {"customer": customer, "items": [item.model_dump() for item in items]}
    request_hash = hashlib.sha256(json.dumps(canonical, sort_keys=True).encode()).hexdigest()
    order_id = uuid4()

    with database() as db:
        # Serialize retries for this key while allowing other orders to proceed.
        db.execute("SELECT pg_advisory_xact_lock(hashtextextended(%s, 0))", (str(idempotency_key),))
        existing = db.execute(
            f"SELECT {ORDER_SUMMARY}, request_hash FROM eldersons.orders WHERE idempotency_key = %s",
            (idempotency_key,),
        ).fetchone()
        if existing:
            if existing.pop("request_hash") != request_hash:
                raise HTTPException(409, "This Idempotency-Key was used with different order details.")
            if expected_total is not None and existing["total_paise"] != expected_total:
                raise HTTPException(409, "Your order total changed. Please review your cart.")
            response.status_code = 200
            return existing

        quote = shipping_quote(db, order.customer.postalCode)
        packs = db.execute("""
            SELECT product_id, pack_id, product_name, pack_size, unit_price_paise
            FROM eldersons.product_packs
        """).fetchall()
        catalog_by_key = {(pack["product_id"], pack["pack_id"]): pack for pack in packs}
        if not keys <= catalog_by_key.keys():
            raise HTTPException(422, "An item contains an unknown product pack.")

        lines = [
            {**catalog_by_key[item.productId, item.packId], "quantity": item.quantity, "order_id": order_id}
            for item in items
        ]
        boxes_by_flavor_and_size = {}
        for line in lines:
            size = line["pack_size"]
            key = (line["product_id"], size)
            boxes = boxes_by_flavor_and_size.get(key, 0) + line["quantity"]
            limit = ORDER_BOX_LIMITS.get(size)
            if limit is not None and boxes > limit:
                raise HTTPException(422, f"Limit of {limit} boxes of {size} of {line['product_name']} per order.")
            boxes_by_flavor_and_size[key] = boxes
        subtotal = sum(line["unit_price_paise"] * line["quantity"] for line in lines)
        if expected_total is not None:
            if subtotal + quote["fee_paise"] != expected_total:
                raise HTTPException(409, "Your order total changed. Please review your cart.")
            if not require_stock(db, lines):
                raise HTTPException(409, "Your cart exceeds the available stock. Please update it.")
        created = db.execute(f"""
            INSERT INTO eldersons.orders (
                id, idempotency_key, request_hash, customer, shipping_area, subtotal_paise, shipping_fee_paise
            )
            VALUES (%s, %s, %s, %s, %s, %s, %s)
            RETURNING {ORDER_SUMMARY}
        """, (order_id, idempotency_key, request_hash, Jsonb({**customer, "country": "India"}),
              quote["area"], subtotal, quote["fee_paise"])).fetchone()
        with db.cursor() as cursor:
            cursor.executemany("""
                INSERT INTO eldersons.order_items (
                    order_id, product_id, pack_id, product_name, pack_size, unit_price_paise, quantity
                ) VALUES (
                    %(order_id)s, %(product_id)s, %(pack_id)s, %(product_name)s,
                    %(pack_size)s, %(unit_price_paise)s, %(quantity)s
                )
            """, lines)
    return created
