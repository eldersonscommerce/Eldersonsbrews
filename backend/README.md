# Eldersons Python API

The FastAPI service runs separately from the storefront. The React checkout still shows its confirmation preview. API orders are stored in PostgreSQL as `pending_payment`. Razorpay integration is deferred.

## Run with Neon

Use Python 3.10 or newer. From the repository root in PowerShell:

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
Copy-Item .env.example .env
```

In the Neon Console, open **Connect** for the intended branch and database. Paste the connection string into `DATABASE_URL` in `backend/.env`, retaining its TLS parameters. The file is ignored by Git. Use a role with permission to create the `eldersons` schema when applying migrations. [Neon’s Python connection guide](https://neon.com/docs/guides/python)

```powershell
.\.venv\Scripts\python.exe migrate.py
.\.venv\Scripts\python.exe -m uvicorn main:app --host 127.0.0.1 --port 8000
```

Migrations create and seed the four product packs and the 294 existing delivery PIN codes. They can be run again safely. Check [database readiness](http://127.0.0.1:8000/api/ready) and use [interactive API docs](http://127.0.0.1:8000/docs) for requests.

## API

| Endpoint | Behavior |
| --- | --- |
| `GET /api/health` | Checks that the service is running. |
| `GET /api/ready` | Checks the database connection and required tables. |
| `GET /api/catalog` | Lists product and pack IDs, pack sizes and prices in paise. |
| `GET /api/shipping/quote?postal_code=403001` | Returns the area and shipping fee in paise for a supported PIN. |
| `POST /api/orders` | Stores an unpaid order with server-calculated totals in INR paise. |

For order creation, send a UUID in the `Idempotency-Key` header and reuse it for retries of the same order. Creation returns HTTP 201. A matching retry returns HTTP 200 with the original order, and reuse of the key for different details returns HTTP 409.

```json
{
  "customer": {
    "name": "Example Customer",
    "email": "customer@example.com",
    "phone": "+919876543210",
    "address": "1 Example Street",
    "city": "Panaji",
    "state": "Goa",
    "postalCode": "403001"
  },
  "items": [
    {"productId": "ginger-ale", "packId": "pack-4", "quantity": 2}
  ]
}
```

## Admin dashboard

On the admin login page, choose **Change admin details** to update your username and password. Enter the current username and password and choose a new password of at least 12 characters. Once saved, sign in with the new details. The backend stores a password hash in Neon and uses the environment credentials only for initial access.

After applying migrations, set `ADMIN_PASSWORD` in the local `.env` and restart the API. Open `/admin` on the API server and sign in using `ADMIN_USERNAME` (default `admin`) and that password. For access outside localhost, serve the dashboard through HTTPS.

Use **Add stock** to select a flavor and box size, then enter the number of boxes. The dashboard tracks sold and in-stock boxes separately for each flavor and pack size. Paid orders count toward sales and reduce stock for the matching pack. Order details still show the total bottle quantity using the pack sizes saved with the order. Older stock entries without a recorded pack size appear as unassigned bottles.

Use **Edit** in an inventory row to set the available box count or **Remove** to set it to zero. Both actions keep the stock history and paid sales records.

Use **Store locations** to add, edit, or delete entries in the storefront’s **Locate Us** list. Set the name, an HTTP(S) hyperlink, and North or South Goa. The migration imports the eight existing storefront locations.

The storefront loads `GET /api/locations` and `GET /api/availability` from its own origin. Vite forwards these paths to port `8002` by default during development and preview. Set `ELDERSONS_API_ORIGIN` before starting Vite if the API uses a different address. For a deployed storefront, route both paths on the storefront domain to the Python backend.

Storefront availability uses the same per-pack counts as the admin dashboard. The storefront refreshes availability on focus and every 30 seconds while visible.

Use the dropdown in the **Delivery** column to set a paid order to **In process** or **Delivered**.

## Razorpay checkout

Apply migrations, then set `RAZORPAY_KEY_ID` and `RAZORPAY_KEY_SECRET` in the backend’s Git-ignored `.env` and restart the API. Start with Razorpay Test Mode and a separate Neon test branch so test orders use test inventory. Set `RAZORPAY_ALLOW_LIVE=true` only when switching to the approved live keys. Configure automatic capture in Razorpay. [Razorpay Standard Checkout](https://razorpay.com/docs/payments/payment-gateway/web-integration/standard/integration-steps/)

### Order email notifications

Run `python migrate.py` against the backend database before enabling notifications. In Render, set `RESEND_API_KEY` to a Resend sending key and `ORDER_EMAIL_FROM` to an address on a verified Resend domain. The live Razorpay `payment.captured` webhook sends each paid order summary to `eldersonscommerce@gmail.com`. Test Mode orders are skipped. [Resend Email API](https://resend.com/features/email-api)

Set a distinct `RAZORPAY_WEBHOOK_SECRET` and register a public HTTPS webhook at `/api/payments/razorpay/webhook` for `payment.captured`. Copy the same webhook secret to Razorpay and the backend. Route `/api/payments/razorpay/*` to Python from the storefront origin. Vite already proxies it locally. [Razorpay webhook validation](https://razorpay.com/docs/webhooks/validate-test/)

Captured payments with matching amounts are recorded in Neon. If stock runs out while a payment is open, the captured order appears as **Captured · stock review** for manual resolution in Razorpay. Stock is not reserved while the customer pays. Refunds issued in Razorpay require manual reconciliation.
