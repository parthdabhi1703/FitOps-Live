# FitOps Lite — Architecture & Engineering Decisions

## Overview

FitOps Lite is a fitness-commerce operations platform built on a modular MERN stack with a reverse-proxied, multi-instance Node.js backend behind Nginx.

```text
Browser (React + Vite + Tailwind)
        │
        ▼
   Nginx :8080  (least_conn upstream, /api/ -> backends, / -> SPA)
    ├── api1 :5000  (INSTANCE_ID=api-1, stateless)
    └── api2 :5000  (INSTANCE_ID=api-2, stateless)
        │
        ▼
    MongoDB 7.0  (shared persistent volume)
        │
        └── NotificationService Adapter
              ├── Mock Provider (default local mode)
              └── WhatsApp Cloud API (server-side credentials only)
```

## Key Architecture Decisions

1. **Modular MVC with Service Layer (`server/src/`)**
   - `routes/` wires middleware and Zod validation.
   - `controllers/` handles HTTP status codes, cookies, and response envelopes.
   - `services/` owns business logic (pricing, atomic inventory, token rotation, notifications).
   - `models/` defines Mongoose schemas, indexes, and safe DTO serializers.
   - `app.js` exports a `createApp(env)` factory decoupled from `server.js` so Supertest suites run cleanly against in-memory MongoDB without binding network ports.

2. **Stateless JWT + Rotating HttpOnly Refresh Tokens**
   - Short-lived HS256 access tokens (`15m`) are kept strictly in React memory (never `localStorage`).
   - Refresh tokens (`7d`) are issued via `HttpOnly`, `SameSite=Lax`, `Secure` (prod) cookies scoped to `/api/auth`.
   - Only SHA-256 hashes are stored in `RefreshToken` with a MongoDB TTL index.
   - Replaying a revoked refresh token triggers **reuse detection** and revokes all active sessions for that user.
   - Because token state lives in MongoDB, any request can land on `api-1` or `api-2` behind Nginx seamlessly.

3. **Monetary Precision & Server-Side Pricing**
   - Prices, taxes (18% GST), shipping (₹99 flat, free at ₹1,999+), and totals are stored as **integer paise** (`pricePaise`, `totalPaise`).
   - Clients submit only `{ productId, qty }`. Strict Zod schemas reject any client-supplied price or total fields (`422`).

4. **Atomic Inventory Decrements (No Overselling on Standalone MongoDB)**
   - Order creation runs `Product.findOneAndUpdate({ _id, isActive: true, stock: { $gte: qty } }, { $inc: { stock: -qty } })` for each merged line item.
   - If a later item fails stock check or persistence fails, compensating `$inc` rollbacks restore earlier items.
   - Cancellation guards on `{ _id, status: existingStatus }` so concurrent cancel requests cannot double-restock.
   - *Trade-off:* A production deployment using MongoDB Atlas or a replica set can wrap multi-item orders in a multi-document transaction for stronger atomicity across crashes.

5. **Notification Service Abstraction**
   - `NotificationService` selects `mock` or `whatsapp_cloud` via `NOTIFICATION_PROVIDER`.
   - Every attempt is recorded in `NotificationLog`. Notification failures are logged and never roll back a committed order.
   - Meta webhook endpoints verify `GET` challenge token and `POST` `X-Hub-Signature-256` HMAC over the raw body using `crypto.timingSafeEqual`.

6. **Local Demo Scope vs. Production HA**
   - Running two Express containers behind Nginx in Docker Compose demonstrates reverse-proxy load distribution and health-checked restarts, **not** multi-node production high availability (single MongoDB, single host, in-memory per-instance rate limiting).
   - *Production next steps:* External managed MongoDB replica set, Redis-backed `express-rate-limit` store, TLS termination via Let's Encrypt/ALB, centralized log aggregation, and CI/CD pipelines.
