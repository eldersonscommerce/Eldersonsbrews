from pathlib import Path
from typing import Annotated
from uuid import UUID, uuid4

from fastapi import APIRouter, Depends, Header, HTTPException, Query, Request, Response
from fastapi.responses import FileResponse, RedirectResponse
from pydantic import BaseModel, Field

from db import database
from admin_auth import (
    SESSION_AGE, SESSION_COOKIE, AdminCredentialUpdate, AdminLogin, LoginCredentialUpdate,
    change_credentials, require_admin, session_admin, start_session,
)
from locations import LOCATION_COLUMNS, StoreLocation
from stock import pack_inventory

ROOT = Path(__file__).resolve().parent


router = APIRouter(prefix="/admin", dependencies=[Depends(require_admin)])
login_router = APIRouter(prefix="/admin", include_in_schema=False)
PRIVATE_HEADERS = {"Cache-Control": "no-store"}


class StockAddition(BaseModel):
    id: UUID
    product_id: Annotated[str, Field(min_length=1, max_length=120)]
    pack_id: Annotated[str, Field(min_length=1, max_length=120)]
    boxes: Annotated[int, Field(strict=True, gt=0, le=1000000)]


class DeliveryUpdate(BaseModel):
    delivered: Annotated[bool, Field(strict=True)]


class StockUpdate(BaseModel):
    expected_boxes: Annotated[int, Field(strict=True)]
    boxes: Annotated[int, Field(strict=True, ge=0, le=1000000000)]


@login_router.get("")
def dashboard(request: Request):
    if session_admin(request) is None:
        return RedirectResponse("/admin/login", status_code=303, headers=PRIVATE_HEADERS)
    return FileResponse(ROOT / "admin_ui/index.html", headers=PRIVATE_HEADERS)


@login_router.get("/login")
def login_page(request: Request):
    if session_admin(request) is not None:
        return RedirectResponse("/admin", status_code=303, headers=PRIVATE_HEADERS)
    return FileResponse(ROOT / "admin_ui/login.html", headers=PRIVATE_HEADERS)


@login_router.get("/login-assets/{name}")
def login_asset(name: str):
    if name in ("admin.css", "login.js"):
        return FileResponse(ROOT / "admin_ui" / name, headers={"Cache-Control": "no-cache"})
    if name in ("es-monogram.png", "archivo-black.ttf"):
        return FileResponse(ROOT.parent / "public" / name)
    raise HTTPException(404)


@router.get("/assets/{name}", include_in_schema=False)
def assets(name: str):
    if name in ("admin.css", "admin.js", "locations.js"):
        return FileResponse(ROOT / "admin_ui" / name, headers={"Cache-Control": "no-cache"})
    if name in ("es-monogram.png", "archivo-black.ttf"):
        return FileResponse(ROOT.parent / "public" / name)
    raise HTTPException(404)


@router.get("/data")
def dashboard_data(response: Response, page: Annotated[int, Query(ge=1, le=100000)] = 1):
    response.headers.update(PRIVATE_HEADERS)
    with database() as db:
        db.execute("SET TRANSACTION ISOLATION LEVEL REPEATABLE READ, READ ONLY")
        packs = pack_inventory(db)
        legacy = {
            row["product_id"]: row["bottles"]
            for row in db.execute("""
                SELECT product_id, sum(bottles) AS bottles
                FROM eldersons.stock_additions WHERE pack_id IS NULL GROUP BY product_id
            """)
        }
        inventory = {}
        for pack in packs:
            product_id = pack["product_id"]
            product = inventory.setdefault(product_id, {
                "product_id": product_id,
                "product_name": pack["product_name"],
                "unassigned_bottles": legacy.get(product_id, 0),
                "packs": [],
            })
            product["packs"].append({
                "id": pack["pack_id"], "size": pack["pack_size"],
                "sold": pack["sold"], "in_stock": pack["in_stock"],
            })
        counts = db.execute("""
            SELECT count(*) AS total,
                   count(*) FILTER (WHERE delivered_at IS NOT NULL) AS delivered,
                   count(*) FILTER (WHERE status = 'paid' AND delivered_at IS NULL) AS in_process
            FROM eldersons.orders
        """).fetchone()
        orders = db.execute("""
            SELECT o.id, o.created_at, o.status, o.shipping_area, o.delivered_at,
                   o.customer->>'name' AS name, o.customer->>'phone' AS phone,
                   o.customer->>'address' AS address,
                   o.customer->>'city' AS city, o.customer->>'state' AS state,
                   o.customer->>'postalCode' AS postal_code,
                   items.bottles, items.products
            FROM eldersons.orders o
            CROSS JOIN LATERAL (
                SELECT coalesce(sum(i.pack_size::bigint * i.quantity), 0) AS bottles,
                       coalesce(jsonb_agg(jsonb_build_object(
                           'name', i.product_name, 'pack_size', i.pack_size, 'quantity', i.quantity
                       ) ORDER BY i.product_name, i.pack_size), '[]'::jsonb) AS products
                FROM eldersons.order_items i WHERE i.order_id = o.id
            ) items
            ORDER BY o.created_at DESC, o.id DESC LIMIT 25 OFFSET %s
        """, ((page - 1) * 25,)).fetchall()
    return {
        "inventory": list(inventory.values()),
        "orders": orders,
        "total_orders": counts["total"],
        "delivery_counts": {"delivered": counts["delivered"], "in_process": counts["in_process"]},
        "page_size": 25,
    }


@router.post("/stock", status_code=200)
def add_stock(addition: StockAddition, response: Response, x_eldersons_admin: Annotated[str, Header()]):
    if x_eldersons_admin != "1":
        raise HTTPException(403, "Invalid stock request.")
    response.headers.update(PRIVATE_HEADERS)
    with database() as db:
        pack = lock_stock_pack(db, addition.product_id, addition.pack_id)
        bottles = pack["pack_size"] * addition.boxes
        if bottles > 1000000:
            raise HTTPException(422, "Add no more than 1,000,000 bottles at a time.")
        db.execute("""
            INSERT INTO eldersons.stock_additions (id, product_id, pack_id, boxes, bottles)
            VALUES (%s, %s, %s, %s, %s) ON CONFLICT (id) DO NOTHING
        """, (addition.id, addition.product_id, addition.pack_id, addition.boxes, bottles))
        saved = db.execute("""
            SELECT product_id, pack_id, boxes, bottles FROM eldersons.stock_additions WHERE id = %s
        """, (addition.id,)).fetchone()
        if any(saved[key] != value for key, value in addition.model_dump(exclude={"id"}).items()):
            raise HTTPException(409, "That stock request ID was already used.")
    return saved


def lock_stock_pack(db, product_id, pack_id):
    pack = db.execute("""
        SELECT pack_size FROM eldersons.product_packs
        WHERE product_id = %s AND pack_id = %s FOR NO KEY UPDATE
    """, (product_id, pack_id)).fetchone()
    if pack is None:
        raise HTTPException(422, "Choose a valid box size for this flavor.")
    return pack


def require_admin_write(x_eldersons_admin: Annotated[str, Header()]):
    if x_eldersons_admin != "1":
        raise HTTPException(403, "Invalid admin request.")


@login_router.post("/login", status_code=204, dependencies=[Depends(require_admin_write)])
def login(login: AdminLogin, request: Request, response: Response):
    token = start_session(login)
    response.headers.update(PRIVATE_HEADERS)
    response.set_cookie(SESSION_COOKIE, token, max_age=SESSION_AGE, path="/admin",
                        httponly=True, secure=request.url.scheme == "https", samesite="strict")


@login_router.post("/logout", status_code=204, dependencies=[Depends(require_admin_write)])
def logout(response: Response):
    response.headers.update(PRIVATE_HEADERS)
    response.delete_cookie(SESSION_COOKIE, path="/admin")


@login_router.put("/login/credentials", status_code=204, dependencies=[Depends(require_admin_write)])
def update_credentials_at_login(update: LoginCredentialUpdate, response: Response):
    change_credentials(update.current_username.strip(), update)
    response.headers.update(PRIVATE_HEADERS)
    response.delete_cookie(SESSION_COOKIE, path="/admin")


@router.get("/credentials")
def admin_username(who: Annotated[str, Depends(require_admin)], response: Response):
    response.headers.update(PRIVATE_HEADERS)
    return {"username": who}


@router.put("/credentials", status_code=204, dependencies=[Depends(require_admin_write)])
def update_admin_credentials(update: AdminCredentialUpdate, who: Annotated[str, Depends(require_admin)], response: Response):
    change_credentials(who, update)
    response.delete_cookie(SESSION_COOKIE, path="/admin")


@router.put("/stock/{product_id}/{pack_id}", dependencies=[Depends(require_admin_write)])
def set_stock(product_id: str, pack_id: str, update: StockUpdate, response: Response):
    response.headers.update(PRIVATE_HEADERS)
    with database() as db:
        lock_stock_pack(db, product_id, pack_id)
        current = next(
            pack["in_stock"] for pack in pack_inventory(db)
            if (pack["product_id"], pack["pack_id"]) == (product_id, pack_id)
        )
        if current == update.boxes:
            return {"in_stock": current}
        if current != update.expected_boxes:
            raise HTTPException(409, "Stock changed. Reload the dashboard and try again.")
        db.execute("""
            INSERT INTO eldersons.stock_adjustments (id, product_id, pack_id, box_delta)
            VALUES (%s, %s, %s, %s)
        """, (uuid4(), product_id, pack_id, update.boxes - current))
    return {"in_stock": update.boxes}


@router.put("/orders/{order_id}/delivery", dependencies=[Depends(require_admin_write)])
def update_delivery(order_id: UUID, update: DeliveryUpdate):
    with database() as db:
        order = db.execute("""
            UPDATE eldersons.orders
            SET delivered_at = CASE WHEN %s THEN coalesce(delivered_at, now()) END
            WHERE id = %s AND status = 'paid'
            RETURNING id, delivered_at
        """, (update.delivered, order_id)).fetchone()
        if order is None:
            if db.execute("SELECT 1 FROM eldersons.orders WHERE id = %s", (order_id,)).fetchone() is None:
                raise HTTPException(404, "Order not found.")
            raise HTTPException(409, "Only paid orders can have their delivery status changed.")
    return order


@router.post("/locations", status_code=201, dependencies=[Depends(require_admin_write)])
def create_location(location: StoreLocation):
    with database() as db:
        return db.execute(f"""
            INSERT INTO eldersons.store_locations (id, name, hyperlink, region)
            VALUES (%s, %s, %s, %s)
            RETURNING {LOCATION_COLUMNS}
        """, (str(uuid4()), location.name, str(location.hyperlink), location.region)).fetchone()


@router.put("/locations/{location_id}", dependencies=[Depends(require_admin_write)])
def update_location(location_id: str, location: StoreLocation):
    link = str(location.hyperlink)
    with database() as db:
        updated = db.execute(f"""
            UPDATE eldersons.store_locations
            SET area = CASE WHEN region = %s AND hyperlink = %s THEN area END,
                name = %s, hyperlink = %s, region = %s
            WHERE id = %s
            RETURNING {LOCATION_COLUMNS}
        """, (location.region, link, location.name, link, location.region, location_id)).fetchone()
        if updated is None:
            raise HTTPException(404, "Store location not found.")
    return updated


@router.delete("/locations/{location_id}", status_code=204, dependencies=[Depends(require_admin_write)])
def delete_location(location_id: str):
    with database() as db:
        deleted = db.execute("DELETE FROM eldersons.store_locations WHERE id = %s", (location_id,))
        if not deleted.rowcount:
            raise HTTPException(404, "Store location not found.")
