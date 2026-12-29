# FitOps Lite — Production Deployment Guide

This guide covers deploying **FitOps Lite** (`FitOps-Live`) to:
- **Database:** MongoDB Atlas
- **Backend API:** Render (Node.js 22 Web Service)
- **Frontend SPA / PWA:** Vercel (React + Vite)
- **Source & CI:** GitHub (`https://github.com/parthdabhi1703/FitOps-Live.git`)

```mermaid
flowchart LR
  User["Browser / PWA"] -->|HTTPS| Vercel["Vercel (React + Vite SPA)"]
  Vercel -->|"HTTPS + Credentials (Bearer JWT + HttpOnly Cookie)"| Render["Render (Express API · Node 22)"]
  Render -->|"TLS SRV Pool"| Atlas["MongoDB Atlas (Production DB)"]
  Render -->|"Server-side API Key"| Gemini["Google Gemini API"]
  Render -->|"Optional Cloud Mode + HMAC Webhook"| WhatsApp["Meta WhatsApp Cloud API"]
  Render -->|"Phase 1 Test / Phase 2 Live + HMAC Webhook"| Razorpay["Razorpay Payments"]
```

---

## A. MongoDB Atlas Setup

1. Create a **dedicated production cluster** (M0 Free Tier works for initial launch; upgrade to M10+ for SLA/backups/lower latency).
2. Create a **separate production database user** (do **not** reuse local dev credentials) with **Read and write to any database** scoped only to your production database (e.g., `fitops_prod`).
3. Configure **Network Access**:
   - Prefer Render's outbound static IPs on paid plans, or temporarily allow `0.0.0.0/0` **only** because Render free instances use dynamic egress IPs (keep a very strong random password + TLS enabled!).
4. Copy the SRV connection string and append the dedicated production DB name:
   ```text
   mongodb+srv://<PROD_USER>:<ENCODED_PASSWORD>@<CLUSTER>.mongodb.net/fitops_prod?retryWrites=true&w=majority&appName=FitOpsLive
   ```
5. The backend (`server/src/config/db.js`) configures connection pooling (`maxPoolSize: 20`, `minPoolSize: 2` in production), disconnection/reconnection logging, timeouts, and clean shutdown automatically. Mongoose preserves and creates all declared schema indexes on startup.

---

## B. Render Service Creation

1. Log in to **Render** and click **New → Web Service** (or **New → Blueprint** to auto-import `render.yaml`).
2. Connect GitHub repository: `parthdabhi1703/FitOps-Live`, branch: `main`.
3. Configure service settings:
   - **Root Directory:** `server`
   - **Runtime:** `Node`
   - **Build Command:** `npm ci --omit=dev`
   - **Start Command:** `npm start`
   - **Health Check Path:** `/api/health`
   - **Instance Type:** `Free` (note limitations in Section O)
4. Server binds to `0.0.0.0` and respects `process.env.PORT`.

---

## C. Render Environment Variables

Set these in the Render Dashboard (**Environment** tab). **Never commit real values.**

| Variable | Example / Required Value | Notes |
| --- | --- | --- |
| `NODE_ENV` | `production` | **Required on Render.** Disables stack traces, enforces secure cookie defaults, requires explicit `CLIENT_ORIGIN`, and enables production MongoDB pooling. Auto-defaults to `production` if Render runtime variables (`RENDER=true`) are detected. |
| `NODE_VERSION` | `22.14.0` | Matches local & CI Node 22 |
| `INSTANCE_ID` | `fitops-render-prod` | Shown in `X-FitOps-Instance` & `/api/health`. If omitted on Render, falls back to `RENDER_INSTANCE_ID` → `RENDER_SERVICE_NAME` → hostname (never `api-local`). |
| `TRUST_PROXY` | `1` | Required behind Render's TLS proxy (defaults to `1` in production/Render). |
| `MONGO_URI` | `mongodb+srv://...` | Dedicated production Atlas URI (**append `/fitops_prod` DB name**, not default `test`). |
| `JWT_ACCESS_SECRET` | `<64-char random hex>` | Must be ≥ 32 chars & differ from refresh secret |
| `JWT_REFRESH_SECRET` | `<64-char random hex>` | Must be ≥ 32 chars & differ from access secret |
| `JWT_ACCESS_TTL` | `15m` | Short-lived access token |
| `JWT_REFRESH_TTL` | `7d` | Rotated HttpOnly refresh token |
| `CLIENT_ORIGIN` | `https://YOUR-APP.vercel.app` | **Required in production.** Exact Vercel origin (comma-separate custom domains; **no wildcard `*`**). |
| `COOKIE_SECURE` | `true` | Mandatory for HTTPS cross-origin cookies (defaults to `true` in production). |
| `COOKIE_SAME_SITE` | `none` | Required when Vercel & Render are on different domains. |
| `RATE_LIMIT_WINDOW_MS` | `60000` | Global API window |
| `RATE_LIMIT_MAX` | `100` | Max requests per IP per window |
| `AUTH_RATE_LIMIT_WINDOW_MS` | `900000` | Auth limiter window (15 min) |
| `AUTH_RATE_LIMIT_MAX` | `15` | Auth attempts per window |
| `CHAT_RATE_LIMIT_WINDOW_MS` | `60000` | FitBuddy AI window |
| `CHAT_RATE_LIMIT_MAX` | `20` | FitBuddy AI messages per window |
| `NOTIFICATION_PROVIDER` | `mock` (or `whatsapp_cloud`) | Keep `mock` until Meta Cloud creds are live |
| `WHATSAPP_API_VERSION` | `v21.0` | Meta Graph API version |
| `WHATSAPP_PHONE_NUMBER_ID` | _(optional)_ | From Meta Developer Console |
| `WHATSAPP_ACCESS_TOKEN` | _(optional)_ | Permanent system user token |
| `WHATSAPP_WEBHOOK_VERIFY_TOKEN` | _(optional)_ | Random secret matching Meta webhook setup |
| `WHATSAPP_APP_SECRET` | _(optional)_ | Used for `X-Hub-Signature-256` HMAC |
| `GEMINI_API_KEY` | _(optional)_ | Server-side only; falls back cleanly if missing/quota exceeded |
| `GEMINI_MODEL` | `gemini-3.8-flash` | Configured Gemini model |
| `PAYMENT_MODE` | `simulated` (Phase 1: `razorpay_test`) | Use `razorpay_live` only after KYC onboarding |
| `RAZORPAY_KEY_ID` | _(optional)_ | `rzp_test_*` for Phase 1; `rzp_live_*` for Phase 2 |
| `RAZORPAY_KEY_SECRET` | _(optional)_ | Server-side only |
| `RAZORPAY_WEBHOOK_SECRET` | _(optional)_ | Used for `X-Razorpay-Signature` HMAC |

Generate strong JWT secrets locally:
```bash
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

---

## D. Vercel Project Configuration

1. Log in to **Vercel** and click **Add New → Project**.
2. Import `parthdabhi1703/FitOps-Live`.
3. Configure Build & Root settings:
   - **Framework Preset:** `Vite`
   - **Root Directory:** `client`
   - **Build Command:** `npm run build`
   - **Output Directory:** `dist`
4. `client/vercel.json` is already included to:
   - Rewrite SPA deep links (`/fitness-tracker`, `/bmi-calculator`, `/store/orders`, `/store/tickets`, `/admin/*`) to `/index.html`.
   - Preserve static PWA files (`/manifest.webmanifest`, `/fittrack.webmanifest`, `/fittrack-app.html`, `/sw.js`, `/offline.html`, `/icons/*`, `/images/*`).
   - Serve `/sw.js` with `no-cache, no-store, must-revalidate`.
   - Apply security headers (`X-Content-Type-Options`, `Referrer-Policy`, `X-Frame-Options`).

---

## E. Vercel Environment Variables

Set in Vercel → **Project Settings → Environment Variables**:

| Variable | Value |
| --- | --- |
| `VITE_API_URL` | `https://YOUR-RENDER-BACKEND.onrender.com/api` |

> **SECURITY:** Never place `GEMINI_API_KEY`, `MONGO_URI`, `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, `WHATSAPP_ACCESS_TOKEN`, `RAZORPAY_KEY_SECRET`, or `RAZORPAY_WEBHOOK_SECRET` inside Vercel `VITE_*` variables. They are embedded into public client JavaScript bundles.

---

## F. Frontend & Backend URL Configuration

After both services are deployed:
1. Copy your exact Render URL (e.g., `https://fitops-live-api.onrender.com`).
2. Set Vercel's `VITE_API_URL` to `https://fitops-live-api.onrender.com/api` and **redeploy Vercel** (Vite injects env vars at build time).
3. Copy your exact Vercel URL (e.g., `https://fitops-live.vercel.app`).
4. Set Render's `CLIENT_ORIGIN` to `https://fitops-live.vercel.app` (no trailing slash needed; server strips trailing slashes).

---

## G. CORS Setup

- Canonical env var: **`CLIENT_ORIGIN`** (comma-separated exact origins; trailing slashes normalized). `CORS_ORIGIN` and `CLIENT_URL` are also accepted if `CLIENT_ORIGIN` is unset.
- Production frontend origin: **`https://fitops-live.vercel.app`**.
- Wildcard `*` is explicitly rejected at startup because `credentials: true` is enabled.
- On Render production, stale `localhost` / `127.0.0.1` origins are automatically excluded while `https://fitops-live.vercel.app` is preserved; `localhost` remains supported in development and local Docker Compose.
- `app.use(cors(corsOptions))` and `app.options('*', cors(corsOptions))` execute **before** rate limiters and all API routes.
- Allowed headers: `Content-Type`, `Authorization`, `X-CSRF-Token`.
- Allowed methods: `GET`, `POST`, `PUT`, `PATCH`, `DELETE`, `OPTIONS` (`optionsSuccessStatus: 204`).
- Exposed headers: `X-FitOps-Instance`.
- Disallowed browser origins receive HTTP `403 CORS_FORBIDDEN`.
- `client/vercel.json` also rewrites `/api/:path*` to `https://fitops-backend.onrender.com/api/:path*`, making browser API requests and HttpOnly refresh cookies first-party on `https://fitops-live.vercel.app`.

---

## H. Cookie Configuration (Cross-Domain Vercel ↔ Render)

Because the frontend (`*.vercel.app`) and backend (`*.onrender.com`) live on different domains:
- Access token is held **in memory** in `AuthContext` and sent via `Authorization: Bearer <token>`.
- Refresh token is stored in an **`HttpOnly` cookie** (`fitops_refresh_token`, `Path=/api/auth`) with:
  - `COOKIE_SECURE=true`
  - `COOKIE_SAME_SITE=none`
- `loadEnv()` throws on startup if `COOKIE_SAME_SITE=none` is paired with `COOKIE_SECURE=false`.
- **Important browser note:** Modern browsers (Safari ITP, Brave, Chrome incognito third-party cookie restrictions) may block cross-site cookies between `*.vercel.app` and `*.onrender.com`. For the most reliable production refresh-cookie behavior, attach custom subdomains on the same registrable domain (e.g., `app.yourdomain.com` on Vercel + `api.yourdomain.com` on Render) and test login + reload on target browsers.

---

## I. Google Gemini API Setup

1. Create an API key in Google AI Studio.
2. Add `GEMINI_API_KEY` and `GEMINI_MODEL=gemini-3.8-flash` on Render (**Environment** tab).
3. FitBuddy AI enforces rate limiting (`CHAT_RATE_LIMIT_MAX`), message-length Zod validation, read-only catalogue context, and customer-scoped order lookup.
4. If the key is missing or quota is exhausted, `/api/chat` automatically falls back to deterministic catalogue lookup without crashing.
5. Verify live status as admin at `/admin/chatbot` or `GET /api/admin/chatbot`.

---

## J. Meta WhatsApp Cloud API Setup

1. Create a Meta App with the **WhatsApp** product.
2. Set on Render:
   - `NOTIFICATION_PROVIDER=whatsapp_cloud`
   - `WHATSAPP_PHONE_NUMBER_ID`
   - `WHATSAPP_ACCESS_TOKEN`
   - `WHATSAPP_WEBHOOK_VERIFY_TOKEN`
   - `WHATSAPP_APP_SECRET`
3. Configure the Meta Webhook Callback URL:
   - **Callback URL:** `https://YOUR-RENDER-BACKEND.onrender.com/api/webhooks/whatsapp`
   - **Verify Token:** matches `WHATSAPP_WEBHOOK_VERIFY_TOKEN`
   - Subscribe to `messages` status updates.
4. Webhook `POST` requests verify `X-Hub-Signature-256` against the raw request body using constant-time HMAC-SHA256.
5. Notification failures never break checkout; status is recorded in `NotificationLog` and visible in `/admin/notifications`.
6. Until eligible Meta credentials & recipient opt-ins exist, keep `NOTIFICATION_PROVIDER=mock`.

---

## K. Razorpay Setup (Phase 1 Test & Phase 2 Live)

### Phase 1 — Test Mode
1. Create a Razorpay account and generate **Test Mode** API keys (`rzp_test_*`).
2. Set on Render:
   - `PAYMENT_MODE=razorpay_test`
   - `RAZORPAY_KEY_ID=rzp_test_...`
   - `RAZORPAY_KEY_SECRET=...`
   - `RAZORPAY_WEBHOOK_SECRET=...`
3. Configure webhook in Razorpay Dashboard → **Webhooks**:
   - **URL:** `https://YOUR-RENDER-BACKEND.onrender.com/api/webhooks/razorpay`
   - **Events:** `payment.captured`, `order.paid`, `payment.failed`
4. Backend endpoints:
   - `GET /api/payments/config` (returns publishable `keyId` & mode only — never secrets)
   - `POST /api/payments/orders/:orderId/razorpay-order` (uses authoritative DB `order.totalPaise`)
   - `POST /api/payments/orders/:orderId/verify` (constant-time HMAC verification, idempotent)
   - `POST /api/webhooks/razorpay` (raw-body HMAC verification, event-ID idempotency)
5. Admin Dashboard (`/admin/orders`) clearly badges orders as **Demo / COD**, **Simulated**, **Test · Paid/Pending**, or **Live · Paid/Pending**.

### Phase 2 — Live Activation Checklist
Do **not** switch to `PAYMENT_MODE=razorpay_live` until:
- Razorpay merchant KYC & business website verification are approved.
- Live keys (`rzp_live_*`) and a separate live webhook secret are configured on Render.
- Privacy Policy, Terms & Conditions, Refund/Cancellation Policy, and Contact pages are live on your production domain.
- Small real-transaction smoke test & refund test pass end-to-end.

---

## L. Initial Production Database Seeding

`server/src/seed/seed.js` uses idempotent `$setOnInsert` upserts (never overwrites existing records) and **refuses to run when `NODE_ENV=production`** unless `ALLOW_PRODUCTION_SEED=true` is explicitly set.

To bootstrap an empty production database **once** from your trusted local terminal (pointing to Atlas only for that command):
```bash
cd server
ALLOW_PRODUCTION_SEED=true NODE_ENV=production \
MONGO_URI="mongodb+srv://..." \
SEED_ADMIN_EMAIL="admin@yourdomain.com" \
SEED_ADMIN_PASSWORD="<STRONG_UNIQUE_PASSWORD>" \
SEED_DEMO_CUSTOMER_PASSWORD="<STRONG_UNIQUE_PASSWORD>" \
npm run seed
```
Do **not** set `ALLOW_PRODUCTION_SEED=true` permanently in Render environment variables. Never run demo seeding on an active customer database.

---

## M. Production Smoke Testing Checklist

1. `GET https://fitops-backend.onrender.com/api/health` → `200 OK`:
   - `data.status: "ok"`
   - `data.ready: true`
   - `data.database: "connected"`
   - `data.environment: "production"` (NOT `"development"`)
   - `data.instanceId: "fitops-render-prod"` (or your Render instance/service ID — NOT `"api-local"`)
   - Verify NO secrets, URIs, tokens, or stack traces appear in the response.
2. Open `https://YOUR-APP.vercel.app/` over HTTPS.
3. Verify direct URL reloads work: `/store`, `/fitness-tracker`, `/bmi-calculator`, `/store/orders`, `/store/tickets`, `/admin`.
4. Register a customer, reload page, verify session persists via refresh cookie (or re-test with custom same-site domain).
5. Test English / Hindi / Gujarati language switch.
6. Test adding `2x IsoPro Whey` (verify B1G1 discount in drawer + server-side checkout total).
7. Place a test order and verify it appears in `/store/orders` and `/admin/orders` with honest payment mode badge.
8. Log in as admin → verify `/admin/products`, `/admin/offers`, `/admin/customers`, `/admin/tickets`, `/admin/fitness`, `/admin/chatbot`, `/admin/notifications`, `/admin/system`.
9. Test customer isolation: confirm a customer cannot access `/api/admin/*` or another customer's orders/activities.
10. Test PWA installability on desktop Chrome/Edge and Android Chrome (plus `/fittrack-app.html`).
11. Test FitBuddy AI reply (live Gemini or graceful fallback).

---

## N. Rollback Procedure

- **Vercel:** Project → **Deployments** → find last known-good deployment → **⋯ → Promote to Production**.
- **Render:** Service → **Events / Deploys** → select previous healthy deploy → **Rollback to this deploy**.
- **Database:** Never run destructive migrations without an Atlas snapshot backup. Restore from MongoDB Atlas **Backup / Snapshots** if needed.
- **Emergency feature disable:**
  - FitBuddy AI can be disabled immediately in `/admin/chatbot`.
  - Promotional offers can be deactivated immediately in `/admin/offers`.
  - WhatsApp can be switched back to `NOTIFICATION_PROVIDER=mock` in Render env vars.
  - Razorpay can be switched back to `PAYMENT_MODE=simulated` in Render env vars.

---

## O. Free-Tier Limitations

- **Render Free Web Service:**
  - Spins down after ~15 minutes of inactivity; the first request after idle takes **30–60 seconds** (cold start). This affects first API call, FitBuddy AI, and webhook delivery latency.
  - Limited to **512 MB RAM** and shared CPU; avoid heavy synchronous tasks.
  - Ephemeral filesystem (FitOps Lite stores all state in MongoDB Atlas, so this is safe).
  - No static outbound IPs on free plan.
- **MongoDB Atlas M0 Free Cluster:**
  - 512 MB storage, shared RAM/CPU, max 500 connections, no automated point-in-time recovery.
- **Vercel Hobby Plan:**
  - Great for static Vite SPAs and non-commercial/personal demos; check Vercel's terms before commercial traffic.
- **Cross-site cookies (`*.vercel.app` ↔ `*.onrender.com`):**
  - May be blocked by strict browser third-party cookie policies unless moved behind custom subdomains sharing one root domain.
