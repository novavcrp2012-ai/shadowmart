# UPI Payment Collection System

A full-stack UPI payment collection platform: create payment orders, generate UPI QR
codes / deep links (FamPay or generic UPI), auto-verify payments by reading Gmail
confirmation emails, and track everything on a real-time merchant dashboard.

**Stack:** Node.js + Express + MySQL (backend) · React (frontend) · Socket.IO (real-time)

---

## 1. Folder Structure

```
upi-payment-system/
├── backend/
│   ├── app.js                    # Express app (serverless-safe — no .listen, no Socket.IO, no setInterval)
│   ├── server.js                 # Self-hosted entry point: wraps app.js with Socket.IO + .listen() + IMAP loop
│   ├── vercel.json                # Vercel config: rewrites -> api/index.js, cron schedule
│   ├── .vercelignore
│   ├── api/
│   │   └── index.js              # Vercel serverless entry point (exports app.js directly)
│   ├── config/
│   │   ├── db.js                 # MySQL connection pool (serverless-aware pool sizing)
│   │   └── socket.js             # Socket.IO singleton (self-hosted only)
│   ├── sql/
│   │   ├── schema.sql            # Full MySQL schema (users, orders, transactions, webhooks, store tables)
│   │   ├── migration_store.sql   # Adds store tables to an existing DB
│   │   └── seed.js               # Creates a default merchant/admin user
│   ├── middleware/
│   │   ├── auth.js               # JWT auth
│   │   ├── apiKey.js             # API key auth (+ combined JWT-or-key)
│   │   ├── rateLimiter.js        # express-rate-limit configs
│   │   ├── requireAdmin.js       # Admin-role route guard
│   │   └── upload.js             # Multer (memory storage — works for both disk and Blob)
│   ├── models/                   # Raw SQL data-access layer
│   │   ├── userModel.js
│   │   ├── orderModel.js
│   │   ├── transactionModel.js
│   │   ├── webhookModel.js
│   │   ├── categoryModel.js
│   │   ├── productModel.js
│   │   ├── productStockModel.js
│   │   └── orderItemModel.js
│   ├── controllers/
│   │   ├── authController.js
│   │   ├── orderController.js
│   │   ├── paymentController.js
│   │   ├── webhookController.js
│   │   └── storeController.js    # Categories/products/stock (admin) + storefront/checkout (public)
│   ├── routes/
│   │   ├── authRoutes.js
│   │   ├── orderRoutes.js
│   │   ├── paymentRoutes.js
│   │   ├── webhookRoutes.js
│   │   ├── storeRoutes.js
│   │   └── cronRoutes.js         # /api/cron/check-email — single-shot poll for Vercel Cron
│   ├── services/
│   │   ├── paymentService.js     # markOrderPaid() + deliverStockForOrder() - shared "settle order" logic
│   │   ├── webhookService.js     # Signed outbound webhook delivery + retries
│   │   ├── imapService.js        # Gmail IMAP polling (setInterval loop locally, single-shot on Vercel)
│   │   ├── emailParser.js        # Parses FamPay payment-received emails
│   │   └── imageUploadService.js # Vercel Blob upload, falls back to local disk
│   ├── utils/
│   │   ├── generateOrderId.js
│   │   ├── upi.js                # Builds upi://pay?... deep links
│   │   └── qrcode.js             # Generates base64 QR PNGs
│   ├── uploads/products/         # Local image storage (self-hosted only, ignored on Vercel)
│   ├── package.json
│   └── .env.example
└── frontend/
    ├── vercel.json                # CRA build config + SPA rewrite
    ├── public/index.html
    ├── src/
    │   ├── App.jsx                # Router + layout (dashboard + admin store + public storefront)
    │   ├── constants.js           # Logo URL, API origin, resolveImageUrl() helper
    │   ├── index.js / index.css
    │   ├── api/api.js             # Axios client (auto-attaches JWT)
    │   ├── context/
    │   │   ├── SocketContext.jsx  # Self-hosted bonus real-time layer (capped retries)
    │   │   └── CartContext.jsx    # In-memory storefront cart
    │   ├── hooks/
    │   │   └── usePolling.js      # Baseline "live" data refresh — works on Vercel too
    │   ├── pages/
    │   │   ├── Login.jsx
    │   │   ├── Dashboard.jsx      # Stats, recent orders, UTR search
    │   │   ├── CreateOrder.jsx
    │   │   ├── OrderDetail.jsx    # QR code + live "PAID" status
    │   │   ├── admin/
    │   │   │   ├── ManageCategories.jsx
    │   │   │   ├── ManageProducts.jsx
    │   │   │   └── ManageStock.jsx
    │   │   └── store/
    │   │       ├── Storefront.jsx        # Public product browsing
    │   │       ├── Cart.jsx              # Public cart + checkout
    │   │       └── StoreOrderStatus.jsx  # Public order/QR/delivery status
    │   └── components/
    │       ├── StatsCards.jsx
    │       ├── OrdersTable.jsx
    │       └── QRDisplay.jsx
    ├── package.json
    └── .env.example
```

---

## 2. Prerequisites

- Node.js 18+
- MySQL 8+
- A Gmail account with an **App Password** for IMAP auto-verification
  (create one at https://myaccount.google.com/apppasswords — requires 2FA enabled)

---

## 3. Database Setup

```bash
mysql -u root -p < backend/sql/schema.sql
```

This creates the `upi_payments` database and all eight tables (`users`, `orders`,
`transactions`, `webhooks`, `categories`, `products`, `product_stock`, `order_items`).

---

## 4. Backend Setup

```bash
cd backend
npm install
cp .env.example .env
# edit .env with your DB credentials, JWT secret, Gmail app password, etc.

npm run seed     # creates a default login: admin@example.com / Admin@123
npm run dev      # starts on http://localhost:5000 (nodemon)
# or: npm start
```

On startup the server will:
1. Connect to MySQL (pool).
2. Start Socket.IO for real-time dashboard updates.
3. Begin polling Gmail every `IMAP_POLL_INTERVAL_MS` (default 15000ms) for new
   payment-confirmation emails, auto-matching them to pending orders.

**Important:** change the seeded admin password after your first login, and
rotate `JWT_SECRET` / `API_KEY` / `WEBHOOK_SECRET` to strong random values in
production.

---

## 5. Frontend Setup

```bash
cd frontend
npm install
cp .env.example .env
# edit .env if your backend runs on a different host/port

npm start        # starts on http://localhost:3000
```

Log in with the seeded credentials (`admin@example.com` / `Admin@123`), then:
- **Create Order** → choose FamPay / UPI QR / UPI Deep Link, enter an amount.
- The order detail page shows a scannable QR code and the raw `upi://pay?...` link.
- Once a matching payment email arrives (or you manually verify), the order flips
  to **PAID** instantly on-screen via Socket.IO — no refresh needed.

---

## 6. REST API Reference

All endpoints are prefixed with `/api`. Authenticate with either:
- `Authorization: Bearer <JWT>` (dashboard/browser), or
- `x-api-key: <API_KEY>` (server-to-server)

| Method | Endpoint                  | Auth        | Description |
|--------|---------------------------|-------------|-------------|
| POST   | `/auth/register`          | none        | Create a merchant account |
| POST   | `/auth/login`             | none        | Get a JWT |
| GET    | `/auth/me`                | JWT         | Current user profile |
| POST   | `/orders/create`          | JWT or key  | Create an order + QR/link |
| GET    | `/orders/:id`             | JWT or key  | Get one order by `order_id` |
| GET    | `/orders`                 | JWT or key  | List orders (`?status=&search=&limit=&offset=`) |
| GET    | `/orders/stats/summary`   | JWT or key  | Dashboard counts (total/paid/pending/failed) |
| POST   | `/payment/verify`         | JWT or key  | Manually mark an order PAID (utr or transactionId) |
| GET    | `/payment/search`         | JWT or key  | Search transactions by UTR |
| POST   | `/webhook`                | HMAC signed | Generic incoming webhook receiver (e.g. from a PSP) |

### Create Order — example

```bash
curl -X POST http://localhost:5000/api/orders/create \
  -H "x-api-key: YOUR_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{"amount": 80, "paymentMethod": "UPI_QR", "customerName": "Jane Doe"}'
```

Response includes `order_id`, `upi_link` (e.g.
`upi://pay?pa=myupi@fam&pn=MyApp&am=80.00&tn=ORD7F3A9C2E&cu=INR`), and
`qr_code_base64` ready to render in an `<img>` tag.

### Manual Verify — example

```bash
# For a UPI_QR / UPI_LINK order:
curl -X POST http://localhost:5000/api/payment/verify \
  -H "x-api-key: YOUR_API_KEY" -H "Content-Type: application/json" \
  -d '{"orderId":"ORD7F3A9C2E","utr":"126561907038"}'

# For a FAMPAY order:
curl -X POST http://localhost:5000/api/payment/verify \
  -H "x-api-key: YOUR_API_KEY" -H "Content-Type: application/json" \
  -d '{"orderId":"ORD7F3A9C2E","transactionId":"FMPIB6216856857"}'
```

---

## 7. Gmail IMAP Auto-Verification — How Matching Works

FamPay's payment-received emails follow this template:

```
Hey <Name>,
You have successfully received
₹<Amount>
from <Sender Name>

Transaction ID :
FMPIB6216856857

Date :
09:26 PM IST, 19 July 2026

Updated Balance :
₹220.0

UTR :
126561907038

Purpose :
UPI
```

`backend/services/emailParser.js` extracts `amount`, `transactionId`, `utr`,
`senderName`, `date`, and `purpose` from this template.

`backend/services/imapService.js` then matches the parsed email to a pending
order using this priority:

1. **Order ID in the note/purpose** — since we embed `tn=<order_id>` in every
   UPI deep link, some apps echo it back in the "Purpose" field. This is the
   most reliable match.
2. **Amount fallback** — if no order ID is found in the note, the oldest
   `PENDING` order with a matching amount is used instead.
3. The order's `payment_method` determines which field is stored as the
   match key: `FAMPAY` orders store the FamPay **Transaction ID**; `UPI_QR` /
   `UPI_LINK` orders store the **UTR**.

Already-seen UTRs/Transaction IDs are never reused, preventing duplicate
payments from double-crediting an order. Processed emails are marked `\Seen`
so they aren't re-parsed on the next poll cycle.

> **Tip:** For higher-accuracy matching in production, ask customers to keep
> the payment note untouched (most UPI apps pre-fill it from the `tn=`
> parameter) so Strategy 1 (order-ID match) is used instead of the
> amount-based fallback.

---

## 8. Webhook System

Whenever an order flips to `PAID` (via manual verify, IMAP auto-verify, or an
incoming `/api/webhook` call), the system POSTs to the merchant's
`webhook_url` (set at signup, or `MERCHANT_WEBHOOK_URL` in `.env` as a
fallback):

```json
{
  "event": "payment.success",
  "order_id": "ORD123456",
  "amount": 80,
  "utr": "126561907038",
  "transaction_id": null,
  "status": "PAID"
}
```

The request includes an `X-Webhook-Signature` header — an HMAC-SHA256 of the
JSON body, signed with `WEBHOOK_SECRET`. Verify it on your end before trusting
the payload:

```js
const crypto = require('crypto');
const expected = crypto.createHmac('sha256', WEBHOOK_SECRET)
  .update(JSON.stringify(req.body)).digest('hex');
if (expected !== req.headers['x-webhook-signature']) {
  return res.status(401).send('Invalid signature');
}
```

Delivery is retried up to 3 times with exponential backoff, and every attempt
is logged in the `webhooks` table (`status_code`, `response_body`,
`attempt_count`, `delivered`).

---

## 9. Security Notes

- **Passwords** are hashed with bcrypt (10 salt rounds) — never stored in plain text.
- **JWT** tokens expire per `JWT_EXPIRES_IN` (default 7 days).
- **API keys** are random 48-char hex strings, one per merchant, for
  server-to-server order creation.
- **Rate limiting** is applied globally (`RATE_LIMIT_MAX` requests per
  `RATE_LIMIT_WINDOW_MS`) plus a stricter limiter on `/auth/login` (10
  requests / 15 min) to slow brute-force attempts.
- **Helmet** sets standard security HTTP headers.
- **Webhook payloads** are HMAC-signed so merchants can verify authenticity.
- Rotate all secrets (`JWT_SECRET`, `WEBHOOK_SECRET`, API keys, Gmail app
  password) before going to production, and never commit `.env` to git.

---

## 10. Deploying to Vercel

You *can* deploy this to Vercel, but Vercel is serverless — no long-running
process — which conflicts with three things this system normally relies on.
Here's what changes and why, so there are no surprises:

| Feature | Self-hosted (VM/Docker/Railway) | On Vercel |
|---|---|---|
| Real-time dashboard/order updates | Socket.IO (instant) | **Polling** every 3-5s (see `hooks/usePolling.js`) — Socket.IO can't hold a persistent connection to a serverless function, so it's used as a bonus only, not the primary mechanism |
| Gmail IMAP auto-verification | `setInterval` loop, every 15s | **Vercel Cron** hitting `/api/cron/check-email`, which runs one poll cycle and exits. Hobby plan cron can only run **once per day**; Pro plan allows **once per minute**. Neither reaches 15s — see workarounds below |
| Product image uploads | Saved to local disk (`backend/uploads/`) | **Vercel Blob storage** (`@vercel/blob`) — Vercel's filesystem is read-only/ephemeral, so disk writes vanish immediately |
| MySQL connections | One pool, reused for the process lifetime | Many small pools (one per concurrent invocation) — keep `DB_CONNECTION_LIMIT` low (1-2) and use a serverless-friendly MySQL host |

### Setup steps

**1. Deploy the backend as its own Vercel project**, with root directory set to `backend/`.
- `api/index.js` is the serverless entry point (exports the Express app from `app.js`).
- `vercel.json` rewrites every request to it and registers the cron job.
- Set all the same env vars from `.env.example` in the Vercel dashboard (Project → Settings → Environment Variables), plus:
  - `BLOB_READ_WRITE_TOKEN` — create a Blob store under your project's **Storage** tab, then copy the token it gives you. Without this, product image uploads will fail on Vercel (there's nowhere durable to write them).
  - `DB_CONNECTION_LIMIT=2` (or similar) — see the connections note above.
  - Use a MySQL host reachable from the public internet with room for many small connection pools (e.g. PlanetScale, or your own MySQL behind RDS Proxy / ProxySQL). A MySQL instance only reachable on localhost/private VPC won't work from Vercel's functions.

**2. Deploy the frontend as a second Vercel project**, root directory `frontend/`.
- Set `REACT_APP_API_URL` to your deployed backend's URL + `/api` (e.g. `https://your-backend.vercel.app/api`).
- Set `REACT_APP_SOCKET_URL` to the same backend URL — the Socket.IO client will simply fail to connect after 3 quiet retries (see `SocketContext.jsx`) and every page falls back to polling, which works identically.
- Set the backend's `CLIENT_URL` env var to this frontend's deployed URL (for CORS).

**3. Gmail auto-verification cadence — pick one:**
- **Vercel Pro + accept ~1 minute delay:** change `backend/vercel.json`'s cron schedule from `"0 0 * * *"` (daily, Hobby-safe) to `"*/1 * * * *"` (every minute) and redeploy.
- **Vercel Hobby:** Vercel's own cron can't go below once/day on Hobby, full stop. Instead, point an **external** free scheduler (e.g. cron-job.org, or a scheduled GitHub Actions workflow) at `GET https://your-backend.vercel.app/api/cron/check-email` every 1-5 minutes — external callers aren't subject to Vercel's cron-frequency cap, only Vercel's own built-in scheduler is. Send `Authorization: Bearer <your CRON_SECRET>` if you've set one manually (see `.env.example`).
- **Need true ~15s polling:** run just the IMAP watcher piece (`node server.js`, or a small standalone script built around `services/imapService.js`) on a cheap always-on host (Railway, Render, a $5 VM) while everything else stays on Vercel. This is the only way to get sub-minute polling, since no scheduler — Vercel's or external — can go faster than the frequency you're willing to have something call an HTTP endpoint.

**4. Local development is unaffected** — `npm run dev` still uses `server.js`,
which keeps Socket.IO and the 15s `setInterval` IMAP loop exactly as before.
`app.js`/`api/index.js` are only used by Vercel.

---

## 11. Digital Store (Admin-Managed Product Catalog)

On top of the payment-link system, there's now a full digital storefront:

**Admin side** (dashboard, login required, under **Digital Store** in the sidebar):
- **Categories** (`/admin/categories`) — create/activate/deactivate/delete categories.
- **Products** (`/admin/products`) — create a product with **name, price, description,
  and image** (uploaded file, stored in `backend/uploads/products/` and served at
  `/uploads/products/<filename>`).
- **Manage Stock** (click "Manage Stock" on any product) — paste one code/key/redeem-link
  per line to bulk-add stock. Each line becomes one sellable unit. View available vs.
  sold stock; sold codes are masked in the admin table.

**Customer side** (public, no login — `/store`):
- Browse products by category, search, add to cart (`/store/cart`), and check out with
  just a name/email (optional) — no account needed.
- Checkout creates a normal order using the **existing UPI QR/deep-link payment flow**
  (`order_type = STORE` in the `orders` table), so all existing payment methods
  (FamPay / UPI QR / UPI Deep Link), Gmail auto-verification, and manual verification
  all work unchanged.
- The order status page (`/store/orders/:orderId`) shows the QR/pay link while
  `PENDING`, then **automatically updates in real time** (Socket.IO) the instant
  payment is confirmed — showing the delivered code(s) with zero manual admin action.

**How delivery works:** the moment `paymentService.markOrderPaid()` marks a `STORE`
order as `PAID` (whether via manual verify, Gmail auto-verification, or an incoming
webhook), it atomically claims the required number of `AVAILABLE` stock rows per
product (row-locked in a DB transaction so two simultaneous buyers can never receive
the same code) and links them to the order. If a product happens to run out of stock
mid-purchase, that line item is flagged for manual admin fulfillment instead of
silently failing — top up stock and the codes can be delivered from the admin panel.

### New Store API Endpoints

| Method | Endpoint                                   | Auth        | Description |
|--------|---------------------------------------------|-------------|-------------|
| POST   | `/api/store/admin/categories`                | Admin JWT   | Create category |
| GET    | `/api/store/admin/categories`                | Admin JWT   | List all categories |
| PUT    | `/api/store/admin/categories/:id`            | Admin JWT   | Update/activate/deactivate |
| DELETE | `/api/store/admin/categories/:id`            | Admin JWT   | Delete category |
| POST   | `/api/store/admin/products`                  | Admin JWT   | Create product (multipart: `image` file field) |
| GET    | `/api/store/admin/products`                  | Admin JWT   | List all products (incl. inactive) |
| PUT    | `/api/store/admin/products/:id`              | Admin JWT   | Update product |
| DELETE | `/api/store/admin/products/:id`              | Admin JWT   | Delete product |
| POST   | `/api/store/admin/products/:id/stock`        | Admin JWT   | Bulk-add stock (`{ lines: [...] }` or newline string) |
| GET    | `/api/store/admin/products/:id/stock`        | Admin JWT   | List stock (`?status=AVAILABLE\|SOLD`) |
| DELETE | `/api/store/admin/stock/:stockId`            | Admin JWT   | Remove an unsold stock unit |
| GET    | `/api/store/categories`                      | Public      | Active categories |
| GET    | `/api/store/products`                        | Public      | Active products (`?categoryId=&search=`) |
| GET    | `/api/store/products/:id`                    | Public      | Single product |
| POST   | `/api/store/checkout`                        | Public      | Create a STORE order — `{ items:[{productId,quantity}], customerName, customerEmail, paymentMethod }` |
| GET    | `/api/store/orders/:orderId`                 | Public      | Order status + delivered codes once PAID |

Only users with `role = 'admin'` (the seeded account is admin by default) can manage
categories/products/stock — see `middleware/requireAdmin.js`.

Set `STORE_OWNER_EMAIL` in `.env` to control which merchant account's UPI details
(VPA/QR) customers pay into — defaults to the seeded `admin@example.com`.

If you already set up the database before this feature existed, run the migration
instead of re-running the full schema:

```bash
mysql -u root -p upi_payments < backend/sql/migration_store.sql
```

---

## 12. Production Checklist

- [ ] Set `NODE_ENV=production` and use a process manager (PM2/systemd/Docker).
- [ ] Put the backend behind HTTPS (nginx/Caddy reverse proxy or a managed LB).
- [ ] Use a managed MySQL instance with backups enabled.
- [ ] Set strict `CLIENT_URL` CORS origin (no `*`) in production.
- [ ] Consider moving from a Gmail IMAP polling hack to a formal PSP/webhook
      integration if transaction volume grows — the email-parsing approach is
      a great way to get started quickly, but doesn't scale to high volume.
- [ ] Monitor the `webhooks` table for `delivered = false` rows to catch
      merchant-side outages.
