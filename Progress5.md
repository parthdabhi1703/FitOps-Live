# FitOps Lite 3.2 — Progress Report (UX Refinement, Separate FitTrack PWA & B1G1 Offers)

> **Last updated:** 2026-12-29 00:56 IST  
> **Workspace:** `c:\Users\Dabhi Parth\OneDrive\Desktop\FitOps`  
> **Prior logs:** [Progress.md](Progress.md) (`01`–`109`), [Progress2.md](Progress2.md) (`110`–`150`), [Progress3.md](Progress3.md) (`151`–`200`), [Progress4.md](Progress4.md) (`201`–`218`)  
> **Status:** All FitOps Lite 3.2 refinements implemented. **`35/35` backend tests pass**, **`vite build` passes (`1651` modules)**, **dual PWA manifests validated (`distinctIdentity: true`)**, and **`docker-compose.yml` valid**.

---

## 1. Corrections & New Capabilities

| Area | Fix / Addition | Verified By |
| --- | --- | --- |
| **Cart Drawer Footer Fix** | Full `h-[100dvh] max-h-[100dvh] flex flex-col`, `shrink-0` header & footer, `flex-1 min-h-0 overflow-y-auto` scrollable product list, `z-[60]`, `pb-safe`, live backend offer evaluation | Code & `vite build` (real-browser 100%/125% zoom & 360px QA still recommended) |
| **FitTrack Navbar Link** | Neutral grey (`text-slate-700`, same weight/size as siblings) normally; orange (`#F97316`) + subtle underline on hover & active (`/fitness-tracker`) | Code & `vite build` |
| **FitTrack Light Redesign** | Warm, friendly light theme (`#F8FAFC` bg, `#FFFFFF` cards, `#FFF7ED` accents, `#F97316` orange, `#1E293B` / `#64748B` text, `#16A34A` success); welcome greeting, quick actions, 4 summary cards, calendar heatmap, SVG trend charts, consistency milestones, editable/deletable logs, plans | `vite build` + existing `module7` API tests |
| **PWA Cancellation Bug** | Removed persistent `"Installation cancelled..."` text — cancellation silently resets UI to neutral state | Code review |
| **Separate FitTrack Pro PWA** | Added 4 orange FitTrack PNG icons, `/fittrack.webmanifest` (`id: "/fitness-tracker"`, `start_url: "/fitness-tracker"`), and dedicated `/fittrack-app.html` landing document while keeping `/manifest.webmanifest` intact | Dual-manifest validation (`distinctIdentity: true`, `iconsOk: true`, `landingHtml: true`) |
| **2-Decimal Pricing & Savings** | `formatInrExact` (`₹1,999.00` / `₹2,999.00`), `You saved ₹1,000/- 🥳 · 33% OFF` strictly from backend `pricePaise`/`mrpPaise`/`savingsPaise`/`discountPercent` across cards, PDP, drawer, cart, checkout & orders | Code & `vite build` |
| **Promotional Offers Engine** | New `Offer` model, `offer.service.js`, B1G1/BXGY/percent/fixed/bundle/bonus_trial rules, priority & non-stackable protection, global & per-customer limits, atomic `usedCount`, full physical inventory deduction, checkout revalidation, Admin Offers page, and 3 seeded templates | `module8-offers.test.js` (`3/3` passing, total `35/35`) |

---

## 2. Numbered Edit Log (Continuing from `Progress4.md` Edit 218)

- **Edit 219** `[Update]` `client/src/components/CartDrawer.jsx` — Rebuilt as `h-[100dvh] flex-col` drawer with `shrink-0` header/footer, `min-h-0 flex-1 overflow-y-auto` list, `z-[60]`, `pb-safe`, live `POST /api/offers/evaluate` preview, `FREE` unit badges, promo discount row, and exact 2-decimal totals.
- **Edit 220** `[Update]` `client/src/components/StorefrontLayout.jsx` — Updated FitTrack Pro navbar link to neutral grey normally, `#F97316` orange on hover and active, with keyboard focus ring.
- **Edit 221** `[Update]` `client/src/components/PriceDisplay.jsx` — Exported `formatInrExact` (2 decimals) and `formatSavedShort` (`₹1,000/-`), updated display to `You saved ₹1,000/- 🥳 · 33% OFF`.
- **Edit 222** `[Update]` `client/src/components/PWAInstallPrompt.jsx` — Removed persistent cancellation message; routed orange `variant="fittrack"` button to `/fittrack-app.html`.
- **Edit 223** `[Create]` `client/public/icons/fittrack-{180,192,512}.png` & `fittrack-maskable-512.png` — Generated 4 distinct orange FitTrack Pro PNG icons.
- **Edit 224** `[Create]` `client/public/fittrack.webmanifest` — Separate manifest (`id: "/fitness-tracker"`, `start_url: "/fitness-tracker"`, `theme_color: "#F97316"`, `background_color: "#F8FAFC"`).
- **Edit 225** `[Create]` `client/public/fittrack-app.html` — Dedicated FitTrack Pro installation landing page with honest multi-app origin compatibility note.
- **Edit 226** `[Create]` `server/src/models/Offer.js` — Configurable offer schema (`bogo`, `bxgy`, `percent`, `fixed`, `bundle`, `bonus_trial`, limits, priority, stackable, dates).
- **Edit 227** `[Create]` `server/src/schemas/offer.schemas.js` — Strict Zod schemas for offer evaluation & admin CRUD.
- **Edit 228** `[Create]` `server/src/services/offer.service.js` — Authoritative backend evaluation engine with documented B1G1/BXGY formula (`freeUnits = Math.floor(qty / (buyQty + freeQty)) * freeQty`), date checks, global/per-customer limits, priority & non-stackable rules.
- **Edit 229** `[Create]` `server/src/routes/offer.routes.js` — Public `/api/offers/active`, hybrid `/api/offers/evaluate`, and admin `/api/admin/offers` CRUD.
- **Edit 230** `[Update]` `server/src/models/Order.js` — Added `mrpSubtotalPaise`, `productDiscountPaise`, `promoDiscountPaise`, and `appliedOffers[]`.
- **Edit 231** `[Update]` `server/src/services/order.service.js` — Integrated `offerService` server-side during order creation; computes GST on post-promo taxable subtotal, decrements full physical stock (incl. free units), increments `Offer.usedCount`.
- **Edit 232** `[Update]` `server/src/app.js` — Mounted `/api/offers` and `/api/admin/offers` and injected `offerService` into `orderService`.
- **Edit 233** `[Update]` `server/src/seed/seed.js` — Seeded 3 configurable offer templates (`BOGO-WHEY` active demo, `B2G1-CREAT` inactive, `EQUIP10` inactive).
- **Edit 234** `[Create]` `server/tests/module8-offers.test.js` — `3` tests verifying B1G1 eligibility, multi-quantity `4 -> 2 free`, ineligible items, full stock deduction, per-customer limit, expired offers, duplicate codes, B2G1, and non-stackable priority.
- **Edit 235** `[Update]` `client/src/pages/store/FitnessTrackerPage.jsx` — Complete light-theme redesign (`#F8FAFC` / `#FFFFFF` / `#FFF7ED` / `#F97316`), friendly greeting, quick actions, 4 summary cards, balanced 2-column calendar + charts, milestones, edit/delete logs, and FitTrack Pro install CTA.
- **Edit 236** `[Create]` `client/src/pages/admin/AdminOffersPage.jsx` — Admin panel CRUD & active toggle for B1G1 / B2G1 / % / fixed / bundle / bonus_trial offers.
- **Edit 237** `[Update]` `client/src/components/AppLayout.jsx` & `client/src/App.jsx` — Wired `/admin/offers` in sidebar and router.
- **Edit 238** `[Update]` `client/src/pages/store/CartPage.jsx`, `client/src/pages/store/MyOrdersPage.jsx`, `client/src/pages/admin/AdminOrdersPage.jsx` — Consistent `MRP`, `Product Discounts`, `Promo Discounts`, `FREE` unit indicator, `GST`, `Shipping`, and 2-decimal totals.
- **Edit 239** `[Create]` `Progress5.md` — This tracking log.

---

## 3. Promotional Offer Rules (Documented)

- **B1G1 (`bogo`) / BXGY (`bxgy`):**
  - `groupSize = buyQty + freeQty`
  - `freeUnits = Math.floor(qty / groupSize) * freeQty`
  - `discountPaise = freeUnits * unitPricePaise`
  - *Example (B1G1, `buyQty=1, freeQty=1`):* `qty 1 → 0 free`, `qty 2 → 1 free`, `qty 3 → 1 free`, `qty 4 → 2 free`.
- **Inventory & Security:** Physical stock is decremented for **all** `qty` units (including free units). Offers are always re-evaluated on the server during `POST /api/orders`; client-submitted discounts are rejected by `.strict()` Zod schemas.
- **Seeded templates:** `BOGO-WHEY` (active demo), `B2G1-CREAT` (inactive), `EQUIP10` (inactive).

---

## 4. Verification & Test Evidence

| Check | Result | Details |
| --- | --- | --- |
| Backend regression suite (`cd server; npm test`) | **Passed (`35/35`)** | All `9` suites passed in `61.30s` |
| Frontend production build (`cd client; npm run build`) | **Passed** | `1651` modules, `index-CUt7ajnS.js` `493.42 kB` (gzip `135.86 kB`), CSS `48.49 kB` (gzip `8.39 kB`) |
| Dual PWA manifest validation | **Passed** | `fitops` (`start_url: "/"`) and `fittrack` (`start_url: "/fitness-tracker"`, `id: "/fitness-tracker"`) have distinct identities, all icons present, `/fittrack-app.html` exists |
| Docker Compose validation | **Passed** | `docker-compose.yml VALID` |

---

## 5. Browser Compatibility & Remaining Manual QA

- **Separate same-origin PWAs:** Chromium (Android Chrome, Windows Chrome/Edge) supports distinct manifest `id` values across different documents (`/index.html` vs `/fittrack-app.html`). Some browsers (notably iOS Safari / Firefox) may treat same-origin apps under one site entry — `/fittrack-app.html` states this honestly when a native prompt is unavailable.
- **Still pending manual / live QA:**
  - Confirm cart drawer footer visibility at `100%` and `125%` desktop zoom and `360px` mobile width in a live browser.
  - Test actual Android/iOS installation of both **FitOps Lite** and **FitTrack Pro**.
  - Start full Docker Compose stack (`root .env` + `docker compose up -d --build`) and run `k6` + live Gemini/WhatsApp verification if credentials are configured.
  - Features still using mock/demo data: FitTrack Pro simulated checkout (`simulated_test`), WhatsApp `mock` mode, Gemini fallback mode without key, seeded demo MRP & `BOGO-WHEY` offer.

---

## 6. Mobile Responsiveness Audit & Fixes (Edits 240–259)

- **Edit 240** `[Update]` `client/src/components/LanguageSelector.jsx` — Tightened compact pill padding (`px-1.5 py-1`, `text-[10px]`), `min-h-[26px]`, `leading-none`, and `whitespace-nowrap` so `EN | हि | ગુ` aligns cleanly at `360px` without wrapping.
- **Edit 241** `[Update]` `client/src/components/StorefrontLayout.jsx` — Tightened mobile header spacing and hid `"Lite"` below `390px` so `[Logo] + [EN|हि|ગુ] + [Cart]` fits cleanly at `360px`; added `min-w-0 truncate` on bottom-nav labels and orange active state for `Tracker`; added `max-h-[85dvh] overflow-y-auto overscroll-contain` on mobile Categories and Account bottom sheets.
- **Edit 242** `[Update]` `client/src/components/PriceDisplay.jsx` — Scaled mobile font/spacing (`text-sm` price, `text-[10px] leading-tight break-words` savings line) for 2-column narrow cards.
- **Edit 243** `[Update]` `client/src/components/ProductCard.jsx` — Added `min-w-0`, tightened mobile padding (`p-2.5`) and overlay badges, and added `truncate` inside the `min-h-[38px]` Add to Cart button so translated HI/GU labels never overflow 2-column cards.
- **Edit 244** `[Update]` `client/src/components/CartDrawer.jsx` — Expanded mobile drawer width to `w-full max-w-[100vw]` (`sm:w-[440px] sm:max-w-[480px]`), tightened item thumbs/padding (`h-16 w-16`, `py-3`), and kept the `h-[100dvh] flex-col` layout with fixed `shrink-0` footer intact.
- **Edit 245** `[Update]` `client/src/components/FitBuddyChat.jsx` — Used `safe-area-inset-bottom` offset above the bottom nav, `max-h-[calc(100dvh-7.5rem)]` for short mobile viewports/soft keyboards, and `max-h-24 overflow-y-auto` on suggested question chips.
- **Edit 246** `[Update]` `client/src/components/Modal.jsx` — Adjusted mobile margins (`p-2.5`), `max-h-[92dvh]`, `shrink-0` header, and `min-h-0 flex-1 overflow-y-auto overscroll-contain` body.
- **Edit 247** `[Update]` `client/src/components/HealthCheckupModal.jsx` — Changed Age/Height/Weight and Sex/Goal grids to stack cleanly on mobile (`grid-cols-1 sm:grid-cols-3`, `grid-cols-1 sm:grid-cols-2`) and made modal action buttons full-width stacked on mobile.
- **Edit 248** `[Update]` `client/src/components/AppLayout.jsx` — Enabled `overflow-y-auto` on the admin sidebar nav and tightened/truncated the mobile admin header so `"Storefront"` and the role badge never crowd at `360px`.
- **Edit 249** `[Update]` `client/src/pages/store/HomePage.jsx` — Tightened mobile hero padding/typography, switched CTAs to full-width stacked on mobile, converted hero stats to `grid-cols-3`, removed negative horizontal bleed margins on the category strip, matched featured skeleton to `grid-cols-2`, and tightened promo banner padding.
- **Edit 250** `[Update]` `client/src/pages/store/StorePage.jsx` — Replaced the permanently expanded mobile filter stack with a compact `"Filters"` toggle button (showing active filter count) opening a scrollable mobile bottom sheet; kept inline toolbar for `lg+` and matched loading skeleton to `grid-cols-2`.
- **Edit 251** `[Update]` `client/src/pages/store/CartPage.jsx` — Restructured cart item rows for mobile (name + remove on top, `h-9 w-9` qty controls + price below) and changed City/State grid to `grid-cols-1 sm:grid-cols-2`.
- **Edit 252** `[Update]` `client/src/pages/store/ProductDetailPage.jsx` — Tightened mobile spacing/heading scale, stacked full-width Add to Cart / Buy Now buttons on mobile, and changed related products to `grid-cols-2` on mobile.
- **Edit 253** `[Update]` `client/src/pages/store/BMICalculatorPage.jsx` — Converted Age/Height/Weight and Sex/Goal grids to single-column on mobile (`sm:grid-cols-3`, `sm:grid-cols-2`) and tightened mobile padding.
- **Edit 254** `[Update]` `client/src/pages/store/MyOrdersPage.jsx` — Compacted the 5-step order progress tracker (`h-6 w-6`, `gap-1`, `min-w-0 truncate text-[9.5px]`) so step labels no longer collide at `360px`, and tightened mobile card/item layout.
- **Edit 255** `[Update]` `client/src/pages/store/MyTicketsPage.jsx` — Made status filter + New Ticket bar full-width aligned on mobile, stacked Category/Priority in the modal, tightened ticket card padding, and kept the reply input/send bar responsive (`min-w-0 flex-1` + icon-only send on `<sm`).
- **Edit 256** `[Update]` `client/src/pages/store/FitnessTrackerPage.jsx` — Tightened mobile header, 2-column summary cards (`p-3.5`, `text-2xl`), 7-column calendar cells (`gap-1`, `text-[11px]`), Sets/Reps/Mins inputs (`min-w-0 px-2`), and edit modal grids (`grid-cols-1 sm:grid-cols-2`).
- **Edit 257** `[Update]` `client/src/pages/admin/AdminOffersPage.jsx` — Stacked offer form modal grids to 1-column on mobile (`sm:grid-cols-3`, `sm:grid-cols-2`).
- **Edit 258** `[Update]` `client/src/pages/auth/LoginPage.jsx` — Tightened mobile card padding (`p-5 sm:p-8`) and vertical padding (`py-8 sm:py-12`).
- **Edit 259** `[Update]` `client/src/pages/auth/RegisterPage.jsx` — Tightened mobile card padding (`p-5 sm:p-8`) and vertical padding (`py-8 sm:py-12`).

- **Verification after Edits 240–259:**
  - `cd client; npm run build`: **Passed** (`1651` modules, `dist/index.html` `0.96 kB`, CSS `51.19 kB` / gzip `8.84 kB`, JS `500.24 kB` / gzip `137.05 kB`, `35.89s`).
  - Static JSX scan for un-prefixed rigid widths / multi-column grids: **Clean** (all remaining hits are intentional compact stats, `w-full sm:w-[440px]`, `max-w-[380px]`, or desktop-only mega menu).
  - *Note:* Backend files were untouched (previous `35/35` test run remains current). Live real-device / browser viewport screenshot checks (`360px`–`1440px`) were **not** executed in this turn and are recommended as final visual QA.
