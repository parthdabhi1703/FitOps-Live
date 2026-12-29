# FitOps Lite

**A full-stack MERN fitness e-commerce, wellness tracking, and operations platform** built with production-style architecture: atomic inventory control, backend-enforced B1G1/BXGY promotions, a dual-identity Progressive Web App (PWA), multilingual UX (English, Hindi, Gujarati), consent-gated BMI screening, FitTrack Pro gamification, a Gemini-powered shopping assistant with safe fallback, pluggable WhatsApp notifications, and Docker + Nginx load balancing across two stateless Express API instances.

<p align="center">
  <img alt="Node.js" src="https://img.shields.io/badge/Node.js-%3E%3D20-339933?style=flat-square&logo=node.js&logoColor=white" />
  <img alt="React" src="https://img.shields.io/badge/React-18.3-61DAFB?style=flat-square&logo=react&logoColor=black" />
  <img alt="Vite" src="https://img.shields.io/badge/Vite-6.0-646CFF?style=flat-square&logo=vite&logoColor=white" />
  <img alt="Tailwind CSS" src="https://img.shields.io/badge/Tailwind_CSS-3.4-06B6D4?style=flat-square&logo=tailwind-css&logoColor=white" />
  <img alt="Express" src="https://img.shields.io/badge/Express-4.21-000000?style=flat-square&logo=express&logoColor=white" />
  <img alt="MongoDB" src="https://img.shields.io/badge/MongoDB-7.0_%2F_Mongoose_8-47A248?style=flat-square&logo=mongodb&logoColor=white" />
  <img alt="Docker" src="https://img.shields.io/badge/Docker-Compose-2496ED?style=flat-square&logo=docker&logoColor=white" />
  <img alt="Nginx" src="https://img.shields.io/badge/Nginx-Load_Balanced-009639?style=flat-square&logo=nginx&logoColor=white" />
  <img alt="i18next" src="https://img.shields.io/badge/i18n-EN_%7C_HI_%7C_GU-059669?style=flat-square" />
  <img alt="Tests" src="https://img.shields.io/badge/API_Tests-39%2F39_Passing-16A34A?style=flat-square" />
</p>

> **Honest engineering note:** All core backend workflows — including Razorpay Phase 1 signature verification and webhook idempotency — are covered by automated integration tests (`39/39` passing) using an in-memory MongoDB instance, and the frontend builds cleanly with Vite code splitting. External integrations that require live credentials (**Gemini API**, **Meta WhatsApp Cloud API**, **Razorpay**) ship with safe deterministic fallback / mock / simulated modes. See [DEPLOYMENT.md](DEPLOYMENT.md), [LIVE_DEPLOYMENT_STATUS.md](LIVE_DEPLOYMENT_STATUS.md), and [Known Limitations & Development Status](#16-known-limitations--development-status) for the exact breakdown.

---

## Table of Contents

1. [Project Overview & Key Features](#1-project-overview--key-features)
2. [Customer Storefront & Admin Dashboard](#2-customer-storefront--admin-dashboard)
3. [FitTrack Pro, Subscriptions & Gamification](#3-fittrack-pro-subscriptions--gamification)
4. [FitBuddy AI (Gemini) & WhatsApp Integration](#4-fitbuddy-ai-gemini--whatsapp-integration)
5. [JWT Authentication & Security](#5-jwt-authentication--security)
6. [PWA, Responsive Design & Multilingual Support](#6-pwa-responsive-design--multilingual-support)
7. [Promotional Offers, Discounts & B1G1 Engine](#7-promotional-offers-discounts--b1g1-engine)
8. [MERN Architecture Diagram](#8-mern-architecture-diagram)
9. [Technology Stack](#9-technology-stack)
10. [Installation & Local Development](#10-installation--local-development)
11. [Environment Variables](#11-environment-variables)
12. [Docker, Nginx & Load Balancing Setup](#12-docker-nginx--load-balancing-setup)
13. [API Overview](#13-api-overview)
14. [Testing Instructions](#14-testing-instructions)
15. [Screenshots & Demo](#15-screenshots--demo)
16. [Known Limitations & Development Status](#16-known-limitations--development-status)

---

## 1. Project Overview & Key Features

FitOps Lite started as a modular MERN operations demo and evolved iteratively across six documented milestones ([Progress.md](Progress.md) → [Progress5.md](Progress5.md)):

| Milestone | Scope | Summary |
| --- | --- | --- |
| **v1.0** | Core MERN Platform | Auth + refresh rotation, RBAC, Products, Orders with atomic stock, CRM/Onboarding/Tickets, WhatsApp adapter, Docker + Nginx + k6 |
| **v2.0** | Storefront & AI | Redesigned storefront with local SVG artwork, Product Detail Page, upgraded tickets, **FitBuddy AI** (`@google/genai`), Admin Chatbot & System Health pages |
| **v3.0** | Mobile, PWA, i18n & Wellness | Mobile-first UX, PWA manifest/SW/offline fallback, EN/HI/GU `i18next`, Shop All mega menu, MRP discounts, consent-gated BMI + PDF export, FitTrack Pro, promo marquee |
| **v3.1** | Polish & Gamification | Fixed desktop PWA platform detection, reordered navbar, sliding `CartDrawer`, shared `PriceDisplay`, seamless infinite marquee, sticky navbar only, FitTrack streaks/calendar/charts/edit-delete |
| **v3.2** | UX Refinement & Offers | Full-`dvh` `CartDrawer` fixed footer, warm light-theme FitTrack Pro, separate FitTrack PWA (`/fittrack.webmanifest` + `/fittrack-app.html`), 2-decimal pricing, backend-enforced **B1G1 / BXGY Offer Engine** |
| **v3.2.1** | Mobile Audit | 20-file responsiveness polish (`360px`–`1440px`), mobile filter bottom sheet, compact 5-step order tracker, `dvh`-safe FitBuddy AI, single-column mobile form grids |

### Engineering Highlights
- **Zero trust on client pricing:** Every order recalculates MRP, selling price, promo discounts (B1G1/BXGY/%/fixed), 18% GST, and shipping on the backend. Client-submitted price/discount fields are rejected by `.strict()` Zod schemas.
- **Race-safe inventory:** Orders decrement stock with conditional MongoDB updates (`stock: { $gte: qty }`) and compensating rollbacks — verified with a **5-way concurrent oversell test**.
- **Privacy by design:** Health/BMI profiles require explicit consent (`consentGiven: true`), never apply adult BMI cutoffs to minors (`< 18`), are never sent to Gemini, and only expose anonymized consent metadata to admins.
- **Stateless horizontal scaling:** Two Express instances (`api-1`, `api-2`) sit behind Nginx `least_conn` load balancing with shared MongoDB state and `X-FitOps-Instance` headers for live inspection.

---

## 2. Customer Storefront & Admin Dashboard

### Customer Storefront (`StorefrontLayout`)
- **Homepage (`/`):** Seamless top promotional marquee (non-sticky), sticky main navbar (`[EN | हि | ગુ] [Logo] [HOME] [SHOP ALL ▼] [FitTrack Pro] [ABOUT] [CONTACT] [ACCOUNT] [CART]`), hero banner, horizontal-scrolling category cards, live featured products, dual promo banners, stock-sorted best sellers, value props, clearly labeled demo testimonials, FAQ accordion, and footer.
- **Shop All Mega Menu & Catalogue (`/store`):** Desktop hover/click/Escape mega menu across 7 categories (`All`, `Protein`, `Supplements`, `Equipment`, `Accessories`, `Wellness`, `Health & Fitness`). URL-synced search, category chips, min/max INR price filters, stock filter, and sorting — rendered as a **mobile bottom sheet** on `< lg`.
- **Product Detail Page (`/store/products/:id`):** High-contrast local SVG artwork (`ProductArtwork` with `onError` fallback), SKU, live stock status, 2-decimal `PriceDisplay`, quantity controls, Add to Cart (opens drawer), Buy Now, policy highlights, and related items.
- **Sliding Right-Side Cart Drawer (`CartDrawer`):** Shares the single `CartContext` (no duplicate cart state), uses `h-[100dvh] flex flex-col` with independently scrolling product list and fixed `shrink-0` footer, live `POST /api/offers/evaluate` preview, `FREE` unit badges, Escape/backdrop/X close, and body scroll lock.
- **Checkout & Orders (`/store/cart`, `/store/orders`):** Guest-browsable cart redirecting to sign-in before checkout; itemized MRP/product/promo/GST/shipping summary; 5-step order tracking (`pending → confirmed → packed → shipped → delivered`) with status history and direct support ticket deep-link.
- **Support Tickets (`/store/tickets`):** Create tickets linked to orders, filter by status, deep-link prefill (`?orderId=` / `?new=1`), two-way customer/admin reply threads, and closed-ticket guards.
- **BMI Calculator & Health Checkup (`/bmi-calculator` & `HealthCheckupModal`):** Non-blocking first-login checkup modal (complete or skip permanently), explicit consent checkbox, adult-only BMI screening ranges, minor protection notice, pure-JS client-side PDF download (`FitOps-Health-Checkup-Report.pdf`), edit, and permanent delete controls.
- **Informational Pages:** `/about`, `/contact`, `/login`, `/register`.

### Admin Operations Console (`AppLayout`)
All admin pages sit behind `ProtectedRoute` + server-side `requireRole('admin')`:

| Route | Page | Capabilities |
| --- | --- | --- |
| `/admin` | Overview Dashboard | 6 KPI cards (Revenue, Orders, Pending, Customers, Low Stock, Open Tickets), order status breakdown, FitBuddy AI & WhatsApp mode badges, serving instance indicator |
| `/admin/products` | Products & MRP | Create, edit, soft-delete, search, stock control, and MRP vs selling-price discount validation |
| `/admin/offers` | Offers / B1G1 | Create, edit, delete, and toggle `bogo`, `bxgy`, `percent`, `fixed`, `bundle`, and `bonus_trial` offers with priority, stackability, and usage limits |
| `/admin/orders` | Orders | Inspect customer & payment details, line-item/promo breakdowns, and advance fulfillment status (`pending` → `delivered` or `cancelled` with atomic restock) |
| `/admin/customers` | Customers & CRM | Aggregated spend/orders/open tickets, onboarding stage updates (`registered → profile_complete → first_order → active`), and order history |
| `/admin/tickets` | Support Queue | View all customer tickets, reply (auto-moves `open` → `in_progress`), adjust priority, and resolve/close |
| `/admin/fitness` | Memberships & Consent | FitTrack Pro subscription metrics/list + privacy-safe health consent audit table (no raw BMI/measurements exposed) with delete action |
| `/admin/promotions` | Promo Banner | Toggle top animated marquee banner, edit rotating messages, link URL, and scroll speed |
| `/admin/notifications` | Notifications | Inspect provider status (`MOCK MODE` vs `CLOUD API`), browse `NotificationLog` audit history, and trigger test notifications |
| `/admin/chatbot` | FitBuddy AI | Enable/disable assistant, edit safe system instructions, view request/fallback/error counters and `apiKeyConfigured` boolean (never exposes the key) |
| `/admin/system` | System Health | Live `/api/health` + `/api/instance` checks and a 10-request load-balancer distribution probe |

---

## 3. FitTrack Pro, Subscriptions & Gamification

FitTrack Pro lives at `/fitness-tracker` with a distinct **warm, friendly light theme** (`#F8FAFC` background, `#FFFFFF` cards, `#FFF7ED` accents, `#F97316` orange hover/active, `#1E293B` / `#64748B` text, `#16A34A` success) designed for beginners and everyday users — while keeping the storefront emerald green. The navbar link stays neutral grey normally and turns orange on hover and when active.

### Dashboard Features (All Computed from Real DB Records)
- **Streaks & Consistency:** Current streak, longest streak, and weekly active days — **strictly deduplicated by calendar date** (multiple logs on the same day count once).
- **Monthly Activity Calendar:** Prev/next month navigation distinguishing workout days, weight-log days, and rest days with accessible labels.
- **SVG Progress Charts:** Weight trend line chart, BMI history line chart, weekly workout count bar chart, and weekly duration bar chart.
- **Milestones / Achievements:** 6 real activity-based badges calculated from persisted logs (no fake stats).
- **Full CRUD Activity Logs:** Create `workout`, `weight`, `activity`, or `goal` records; **edit** (`PATCH /api/fitness/activity/:id`) and **delete** (`DELETE /api/fitness/activity/:id`) with strict owner-only checks and immediate stat recalculation.

### Membership Plans (Server-Side Entitlement)

| Plan | Code | Price | Regular Comparison | Calculated Savings | Duration | Notes |
| --- | --- | --- | --- | --- | --- | --- |
| **7-Day Free Trial** | `trial_7d` | ₹0.00 | — | — | 7 days | Atomic one-time guard (`freeTrialUsed`) |
| **Supplement Bonus** | `supplement_bonus_30d` | ₹0.00 | — | — | 30 days | One-time bonus unlocked by a non-cancelled `protein` or `supplements` order |
| **Monthly** | `monthly` | ₹99.00 | ₹99.00 | — | 30 days | Baseline rate (`simulated_test`) |
| **6 Months** | `six_months` | ₹399.00 | ₹594.00 | **~32.8%** | 180 days | `autoRenew: false` (`simulated_test`) |
| **12 Months** | `twelve_months` | ₹899.00 | ₹1,188.00 | **~24.3%** | 365 days | `autoRenew: false` (`simulated_test`) |

> **Simulated Checkout Notice:** Paid plans currently activate with `paymentMode: "simulated_test"` and `paymentStatus: "simulated_paid"` with `autoRenew: false`. No real payment gateway is charged or claimed.

---

## 4. FitBuddy AI (Gemini) & WhatsApp Integration

### FitBuddy AI (`POST /api/chat`)
- Floating emerald chat widget on every customer page (`FitBuddyChat.jsx`) with welcome message, suggested questions, typing indicator, minimize/close, session history, mode badge (`Gemini AI` / `Fallback Mode`), and language indicator (`EN` / `HI` / `GU`).
- Uses the official **`@google/genai`** Node.js SDK configured with `GEMINI_MODEL` (default: `gemini-3.8-flash`).
- **Controlled context:** Reads only active catalogue products via controlled service functions, configured policies, and (only when authenticated) the signed-in customer's own orders. Never queries arbitrary collections and never receives health/BMI profile data.
- **Human-in-the-loop tickets:** The model cannot create tickets, change orders, or modify inventory independently. Ticket creation requires clicking an **explicit confirmation card** in the UI.
- **Safety & resilience:** Dedicated rate limiter (`CHAT_RATE_LIMIT_MAX`), `.strict()` Zod schema (max `600`-char message, max `10` history items), graceful deterministic fallback when `GEMINI_API_KEY` is missing, rate-limited (`429`), or unavailable, and admin kill switch in `/admin/chatbot`. API keys are never exposed to the client or logged.

### WhatsApp Notification Adapter (`server/src/services/notification/`)
- Strategy-based abstraction switching cleanly via `NOTIFICATION_PROVIDER`:
  - **`mock` (default):** Persists every order/status/test notification in `NotificationLog` with `status: "mock_sent"`. Admin UI clearly displays **MOCK MODE**.
  - **`whatsapp_cloud`:** Sends outbound template/text requests to Meta's Graph API (`WHATSAPP_API_VERSION`, default `v21.0`).
- **Webhooks:** `GET /api/webhooks/whatsapp` supports Meta's `hub.verify_token` handshake; `POST /api/webhooks/whatsapp` verifies the raw request body using **HMAC-SHA256** (`x-hub-signature-256` with `WHATSAPP_APP_SECRET`).

---

## 5. JWT Authentication & Security

- **Password hashing:** `bcryptjs` with `12` salt rounds; `passwordHash` is excluded by default (`select: false`).
- **Dual-token auth:** Short-lived HS256 JWT access tokens (`15m`, `Authorization: Bearer`) + rotating **`HttpOnly`** refresh cookies (`7d`, scoped to `/api/auth`, `SameSite=lax`, configurable `COOKIE_SECURE`).
- **Refresh token reuse detection:** Only **SHA-256 hashes** of refresh tokens are stored in MongoDB (`RefreshToken` with TTL index). If a previously revoked token is replayed, all active sessions for that user are revoked.
- **Role-Based Access Control (RBAC):** Public `/api/auth/register` always assigns `role: "customer"` (rejects `role` injection via `.strict()` Zod). Admin routes enforce `requireRole('admin')`.
- **HTTP & input hardening:** `helmet()`, strict CORS origin allowlist (exposing `X-FitOps-Instance`), `express.json({ limit: '1mb' })`, `escapeRegex()` for search queries, centralized error handler without stack leaks in production, and tiered rate limiting (`apiLimiter`, `authLimiter`, `chatLimiter`).
- **Secret validation on startup:** `server/src/config/env.js` validates environment variables with Zod and rejects missing/short JWT secrets (`< 32` chars) or identical access/refresh secrets in production.

See [docs/security.md](docs/security.md) for full threat notes and hardening recommendations.

---

## 6. PWA, Responsive Design & Multilingual Support

### Dual Progressive Web App Identities
- **FitOps Lite Storefront PWA:** `/manifest.webmanifest` (`start_url: "/"`), 4 PNG icons (`180`, `192`, `512`, `maskable-512`), 3 shortcuts (`Shop`, `Tracker`, `Orders`), and offline fallback (`/offline.html`).
- **FitTrack Pro PWA:** Separate manifest `/fittrack.webmanifest` (`id: "/fitness-tracker"`, `start_url: "/fitness-tracker"`, orange theme `#F97316`), 4 orange PNG icons, and dedicated install document `/fittrack-app.html`.
- **Safe Service Worker (`/sw.js`):** Caches static assets and public shell only — **explicitly bypasses `/api/*`** and never caches authenticated responses, customer records, or health reports. Dispatches an update toast (`SWUpdateToast`) when a new worker is ready.
- **Strict platform detection (`detectPwaPlatform()`):** Avoids showing iOS Safari instructions on desktop Chrome/Edge; shares a single global `beforeinstallprompt` listener; hides buttons when already standalone; silently resets on prompt cancellation (no persistent error banner).
- *Compatibility note:* Chromium browsers support distinct manifest IDs across separate HTML documents on the same origin. Browsers that limit one installed app per origin (e.g., iOS Safari / Firefox) receive an honest fallback message inside `/fittrack-app.html`.

### Mobile-First Responsive UX (`360px`–`1440px`)
- Compact mobile header fitting `[Logo] + [EN | हि | ગુ] + [Cart]` at `360px`, sticky Blinkit-style search bar, horizontal-scrolling category strip, 2-column mobile product grid, fixed 5-tab bottom navigation (`Home`, `Categories`, `Tracker`, `Orders`, `Account`), collapsible mobile **Filters** bottom sheet, and `env(safe-area-inset-bottom)` padding throughout.
- `html, body` use `overflow-x: clip` (not `hidden`) so `position: sticky` works reliably on the main navbar.

### Multilingual Support (`i18next` + `react-i18next`)
- Supports **English (`en`)**, **Hindi (`hi`)**, and **Gujarati (`gu`)** with `Noto Sans Devanagari` and `Noto Sans Gujarati` font fallbacks.
- Language choice persists in `localStorage` and syncs to authenticated users via `PATCH /api/auth/preferences`.
- Translated areas include storefront navigation, mega menu, promo marquee defaults, product card actions, FitBuddy AI UI/suggested prompts (also sent as `language` to `POST /api/chat`), BMI calculator, FitTrack Pro key UI, and PWA installation guides.

---

## 7. Promotional Offers, Discounts & B1G1 Engine

- **MRP vs Selling Price:** `Product` stores integer `mrpPaise` (`>= pricePaise`) alongside `pricePaise`; `toDTO()` computes `mrpInr`, `savingsPaise`, `savingsInr`, and `discountPercent`.
- **Consistent 2-decimal display (`PriceDisplay.jsx`):** Renders selling price (`₹1,999.00`), strikethrough MRP (`₹2,999.00`), and savings callout (`You saved ₹1,000/- 🥳 · 33% OFF`) across cards, PDP, cart drawer, cart, and orders.
- **Configurable `Offer` model (`server/src/models/Offer.js`):** Supports `bogo`, `bxgy`, `percent`, `fixed`, `bundle`, and `bonus_trial` with eligible products/categories, min/buy/free quantities, dates, global `usageLimit`, `perCustomerLimit`, `priority`, `stackable`, and `isActive`.
- **Documented B1G1 / BXGY formula (`offer.service.js`):**
  ```text
  groupSize     = buyQty + freeQty
  freeUnits     = floor(qty / groupSize) * freeQty
  discountPaise = freeUnits * unitPricePaise
  ```
  *Example (B1G1, `buyQty=1, freeQty=1`):* `qty 1 → 0 free`, `qty 2 → 1 free`, `qty 3 → 1 free`, `qty 4 → 2 free`.
- **Checkout integrity:** `POST /api/orders` re-evaluates all offers server-side, enforces priority and non-stackable rules, calculates 18% GST on the post-promo taxable subtotal, decrements **full physical stock (including free units)**, and increments `Offer.usedCount`.
- **Seeded templates (`npm run seed`):** `BOGO-WHEY` (active demo), `B2G1-CREAT` (inactive), `EQUIP10` (inactive).

---

## 8. MERN Architecture Diagram

```mermaid
flowchart TB
    User["Browser / Installed PWA\n(FitOps Lite & FitTrack Pro)"]

    subgraph Edge["Edge Layer (Docker Compose :8080)"]
        Nginx["Nginx 1.27 Reverse Proxy\nleast_conn · /api/* + SPA"]
    end

    subgraph Frontend["Frontend Container"]
        Client["React 18 + Vite + Tailwind\ni18next (EN/HI/GU) · sw.js"]
    end

    subgraph Backend["Stateless API Tier"]
        API1["Express API api-1 (:5000 / :5001)\nHelmet · CORS · Zod · Rate Limit"]
        API2["Express API api-2 (:5000 / :5002)\nHelmet · CORS · Zod · Rate Limit"]
    end

    subgraph Data["Persistence"]
        Mongo[("MongoDB 7.0\nUsers · Products · Offers · Orders\nTickets · RefreshTokens · Logs\nHealthProfiles · Subscriptions\nFitnessActivities · Promotions\nChatbotSettings")]
    end

    subgraph External["External Services (Optional)"]
        Gemini["Google Gemini API\n@google/genai (gemini-3.8-flash)\nFallback if no key/429"]
        WA["Meta WhatsApp Cloud API\nGraph API + HMAC Webhook\nMock mode by default"]
    end

    User -->|"HTTP / HTTPS"| Nginx
    Nginx -->|"Static SPA / Manifests"| Client
    Nginx -->|"least_conn /api/*"| API1
    Nginx -->|"least_conn /api/*"| API2
    API1 --> Mongo
    API2 --> Mongo
    API1 -.->|"Optional"| Gemini
    API2 -.->|"Optional"| Gemini
    API1 -.->|"Optional"| WA
    API2 -.->|"Optional"| WA
```

For deeper architecture decisions and trade-offs, see [docs/architecture.md](docs/architecture.md).

---

## 9. Technology Stack

| Layer | Technologies |
| --- | --- |
| **Frontend** | React `18.3`, Vite `6.0`, React Router `6.28`, Tailwind CSS `3.4`, `lucide-react`, `i18next` + `react-i18next` |
| **PWA & Media** | Dual Web App Manifests, custom static-only Service Worker, offline fallback, pure-JS `%PDF-1.4` generator, local SVG artwork |
| **Backend** | Node.js (`>=20`, ESM), Express `4.21`, Mongoose `8.9`, Zod `3.24`, `jsonwebtoken`, `bcryptjs`, `helmet`, `cors`, `cookie-parser`, `express-rate-limit`, `dotenv` |
| **AI & Messaging** | `@google/genai` (`gemini-3.8-flash` default + fallback), pluggable WhatsApp Cloud API + mock adapter, HMAC-SHA256 webhook verification |
| **Database** | MongoDB `7.0` (Docker) / `mongodb-memory-server` (tests) |
| **Infrastructure** | Docker, Docker Compose, Nginx `1.27-alpine` (`least_conn`), `grafana/k6` load-test script |
| **Testing** | Node built-in test runner (`node --test`), `supertest`, `mongodb-memory-server` |

---

## 10. Installation & Local Development

### Prerequisites
- **Node.js `>= 20`** and **npm**
- **MongoDB** (local instance, MongoDB Atlas, or the `mongo:7.0` container via Docker Desktop)
- Optional: **Docker Desktop** for full load-balanced Compose stack

### Option A — Local Dev Servers (Recommended while coding)

1. **Clone the repository:**
   ```bash
   git clone https://github.com/parthdabhi1703/fitops-local.git
   cd fitops-local
   ```

2. **Install dependencies:**
   ```bash
   cd server && npm install
   cd ../client && npm install
   cd ..
   ```

3. **Configure backend environment:**
   ```powershell
   # PowerShell (Windows)
   Copy-Item server\.env.example server\.env

   # macOS / Linux / Git Bash
   cp server/.env.example server/.env
   ```
   Generate two distinct random secrets (`>= 32` chars) for `JWT_ACCESS_SECRET` and `JWT_REFRESH_SECRET`:
   ```bash
   node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
   ```
   Set `MONGO_URI`, `SEED_ADMIN_PASSWORD`, and `SEED_DEMO_CUSTOMER_PASSWORD` inside `server/.env`. (Leave `GEMINI_API_KEY` empty to run FitBuddy AI in safe fallback mode, and keep `NOTIFICATION_PROVIDER=mock` for local demos.)

4. **Seed demo data (idempotent):**
   ```bash
   cd server && npm run seed
   ```
   This seeds `1` admin account, `3` demo customers, fitness products with demo MRP discounts (including Wellness Programs and an out-of-stock SKU), and `3` offer templates (`BOGO-WHEY` active demo, `B2G1-CREAT` & `EQUIP10` inactive).

5. **Run backend and frontend in separate terminals:**
   ```bash
   # Terminal 1 — Express API (http://localhost:5000)
   cd server && npm run dev

   # Terminal 2 — Vite Frontend (http://localhost:5173, proxies /api -> :5000)
   cd client && npm run dev
   ```

6. **Open in browser:**
   - Customer Storefront: `http://localhost:5173`
   - FitTrack Pro: `http://localhost:5173/fitness-tracker`
   - Admin Console: `http://localhost:5173/admin` (sign in with `SEED_ADMIN_EMAIL` / `SEED_ADMIN_PASSWORD`)

> **Running MongoDB quickly via Docker (without starting the full stack):**
> ```bash
> docker run -d --name fitops-mongo -p 27017:27017 mongo:7.0
> ```

---

## 11. Environment Variables

Copy the safe templates — **never commit `.env`, `server/.env`, or `client/.env`**:
- Root Docker Compose template: [`.env.example`](.env.example)
- Local backend template: [`server/.env.example`](server/.env.example)

| Variable | Default / Example | Required | Scope | Description |
| --- | --- | --- | --- | --- |
| `NODE_ENV` | `development` / `production` | No | Server | Runtime mode |
| `PORT` | `5000` | No | Server | Express listen port |
| `INSTANCE_ID` | `api-local` (`api-1`/`api-2`) | No | Server | Returned in `X-FitOps-Instance` & `/api/instance` |
| `TRUST_PROXY` | `0` (`1` behind Nginx) | No | Server | Express `trust proxy` hops |
| `MONGO_URI` | `mongodb://127.0.0.1:27017/fitops_lite` | Yes | Server | MongoDB connection string |
| `JWT_ACCESS_SECRET` | *(32+ char random string)* | **Yes** | Server | Access token HS256 signing key |
| `JWT_REFRESH_SECRET` | *(distinct 32+ char random string)* | **Yes** | Server | Refresh token HS256 signing key |
| `JWT_ACCESS_TTL` | `15m` | No | Server | Access token TTL |
| `JWT_REFRESH_TTL` | `7d` | No | Server | Refresh token & cookie TTL |
| `CLIENT_ORIGIN` | `http://localhost:5173,http://localhost:8080` | No | Server | Comma-separated CORS origin allowlist |
| `COOKIE_SECURE` | `false` (`true` on HTTPS) | No | Server | Secure cookie flag |
| `COOKIE_SAME_SITE` | `lax` | No | Server | Cookie `SameSite` policy |
| `RATE_LIMIT_WINDOW_MS` | `60000` | No | Server | Global `/api` rate-limit window (ms) |
| `RATE_LIMIT_MAX` | `100` | No | Server | Global `/api` max requests per window |
| `AUTH_RATE_LIMIT_WINDOW_MS` | `900000` | No | Server | Auth endpoint window (ms) |
| `AUTH_RATE_LIMIT_MAX` | `15` | No | Server | Max register/login attempts per window |
| `CHAT_RATE_LIMIT_WINDOW_MS` | `60000` | No | Server | Chatbot window (ms) |
| `CHAT_RATE_LIMIT_MAX` | `20` | No | Server | Max `/api/chat` requests per window |
| `NOTIFICATION_PROVIDER` | `mock` | No | Server | `mock` or `whatsapp_cloud` |
| `WHATSAPP_API_VERSION` | `v21.0` | No | Server | Meta Graph API version |
| `WHATSAPP_PHONE_NUMBER_ID` | *(empty)* | Live WA | Server | Meta Business phone number ID |
| `WHATSAPP_ACCESS_TOKEN` | *(empty)* | Live WA | Server | Meta Graph bearer token (never exposed to frontend) |
| `WHATSAPP_WEBHOOK_VERIFY_TOKEN` | *(empty)* | Live WA | Server | Webhook GET handshake token |
| `WHATSAPP_APP_SECRET` | *(empty)* | Live WA | Server | Webhook HMAC-SHA256 signing secret |
| `GEMINI_API_KEY` | *(empty)* | Live AI | Server | Google AI Studio key (server-side only; never `VITE_*`) |
| `GEMINI_MODEL` | `gemini-3.8-flash` | No | Server | Gemini model name |
| `SEED_ADMIN_NAME` | `FitOps Admin` | Seed | CLI | Seeded admin display name |
| `SEED_ADMIN_EMAIL` | `admin@fitops.local` | Seed | CLI | Seeded admin login email |
| `SEED_ADMIN_PASSWORD` | *(placeholder)* | Seed | CLI | Seeded admin password (required by `npm run seed`) |
| `SEED_DEMO_CUSTOMER_PASSWORD` | *(placeholder)* | Seed | CLI | Shared password for seeded demo customers |

---

## 12. Docker, Nginx & Load Balancing Setup

[`docker-compose.yml`](docker-compose.yml) runs **5 services**: `mongo` (`7.0`), `api1` (`INSTANCE_ID=api-1`, host port `5001`), `api2` (`INSTANCE_ID=api-2`, host port `5002`), `client` (built Vite SPA), and `nginx` (`1.27-alpine`, host port `8080`).

1. **Create root `.env` from template** and fill in real secrets & seed passwords:
   ```powershell
   Copy-Item .env.example .env
   ```

2. **Build and launch all services:**
   ```bash
   docker compose up -d --build
   ```

3. **Seed the database inside Compose:**
   ```bash
   docker compose exec api1 npm run seed
   ```

4. **Check endpoints:**
   - Unified Web UI & API: `http://localhost:8080`
   - Nginx health: `http://localhost:8080/nginx-health`
   - API health (via Nginx): `http://localhost:8080/api/health`
   - Direct instances: `http://localhost:5001/api/instance` (`api-1`) and `http://localhost:5002/api/instance` (`api-2`)

5. **Verify `least_conn` load balancing across `api-1` and `api-2`:**
   ```powershell
   # Windows PowerShell
   .\infrastructure\verify-lb.ps1 -Requests 20
   ```
   ```bash
   # macOS / Linux / WSL
   for i in {1..20}; do curl -s http://localhost:8080/api/instance; echo; done
   ```

6. **Nginx details** ([`infrastructure/nginx/nginx.conf`](infrastructure/nginx/nginx.conf)):
   - `least_conn` upstream across `api1:5000` and `api2:5000` (`max_fails=3`, `fail_timeout=10s`, `keepalive 32`)
   - Exposes `X-Upstream-Addr` response header alongside Express's `X-FitOps-Instance`
   - Retries transient upstream errors (`error`, `timeout`, `502`, `503`, `504`)
   - Sets `server_tokens off` and `client_max_body_size 2m`

---

## 13. API Overview

All responses use consistent JSON envelopes: `{ "success": true, "data": ..., "meta?": ... }` or `{ "success": false, "error": { "code", "message", "details?" } }`.

| Group | Method | Endpoint | Auth | Purpose |
| --- | --- | --- | --- | --- |
| **System** | `GET` | `/api/health` | Public | DB readiness probe (`503` if degraded) |
| | `GET` | `/api/instance` | Public | `instanceId`, `hostname`, `pid`, `uptimeSec` |
| **Auth** | `POST` | `/api/auth/register` | Public | Register customer (always `customer` role) |
| | `POST` | `/api/auth/login` | Public | Issue access JWT + `HttpOnly` refresh cookie |
| | `POST` | `/api/auth/refresh` | Cookie | Rotate refresh token (reuse detection) |
| | `POST` | `/api/auth/logout` | Cookie | Revoke current refresh token |
| | `GET` | `/api/auth/me` | Auth | Current authenticated user profile |
| | `PATCH` | `/api/auth/preferences` | Auth | Update `preferredLanguage` & `healthCheckupStatus` |
| **Products** | `GET` | `/api/products` | Public* | Search, category (incl. `health-fitness`), price, stock, sort, paginate (*admins can include inactive) |
| | `GET` | `/api/products/:id` | Public* | Single product with computed MRP/savings/discount |
| | `POST` | `/api/products` | Admin | Create product (`mrpPaise >= pricePaise`) |
| | `PATCH` | `/api/products/:id` | Admin | Update product / MRP / stock (alias: `PATCH /api/admin/products/:id`) |
| | `DELETE` | `/api/products/:id` | Admin | Soft-delete product (`isActive: false`) |
| **Offers** | `GET` | `/api/offers/active` | Public | List active promotional offers |
| | `POST` | `/api/offers/evaluate` | Hybrid | Preview cart discounts & free units from backend |
| | `GET / POST` | `/api/admin/offers` | Admin | List / create configurable offers |
| | `PATCH / DELETE` | `/api/admin/offers/:id` | Admin | Update / toggle / delete offer |
| **Orders** | `POST` | `/api/orders` | Auth | Create order (server totals, B1G1, GST, atomic stock decrement) |
| | `GET` | `/api/orders` | Auth | List own orders (admin sees all) |
| | `GET` | `/api/orders/:id` | Owner/Admin | Order detail & status history |
| | `PATCH` | `/api/orders/:id/status` | Admin | Advance fulfillment status or cancel with atomic restock |
| **CRM & Admin** | `GET` | `/api/customers` | Admin | Customer listing with order/ticket aggregations |
| | `GET` | `/api/customers/:id` | Owner/Admin | Customer profile |
| | `GET` | `/api/customers/:id/orders` | Owner/Admin | Customer order history |
| | `PATCH` | `/api/customers/:id/onboarding` | Admin | Update onboarding stage & notes |
| | `GET` | `/api/admin/overview` | Admin | Dashboard KPIs & order status counts |
| **Tickets** | `POST` | `/api/tickets` | Auth | Raise ticket (optionally linked to own order) |
| | `GET` | `/api/tickets` | Auth | List own tickets (admin sees all) |
| | `GET` | `/api/tickets/:id` | Owner/Admin | Ticket detail & thread |
| | `POST` | `/api/tickets/:id/messages` | Owner/Admin | Reply (admin reply auto-transitions `open → in_progress`) |
| | `PATCH` | `/api/tickets/:id` | Admin | Update priority / status |
| **FitBuddy AI** | `GET` | `/api/chat/status` | Public | Public chatbot availability & mode |
| | `POST` | `/api/chat` | Hybrid | Rate-limited message handler (EN/HI/GU, fallback-safe) |
| | `GET / PATCH` | `/api/admin/chatbot` | Admin | Health counters, enable toggle & system instructions |
| **Health & BMI** | `GET / POST / DELETE` | `/api/health-profile` | Auth | Read, save consented BMI profile, or permanently delete |
| | `GET / DELETE` | `/api/admin/health-profiles` (`/:userId`) | Admin | Privacy-safe consent audit & deletion |
| **FitTrack Pro** | `GET` | `/api/fitness/plans` | Public | Dynamic plans & savings vs ₹99/mo |
| | `GET` | `/api/fitness/subscription` | Auth | Entitlement, history, trial & bonus eligibility |
| | `POST` | `/api/fitness/start-trial` | Auth | One-time 7-day free trial |
| | `POST` | `/api/fitness/claim-bonus-trial` | Auth | One-time 30-day bonus (requires supplement order) |
| | `POST` | `/api/fitness/subscribe` | Auth | Simulated paid plan activation (`autoRenew: false`) |
| | `POST` | `/api/fitness/cancel` | Auth | Cancel active membership |
| | `GET` | `/api/fitness/progress` | Auth | Deduplicated streaks, calendar map, charts, achievements & logs |
| | `POST` | `/api/fitness/activity` | Active Member | Log workout, weight, activity, or goal |
| | `PATCH / DELETE` | `/api/fitness/activity/:id` | Owner | Edit or delete log & recalculate stats |
| | `GET` | `/api/admin/fitness/overview` & `/api/admin/subscriptions` | Admin | Membership metrics & history |
| **Promotions** | `GET` | `/api/promotions/banner` | Public | Fetch top animated marquee config |
| | `GET / PATCH` | `/api/admin/promotions/banner` | Admin | Manage promo banner |
| **Notifications** | `GET` | `/api/notifications/status` | Admin | Provider mode & configuration flags |
| | `GET` | `/api/notifications` | Admin | Paginated `NotificationLog` history |
| | `POST` | `/api/notifications/test` | Admin | Trigger test notification |
| | `GET / POST` | `/api/webhooks/whatsapp` | Meta Token / HMAC | Webhook verification & status callbacks |

---

## 14. Testing Instructions

### Backend Integration Suite (`35/35` passing, no external MongoDB needed)
Runs all `8` test files against `mongodb-memory-server` using Node's native test runner:
```bash
cd server
npm test
```

| Test File | Coverage |
| --- | --- |
| `module1-auth.test.js` | Health/instance, 404, CORS, register/bcrypt/cookie, role-escalation block, login, refresh rotation + reuse revocation, logout, rate limits |
| `module2-products.test.js` | RBAC, duplicate SKU `409`, soft delete, safe regex search, category/price/stock filters, sort, pagination, validation |
| `module3-orders.test.js` | Server pricing, duplicate merging, shipping threshold, client price rejection, rollback, **5-way concurrent oversell race**, transitions & restock |
| `module4-crm.test.js` | Admin overview & CRM RBAC, customer isolation, onboarding updates, tickets & reply auto-transitions |
| `module5-notifications.test.js` | Mock notifications, stubbed WhatsApp Cloud API adapter, webhook handshake & HMAC signature verification |
| `module6-chatbot.test.js` | Missing-key fallback, inactive SKU hiding, guest privacy, auth order lookup, explicit ticket confirmation, injected Gemini SDK + `429` fallback, admin toggle |
| `module7-v3-features.test.js` | MRP/discount math, adult vs minor BMI & consent privacy, FitTrack trials/bonus/simulated checkout, promo banner, i18n prefs, streak dedup & owner edit/delete |
| `module8-offers.test.js` | B1G1 eligibility, multi-qty (`4 → 2 free`), ineligible items, full stock deduction, per-customer limit, expired offers, B2G1, non-stackable priority |
| `module9-payments.test.js` | Safe Razorpay config (no secret leak), server-side order total, cross-user rejection, constant-time HMAC verify, webhook idempotency, CORS/cookie env guards |

### Production Cloud Deployment (Vercel + Render + MongoDB Atlas)

FitOps Lite is prepared for cloud deployment via GitHub Actions CI ([`.github/workflows/ci.yml`](.github/workflows/ci.yml)), [`render.yaml`](render.yaml), and [`client/vercel.json`](client/vercel.json).

```mermaid
flowchart LR
  User["Browser / PWA"] -->|HTTPS| Vercel["Vercel (React + Vite SPA)"]
  Vercel -->|"HTTPS + Credentials (JWT + HttpOnly Cookie)"| Render["Render (Express API · Node 22)"]
  Render -->|"TLS SRV Pool"| Atlas["MongoDB Atlas"]
  Render --> Gemini["Google Gemini API"]
  Render --> WhatsApp["Meta WhatsApp Cloud API"]
  Render --> Razorpay["Razorpay (Test / Live)"]
```

See **[DEPLOYMENT.md](DEPLOYMENT.md)** for full step-by-step setup instructions and **[LIVE_DEPLOYMENT_STATUS.md](LIVE_DEPLOYMENT_STATUS.md)** for current verification status.

### Frontend Production Build
```bash
cd client
npm run build
```
Latest verified output: `1651` modules transformed (`dist/index.html` `0.96 kB`, CSS `51.19 kB` / gzip `8.84 kB`, JS `500.24 kB` / gzip `137.05 kB`).

### Docker Compose Syntax Validation
```bash
docker compose config --quiet
```

### Load Testing (`k6`)
See [`infrastructure/k6/load-test.js`](infrastructure/k6/load-test.js) and [`docs/performance.md`](docs/performance.md) for running `20` / `50` / `100` VU tests against `http://localhost:8080`:
```bash
docker run --rm -i --network host grafana/k6 run - < infrastructure/k6/load-test.js
```

---

## 15. Screenshots & Demo

> *Live demo deployment and screenshot captures are pending final publishing.* Add screenshots to `docs/screenshots/` and replace the placeholders below once captured against a running Docker stack or production deployment:

| View | Preview |
| --- | --- |
| Storefront Homepage & Shop All Mega Menu (Desktop) | `<!-- TODO: docs/screenshots/home-desktop.png -->` |
| Mobile Storefront (`360px` / `390px`) & Cart Drawer | `<!-- TODO: docs/screenshots/mobile-cart-drawer.png -->` |
| FitTrack Pro Light Dashboard (Calendar, Streaks & Charts) | `<!-- TODO: docs/screenshots/fittrack-pro.png -->` |
| FitBuddy AI Chat Assistant (EN / HI / GU) | `<!-- TODO: docs/screenshots/fitbuddy-ai.png -->` |
| Admin Console (Overview, Offers / B1G1 & System Health) | `<!-- TODO: docs/screenshots/admin-dashboard.png -->` |

---

## 16. Known Limitations & Development Status

### Verified vs Mocked / Pending Matrix

| Feature / Integration | Status | Notes |
| --- | --- | --- |
| Auth, JWT, Refresh Rotation, RBAC | **Working & Tested** | `10/10` automated tests passing |
| Products, MRP Discounts, Atomic Orders | **Working & Tested** | Includes 5-way concurrent oversell protection |
| B1G1 / BXGY / Promo Offer Engine | **Working & Tested** | `3/3` automated tests passing; seeded demo offers |
| CRM, Onboarding & Support Tickets | **Working & Tested** | Connected across customer & admin consoles |
| BMI Calculator, Consent & PDF Export | **Working & Tested** | Adult/minor separation, consent-gated, privacy-safe admin audit |
| FitTrack Pro Streaks, Calendar, Charts, CRUD | **Working & Tested** | Owner-verified edit/delete & date-deduplicated streaks |
| FitTrack Pro Paid Checkout | **Simulated (`simulated_test`)** | `autoRenew: false`; no live Razorpay/Stripe integration |
| FitBuddy AI (`@google/genai`) | **Tested w/ Mock SDK & Fallback** | Live Gemini API call (`gemini-3.8-flash`) not yet verified with a real key |
| WhatsApp Notifications | **Mock Mode + Stubbed Tests** | Live Meta Cloud API delivery not yet verified with real credentials |
| Dual PWA Manifests & `sw.js` | **Validated Statically** | Manifests & icons verified; live HTTPS phone install tests pending |
| Mobile Responsiveness (`360px`–`1440px`) | **Build Verified** | `vite build` passes; real-device visual QA (incl. HI/GU scripts) recommended |
| Docker Compose + Nginx + `k6` | **Config Validated** | `docker-compose.yml` valid; full stack boot & `k6` run require root `.env` |

### Additional Notes
- **Demo data labels:** Seeded product MRP discounts, customer testimonials, and the active `BOGO-WHEY` offer are clearly labeled as demo data.
- **No secret leakage:** `.gitignore` excludes `.env`, `.env.*`, `server/.env*`, `client/.env*`, `*.pem`, `*.key`, `node_modules/`, and build outputs.
- **i18n coverage:** Primary customer flows, navigation, FitBuddy AI, BMI, FitTrack Pro, and PWA prompts are translated in EN/HI/GU; secondary admin labels and some FAQ/footer copy remain English.
- **Further reading:** [docs/architecture.md](docs/architecture.md) · [docs/security.md](docs/security.md) · [docs/performance.md](docs/performance.md) · [Progress.md](Progress.md) – [Progress5.md](Progress5.md)

---

<p align="center">Built as a portfolio demonstration of clean MERN architecture, security-first API design, AI fallback resilience, and Docker/Nginx operations.</p>
