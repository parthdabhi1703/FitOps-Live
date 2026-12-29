# FitOps Live — Production Product API 404 Verification Report

> **Verified at:** 2026-12-29 23:55 IST  
> **Live Frontend:** `https://fitops-live.vercel.app/`  
> **Live Backend:** `https://fitops-backend.onrender.com/`  
> **GitHub Repo:** `https://github.com/parthdabhi1703/FitOps-Live.git` (`main`)  
> **Overall Live Status:** **BLOCKED BY 3 EXTERNAL DASHBOARD/DB ACTIONS** (no code route mismatch exists; all 4 exact root causes are proven below).

---

## 1. Exact Failing Endpoint & Live Probe Matrix

| Request Tested | HTTP Status | Observed Response / Root Cause |
| --- | --- | --- |
| `GET https://fitops-live.vercel.app/api/products?limit=24&sort=newest` *(exact request made by live frontend)* | **`404 Not Found`** | Vercel returns plain-text `NOT_FOUND` (`X-Vercel-Error: NOT_FOUND`). **Root cause:** `VITE_API_URL` was not set when Vercel built the bundle. |
| `GET https://fitops-backend.onrender.com/api/health` | **`200 OK`** | `{"success":true,"data":{"status":"ok","ready":true,"environment":"production","instanceId":"api-local","database":"connected","uptimeSec":181,"timestamp":"2026-12-29T18:23:28.507Z"}}` |
| `GET https://fitops-backend.onrender.com/api/products` *(no Origin header)* | **`200 OK`** | `{"success":true,"data":[],"meta":{"page":1,"limit":20,"total":0,"totalPages":1,"categories":[]}}` — route works; **collection is empty (`0` products)**. |
| `GET https://fitops-backend.onrender.com/api/products?limit=24&sort=newest` *(with `Origin: https://fitops-live.vercel.app`)* | **`403 Forbidden`** | `{"success":false,"error":{"code":"CORS_FORBIDDEN","message":"Origin not allowed by CORS policy"}}` — **Render `CLIENT_ORIGIN` does not allow `https://fitops-live.vercel.app`.** |
| `GET https://fitops-backend.onrender.com/products` | **`404 Not Found`** | Expected — canonical prefix is `/api/products`. |
| `GET https://fitops-backend.onrender.com/api/api/products` | **`404 Not Found`** | Expected — no duplicate `/api/api` route exists. |

---

## 2. Proven Root Causes

### Root Cause 1 — `VITE_API_URL` Missing in Vercel Build (Causes the `404`)
Inspected the live compiled Vercel bundle (`https://fitops-live.vercel.app/assets/index-ccHa65dp.js`):
- Found `Pf="/api".replace(/\/$/,"")`
- Found **zero** occurrences of `onrender.com` anywhere in the bundle.
- Because `VITE_API_URL` was unset during Vercel's build, every `apiRequest('/products...')` hit `https://fitops-live.vercel.app/api/products` instead of `https://fitops-backend.onrender.com/api/products`.

### Root Cause 2 — Render `CLIENT_ORIGIN` Missing Vercel Origin (Will Cause `403` Right After #1)
Probing `https://fitops-backend.onrender.com/api/products` with header `Origin: https://fitops-live.vercel.app` returned `403 CORS_FORBIDDEN`.
- Render must set `CLIENT_ORIGIN=https://fitops-live.vercel.app` (exact origin, no wildcard `*`).

### Root Cause 3 — MongoDB Atlas Has `0` Products (Causes `"No active products found yet."`)
Read-only Atlas verification confirmed:
- Current database name: **`test`** (should be dedicated production DB, e.g., **`fitops_prod`**)
- `productsTotal`: **`0`**
- `productsActive`: **`0`**
- Unrelated databases exist on the same cluster (`aiquatic`, `aiquaticlabs`, `aiquaticlabs-db`) — **do not touch them**.
- No products were seeded or mutated yet because **explicit confirmation is required before mutating production data**.

### Root Cause 4 — `instanceId` Still Reports `"api-local"` on Render
Live `/api/health` returned:
- `environment: "production"` ✅
- `instanceId: "api-local"` ⚠️ (`X-FitOps-Instance: api-local`)
- This means either `INSTANCE_ID=api-local` is hardcoded in Render's **Environment** tab, or Render has not yet redeployed commit `13fd4ce` (which removed the `'api-local'` fallback).

---

## 3. Code Audit & Fix Applied

### Frontend ↔ Backend Route Alignment (Verified)
Both sides already use the same canonical API contract:
- `GET /api/products` (`q`, `category`, `inStock`, `sort`, `minPricePaise`, `maxPricePaise`, `page`, `limit`, `includeInactive` for admin)
- `GET /api/products/:id`
- `POST /api/products` (admin only)
- `PATCH /api/products/:id` (admin only)
- `DELETE /api/products/:id` (admin soft-delete)

No hardcoded product arrays were added. Empty collections return `200 OK` with `data: []` and `meta.total: 0`.

### Fix Applied in `client/src/api/client.js`
- Added `normalizeApiBase(raw)` so production `VITE_API_URL` always normalizes cleanly:
  - Strips trailing slashes (`https://fitops-backend.onrender.com/api/` → `.../api`)
  - Collapses duplicate trailing `/api/api`
  - Appends `/api` if only the bare backend origin is set (`https://fitops-backend.onrender.com` → `.../api`)
- Added `normalizeRequestPath(path)` so accidental `/api/products` callers never produce `/api/api/products`.
- Exported `API_BASE` for clean inspection/testing.

---

## 4. Safe Production Seeding Verification (`server/src/seed/seed.js`)
- Uses `findOneAndUpdate({ sku: product.sku }, { $setOnInsert: product }, { upsert: true })` — **strictly idempotent** (never duplicates SKUs, never deletes or overwrites existing products).
- Protected by `ALLOW_PRODUCTION_SEED=true` guard when `NODE_ENV=production`.
- **No production data mutation was executed.** Ready to run once you confirm.

---

## 5. Automated Verification Results

| Check | Result |
| --- | --- |
| `normalizeApiBase` unit check | **Passed** (trailing slashes, missing `/api`, duplicate `/api/api`, empty fallback) |
| Frontend production build (`cd client && npm run build`) | **Passed** (`1652` modules, 0 warnings, `index-DWkNH8o5.js` `362.72 kB` / gzip `110.29 kB`, `7.65s`) |
| Backend test suite (`cd server && npm test`, run on commit `13fd4ce`) | **Passed — `43/43` (`11/11` suites)** |
| Live backend `GET /api/health` | **200 OK** (`production`, `database: connected`, `ready: true`, `instanceId: api-local`) |
| Live backend `GET /api/products` (no Origin) | **200 OK** (`data: []`, `total: 0`) |
| Live backend `GET /api/products` (Vercel Origin) | **403 `CORS_FORBIDDEN`** (needs Render `CLIENT_ORIGIN`) |
| Live frontend `GET /api/products` | **404 `NOT_FOUND`** (needs Vercel `VITE_API_URL` + redeploy) |

---

## 6. Exact Actions Needed to Make Storefront Live

1. **Vercel (`fitops-live`) → Settings → Environment Variables:**
   - Add `VITE_API_URL` = `https://fitops-backend.onrender.com/api` (for **Production**)
   - **Redeploy** the Production deployment so Vite embeds the URL into the JS bundle.
2. **Render (`fitops-backend`) → Environment:**
   - Set `CLIENT_ORIGIN` = `https://fitops-live.vercel.app`
   - Set `NODE_ENV` = `production`
   - Change `INSTANCE_ID` from `api-local` to `fitops-render-prod` (or delete it so Render auto-populates `RENDER_INSTANCE_ID` / `RENDER_SERVICE_NAME`)
   - Confirm `TRUST_PROXY=1`, `COOKIE_SECURE=true`, `COOKIE_SAME_SITE=none`
   - *(Recommended)* Change `MONGO_URI` DB name from default `test` to `fitops_prod` before seeding real products.
   - Wait for Render redeploy.
3. **Seed Products (Requires Your Explicit Confirmation):**
   - Confirm which database to seed (`fitops_prod` recommended, or current `test`), then run the idempotent seed script once (`ALLOW_PRODUCTION_SEED=true`).
   - Or log into `/admin/products` and create products directly.
4. **Re-run Live Verification:**
   - Confirm `GET https://fitops-backend.onrender.com/api/products` with `Origin: https://fitops-live.vercel.app` returns `200 OK` with product items.
   - Confirm `https://fitops-live.vercel.app/` displays real MongoDB products with zero console/network errors.
