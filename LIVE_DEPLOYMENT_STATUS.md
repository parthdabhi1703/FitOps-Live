# FitOps Lite — Live Deployment Status Report

> **Last updated:** 2026-12-29 IST  
> **Exact launch status:** **READY FOR CLOUD DEPLOYMENT (NOT YET PUBLICLY LIVE)**  
> Per deployment verification policy, this project is **not** marked LIVE until the Render backend, Vercel frontend, and MongoDB Atlas production database are deployed, publicly reachable over HTTPS, and end-to-end customer/admin workflows pass on the live domains.

---

## 1. Repository & Source Control

| Field | Value |
| --- | --- |
| Source Repository (`origin`) | `https://github.com/parthdabhi1703/fitops-local.git` |
| Live Repository (`live`) | `https://github.com/parthdabhi1703/FitOps-Live.git` |
| Default Branch | `main` |
| Production Migration Commit SHA (local SHA-256 repo) | `add760fe64eee8d303af1122ed4786857c8049e21caa79ea17619653095e8acd` |
| Published Release Commit SHA (`FitOps-Live` SHA-1 repo) | `7a33104682bf776f01fbb686ef4d734b1340c7c5` |
| Hash Format Note | Local workspace `.git` uses `sha256` (rejected by GitHub); exported cleanly via `git archive` to a `sha1` repository and pushed to `FitOps-Live` `main` without force-push |
| Secrets in Git History / Working Tree | **None detected** (verified with `git grep` & working-tree scan; `.env` & `server/.env` excluded by `.gitignore`) |

---

## 2. Deployed URLs

| Component | Production URL | Status |
| --- | --- | --- |
| Frontend (Vercel) | _Not yet deployed_ | Pending Vercel dashboard import |
| Backend API (Render) | _Not yet deployed_ | Pending Render dashboard import (`render.yaml` ready) |
| Database (MongoDB Atlas) | _URI redacted_ | Connectivity verified locally (`ready: true, state: connected`); **currently points to default `test` DB — switch to dedicated `fitops_prod` DB in Render** |

---

## 3. Build & Automated Test Results

| Check | Result | Details |
| --- | --- | --- |
| Backend Tests (`cd server && npm test`) | **PASSED (`39/39`)** | All `10/10` test suites passed (`17.78s`), including new `module9-payments.test.js` |
| Frontend Production Build (`cd client && npm run build`) | **PASSED** | `1652` modules, **zero warnings**; main bundle `362.37 kB` (gzip `110.16 kB`) with route-level `React.lazy` code splitting |
| Docker Compose Validation (`docker compose config --quiet`) | **PASSED** | Exit code `0` |
| MongoDB Atlas Readiness Ping (local `.env`) | **PASSED** | `ATLAS_PING_OK { ready: true, state: 'connected' }` (DB name currently `test` — change to `fitops_prod` for production!) |
| GitHub Actions CI | **CONFIGURED** | `.github/workflows/ci.yml` runs backend tests + frontend production build on `main` push/PR |

---

## 4. Integrations Status Matrix

| Integration | Current Mode / Status | Verification Details |
| --- | --- | --- |
| MongoDB Atlas | **Connected Locally (Needs Dedicated Prod DB)** | Connection pooling (`maxPoolSize: 20`, `minPoolSize: 2`), disconnect/reconnect logging, timeouts, and clean shutdown added |
| Authentication (JWT + HttpOnly Refresh Cookie) | **Tested (`10/10` auth/system tests)** | bcrypt (12 rounds), HS256 JWT, refresh rotation + reuse detection, `SameSite=None` + `Secure` validation guard added. **Cross-domain live cookie test still pending after Vercel/Render deploy** |
| Razorpay Payments (Phase 1) | **Implemented & Unit/Integration Tested (Test Mode Ready)** | Server-side order creation from DB `totalPaise`, constant-time HMAC signature verification, raw-body webhook HMAC verification, event-ID idempotency, safe public config endpoint, admin mode badges. **Live Razorpay API call & Phase 2 KYC activation pending** |
| FitTrack Pro Paid Plans | **Simulated (`simulated_test`)** | `autoRenew: false`; clearly labeled as simulated checkout |
| Google Gemini AI (`@google/genai`) | **Fallback + Mock-SDK Tested** | Local live probe timed out before returning a response; **verify live `GEMINI_API_KEY` + `gemini-3.8-flash` directly on Render after deploy**. Graceful deterministic fallback remains active |
| Meta WhatsApp Cloud API | **Mock Mode + Stubbed Tests** | Live Meta credentials are currently empty in local `.env`. Webhook verification & HMAC signature checks are tested; checkout never fails if notifications fail |
| PWA (FitOps Lite & FitTrack Pro) | **Configured & Built** | Dual manifests, `fittrack-app.html`, `sw.js` (`fitops-static-v2`), `vercel.json` headers/rewrites. **Live HTTPS phone install test pending** |
| Multilingual (EN / HI / GU) | **Built & Preserved** | `i18next` preserved across storefront, FitTrack Pro, FitBuddy AI, and auth preferences |

---

## 5. Pending External Dashboard Actions (Required from Owner)

1. **MongoDB Atlas:**
   - Create/use a dedicated production database name (`fitops_prod`) and a dedicated least-privilege production user credential (do not share dev credentials or default `test` DB).
   - Ensure Atlas Network Access permits Render outbound connections.
2. **Render (Backend):**
   - Create a Web Service from `parthdabhi1703/FitOps-Live` (`main`) using `render.yaml` (or manually: Root Dir `server`, Build `npm ci --omit=dev`, Start `npm start`, Health Check `/api/health`).
   - Set `MONGO_URI`, `CLIENT_ORIGIN`, `COOKIE_SECURE=true`, `COOKIE_SAME_SITE=none`, `GEMINI_API_KEY`, and optionally `RAZORPAY_*` / `WHATSAPP_*` secrets.
   - Generate unique random `JWT_ACCESS_SECRET` and `JWT_REFRESH_SECRET` values (or let `render.yaml` auto-generate them).
3. **Vercel (Frontend):**
   - Import `parthdabhi1703/FitOps-Live` (`main`), set **Root Directory** to `client`, Framework `Vite`.
   - Set `VITE_API_URL=https://YOUR-RENDER-BACKEND.onrender.com/api`.
   - Deploy, then copy the exact Vercel origin back into Render's `CLIENT_ORIGIN`.
4. **Initial Seed (Optional, Empty DB Only):**
   - Run the guarded one-time seed command documented in [DEPLOYMENT.md](DEPLOYMENT.md) Section L with `ALLOW_PRODUCTION_SEED=true`.
5. **Post-Deploy Verification:**
   - Run the smoke test checklist in [DEPLOYMENT.md](DEPLOYMENT.md) Section M across `/api/health`, `/fitness-tracker`, `/bmi-calculator`, `/store/orders`, `/store/tickets`, `/admin/*`, cross-origin cookies, PWA install, Gemini, WhatsApp (if enabled), and Razorpay test mode.

---

## 6. Security Checklist

- [x] Password hashing (`bcryptjs`, 12 salt rounds)
- [x] JWT validation (`HS256`, separate access/refresh secrets enforced in production)
- [x] Refresh token rotation with reuse detection & session revocation
- [x] HttpOnly cookie configuration + `SameSite=None` requires `Secure=true` startup guard
- [x] Wildcard (`*`) `CLIENT_ORIGIN` blocked with credentialed CORS
- [x] Explicit CORS allowlist, methods, and headers
- [x] `trust proxy` configured (`TRUST_PROXY=1` in Render blueprint)
- [x] Helmet security headers (backend) + `vercel.json` security headers (frontend)
- [x] Global, Auth, and FitBuddy AI rate limiters
- [x] Strict Zod validation (`.strict()`) rejecting unexpected/injection fields
- [x] Regex escaping (`escapeRegex`) on search queries
- [x] Stack traces redacted in production (`errorHandler.js`)
- [x] WhatsApp `X-Hub-Signature-256` & Razorpay `X-Razorpay-Signature` constant-time HMAC verification on raw body
- [x] Razorpay webhook & payment verification idempotency
- [x] No secrets exposed in `VITE_*` variables or client JS bundle
- [x] Admin RBAC & customer data isolation on orders, tickets, profiles, and fitness activities
- [x] Health profile explicit consent, minor BMI guard, deletion, and anonymized admin audit
- [x] Server-side B1G1 / BXGY / promotional offer calculation, inventory rollback, & concurrent oversell protection
- [x] Production seed guard (`ALLOW_PRODUCTION_SEED=true` required when `NODE_ENV=production`)
- [x] Git working tree and history scanned — zero leaked secrets

---

## 7. Remaining Limitations

- **Render Free Tier cold starts:** ~30–60s wakeup after 15 minutes idle; 512 MB RAM; dynamic egress IPs.
- **Atlas M0 Free Tier:** 512 MB storage, shared CPU/RAM, no point-in-time recovery.
- **Cross-site cookies (`*.vercel.app` ↔ `*.onrender.com`):** Some strict browsers (Safari ITP / Brave / incognito) may restrict third-party cookies unless placed behind custom subdomains on the same registrable domain (e.g., `app.yourdomain.com` and `api.yourdomain.com`).
- **Same-origin dual PWAs:** Supported best on Chromium browsers; iOS Safari/Firefox may treat same-origin apps as one installed site entry (documented honestly on `/fittrack-app.html`).
- **External live verifications pending:** Live Vercel/Render smoke tests, live Gemini API call, live WhatsApp Cloud API delivery, and live Razorpay merchant activation (Phase 2).
