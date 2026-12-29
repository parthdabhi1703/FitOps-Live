# FitOps Lite 3.0 — Progress Report (Mobile, PWA, Multilingual & FitTrack Pro)

> **Last updated:** 2026-12-29 00:13 IST  
> **Workspace:** `c:\Users\Dabhi Parth\OneDrive\Desktop\FitOps`  
> **Prior logs:** [Progress.md](Progress.md) (Edits `01`–`109`), [Progress2.md](Progress2.md) (Edits `110`–`150`)  
> **Reference spec:** `Documentation3.md`  
> **Status:** All FitOps Lite 3.0 phases implemented. **`31/31` backend tests pass**, **`vite build` passes**, **PWA manifest & assets validated**, and **`docker-compose.yml` syntax valid**.

---

## 1. Phase Status Summary

| Phase | Scope | Status | Verification |
| - | --- | --- | --- |
| 1 | Responsive mobile-first design (Blinkit-style mobile + desktop) | Done | `vite build` passed; responsive viewport QA in real browser pending (`360/375/390/430/768/1024/1440px`) |
| 2 | PWA (manifest, PNG icons, safe SW, offline fallback, install & update UI) | Done | Manifest JSON valid (`3` icons, `3` shortcuts), `sw.js` & `offline.html` verified in `dist/`; live HTTPS install test pending |
| 3 | Multilingual support (`i18next` EN / HI / GU + FitBuddy language) | Done | `i18next` installed & wired, `PATCH /api/auth/preferences` & `/api/chat` `language` tested; some secondary labels remain English |
| 4 | Shop All Mega Menu (`HOME \| SHOP ALL ▼ \| FITNESS TRACKER \| ABOUT \| CONTACT`) | Done | Desktop hover/click/Esc/outside-click + mobile bottom sheet implemented |
| 5 | Product discount pricing (`mrpPaise`, selling `pricePaise`, savings, `% off`) | Done | Backend & UI implemented; automated test passed (`MRP >= pricePaise`, checkout uses `pricePaise`) |
| 6 | BMI Calculator & Health Checkup modal + PDF download | Done | Adult-only cutoffs, minor protection, explicit consent, privacy-safe admin audit & delete tested; pure-JS PDF generator ready |
| 7 | FitTrack Pro membership (`/fitness-tracker`) & activity tracking | Done | Dynamic savings (`32.8%`, `24.3%`), one-time 7-day trial, one-time 30-day supplement bonus, simulated checkout & activity gating tested |
| 8 | Promotional top banner (marquee, pause-on-hover, reduced-motion, dismiss) | Done | Public GET & admin PATCH tested |
| 9 | Admin Panel 3.0 (Memberships, Consent Audit, Promo Banner, Product MRP) | Done | Pages wired under `/admin/fitness`, `/admin/promotions`, and upgraded `/admin/products` |
| 10 | Regression tests, build, PWA & Compose validation | Done | `31/31` backend tests, `vite build`, manifest check, `docker compose config --quiet` passed |

---

## 2. Numbered Edit Log (Continuing from `Progress2.md` Edit 150)

### Backend — Discounts, User Preferences, Health, Fitness & Promotions
- **Edit 151** `[Update]` `server/src/constants/index.js` — Added `LANGUAGES`, `HEALTH_CHECKUP_STATUSES`, and `FITNESS_GOALS`.
- **Edit 152** `[Update]` `server/src/models/Product.js` — Added `mrpPaise` integer field and computed `mrpInr`, `savingsPaise`, `savingsInr`, `discountPercent` in `toDTO()`.
- **Edit 153** `[Update]` `server/src/schemas/product.schemas.js` — Added `mrpPaise` validation (`mrpPaise >= pricePaise`).
- **Edit 154** `[Update]` `server/src/services/product.service.js` — Enforced `mrpPaise >= pricePaise` on create/update and mapped `category=health-fitness` across wellness/protein/supplements/equipment.
- **Edit 155** `[Update]` `server/src/models/User.js` — Added `preferredLanguage`, `healthCheckupStatus`, `freeTrialUsed`, and `bonusSupplementTrialUsed` fields (+ `toSafeJSON()`).
- **Edit 156** `[Update]` `server/src/schemas/auth.schemas.js` — Added `preferencesSchema`.
- **Edit 157** `[Update]` `server/src/routes/auth.routes.js` — Added `PATCH /api/auth/preferences`.
- **Edit 158** `[Create]` `server/src/models/HealthProfile.js` — Consent-gated non-diagnostic health profile schema + privacy-safe `toConsentAuditDTO()` (omits raw age/height/weight/BMI).
- **Edit 159** `[Create]` `server/src/models/Subscription.js` — Server-side FitTrack Pro subscription history (`trial_7d`, `supplement_bonus_30d`, `monthly`, `six_months`, `twelve_months`), `paymentMode`, `paymentStatus`, `autoRenew: false`, expiry check.
- **Edit 160** `[Create]` `server/src/models/FitnessActivity.js` — Logs `weight`, `workout`, `activity`, and `goal` entries per user.
- **Edit 161** `[Create]` `server/src/models/Promotion.js` — Stores top animated promo banner (`enabled`, `messages`, `linkUrl`, `speedSeconds`).
- **Edit 162** `[Create]` `server/src/schemas/wellness.schemas.js` — Zod `.strict()` schemas for health profile (`consentGiven: literal(true)`), subscribe, activity logging, and promo banner updates.
- **Edit 163** `[Create]` `server/src/services/healthProfile.service.js` — Adult-only BMI screening (never applies adult cutoffs to `< 18`), upsert, delete, and privacy-safe admin audit list.
- **Edit 164** `[Create]` `server/src/services/fitness.service.js` — Dynamic plan calculations against ₹99/mo (`6m: 32.8%`, `12m: 24.3%`), atomic one-time 7-day trial, atomic one-time 30-day supplement bonus (verifies non-cancelled `protein`/`supplements` order), simulated checkout (`simulated_test`, `autoRenew: false`), entitlement-gated activity logging, weekly/monthly summaries, and admin overview.
- **Edit 165** `[Create]` `server/src/routes/wellness.routes.js` — Mounted `/api/health-profile`, `/api/fitness`, `/api/promotions`, and `/api/admin/*` wellness/banner/`PATCH /products/:id` alias.
- **Edit 166** `[Update]` `server/src/app.js` — Wired all 3.0 routers.
- **Edit 167** `[Update]` `server/src/seed/seed.js` — Added realistic demo `mrpPaise` discounts across seeded products (clearly labeled `(Demo MRP pricing)`).
- **Edit 168** `[Update]` `server/src/schemas/chatbot.schemas.js` — Added optional `language: 'en' | 'hi' | 'gu'`.
- **Edit 169** `[Update]` `server/src/services/chatbot.service.js` — Added response-language instruction to Gemini system prompt (explicitly forbidding private health profile access) and returned `language` in response payload.
- **Edit 170** `[Create]` `server/tests/module7-v3-features.test.js` — `4` automated tests for MRP/discount math, BMI/minor/consent/privacy/delete, FitTrack Pro trials/bonus/gating/simulated checkout, promo banner, user preferences, and `/api/chat` language param.

### Frontend — PWA, i18n, Mobile UX, Mega Menu, Wellness & Admin 3.0
- **Edit 171** `[Install]` `client/package.json` & `client/package-lock.json` — Installed `i18next` and `react-i18next` (`3` packages).
- **Edit 172** `[Create]` `client/public/icons/icon-{180,192,512}.png` & `icon-maskable-512.png` — Generated 4 PNG PWA icons via pure Node (`zlib`).
- **Edit 173** `[Create]` `client/public/manifest.webmanifest` — Standalone PWA manifest with icons, theme colors, and shortcuts (`Shop`, `Tracker`, `Orders`).
- **Edit 174** `[Create]` `client/public/offline.html` — Offline fallback page.
- **Edit 175** `[Create]` `client/public/sw.js` — Safe static-only service worker (explicitly bypasses `/api/*` and never caches auth/health/customer data).
- **Edit 176** `[Update]` `client/index.html` — Added `viewport-fit=cover`, manifest link, `theme-color`, Apple touch icon & standalone meta tags.
- **Edit 177** `[Create]` `client/src/i18n/index.js` — `i18next` setup with `en`, `hi`, and `gu` resources persisted to `localStorage`.
- **Edit 178** `[Create]` `client/src/utils/pdfReport.js` — Zero-dependency pure-JS `%PDF-1.4` report generator downloading `FitOps-Health-Checkup-Report.pdf`.
- **Edit 179** `[Create]` `client/src/components/LanguageSelector.jsx` — `EN / हि / ગુ` selector syncing `localStorage` + `PATCH /api/auth/preferences`.
- **Edit 180** `[Create]` `client/src/components/PWAInstallPrompt.jsx` — Install CTA (`beforeinstallprompt`, standalone hide, iOS Safari guide modal, unsupported fallback) + `SWUpdateToast`.
- **Edit 181** `[Create]` `client/src/components/PromoBanner.jsx` — Thin animated marquee top banner from `/api/promotions/banner` (pause-on-hover, dismissible, click-through to `/fitness-tracker`).
- **Edit 182** `[Create]` `client/src/components/HealthCheckupModal.jsx` — Non-blocking first-login "Your Free Health Checkup Report" modal with explicit consent, PDF download, skip, and edit controls.
- **Edit 183** `[Update]` `client/src/index.css` — Devanagari/Gujarati font fallbacks, marquee CSS with `prefers-reduced-motion`, `.pb-safe`, `.no-scrollbar`, and overflow-x guard.
- **Edit 184** `[Update]` `client/src/context/AuthContext.jsx` — Added `refreshUser()` and synced user's `preferredLanguage` into `i18next` on login/session restore.
- **Edit 185** `[Update]` `client/src/main.jsx` — Initialized i18n and registered production service worker with update toast event dispatch.
- **Edit 186** `[Update]` `client/src/components/ProductCard.jsx` — Responsive 2-column mobile layout with `% OFF` badge, MRP strikethrough, selling price, savings amount, and translated labels.
- **Edit 187** `[Update]` `client/src/components/StorefrontLayout.jsx` — Added `PromoBanner`, `HOME | SHOP ALL ▼ | FITNESS TRACKER | ABOUT | CONTACT` desktop mega menu (hover/click/Esc/outside-click), sticky mobile search bar, fixed 5-tab Blinkit-style bottom navigation, mobile category & account bottom sheets, `LanguageSelector`, `PWAInstallPrompt`, `HealthCheckupModal`, and `SWUpdateToast`.
- **Edit 188** `[Update]` `client/src/components/FitBuddyChat.jsx` — Translated UI/suggested questions, passes active `language` to `POST /api/chat`, lifted above mobile bottom nav (`bottom-20 lg:bottom-5`).
- **Edit 189** `[Update]` `client/src/pages/store/HomePage.jsx` — Horizontal-scrolling mobile category strip, 2-column mobile product grids, translated hero/CTA linking to `/fitness-tracker`.
- **Edit 190** `[Update]` `client/src/pages/store/StorePage.jsx` — Horizontal category chip strip + 2-column mobile product grid.
- **Edit 191** `[Update]` `client/src/pages/store/ProductDetailPage.jsx` — Added MRP strikethrough, `% OFF`, and savings badge.
- **Edit 192** `[Update]` `client/src/context/CartContext.jsx` & `client/src/pages/store/CartPage.jsx` — Added `totalSavingsPaise` summary & MRP strikethrough line pricing.
- **Edit 193** `[Create]` `client/src/pages/store/BMICalculatorPage.jsx` — Full BMI calculator & saved report page with consent, minor guard, PDF download, and delete control.
- **Edit 194** `[Create]` `client/src/pages/store/FitnessTrackerPage.jsx` — FitTrack Pro landing page + plans + bonus supplement offer + authenticated dashboard (weight, BMI, workout/activity/goal logging, weekly/monthly stats, history, cancel).
- **Edit 195** `[Create]` `client/src/pages/store/AboutPage.jsx` & `client/src/pages/store/ContactPage.jsx` — Dedicated About and Contact pages linked from navbar.
- **Edit 196** `[Create]` `client/src/pages/admin/AdminFitnessPage.jsx` — Admin FitTrack Pro KPIs, subscriptions history table, and privacy-safe health consent audit table with delete button.
- **Edit 197** `[Create]` `client/src/pages/admin/AdminPromotionsPage.jsx` — Admin promo banner editor (`enabled`, messages, URL, speed).
- **Edit 198** `[Update]` `client/src/pages/admin/AdminProductsPage.jsx` — Added `mrpInr` input + live MRP/discount display in admin table.
- **Edit 199** `[Update]` `client/src/components/AppLayout.jsx` & `client/src/App.jsx` — Wired `/fitness-tracker`, `/bmi-calculator`, `/about`, `/contact`, `/admin/fitness`, and `/admin/promotions`.
- **Edit 200** `[Create]` `Progress3.md` — This tracking log.

---

## 3. New Database Fields & Collections

| Collection | Type | New Fields |
| --- | --- | --- |
| `products` | Updated | `mrpPaise` (integer, optional; defaults to `pricePaise`; validated `>= pricePaise`) |
| `users` | Updated | `preferredLanguage` (`en\|hi\|gu`), `healthCheckupStatus` (`pending\|completed\|skipped`), `freeTrialUsed` (bool), `bonusSupplementTrialUsed` (bool) |
| `healthprofiles` | **New** | `userId` (unique), `age`, `heightCm`, `weightKg`, `sex`, `fitnessGoal`, `bmi`, `isAdult`, `bmiCategory`, `consentGiven`, `consentAt` |
| `subscriptions` | **New** | `userId`, `planCode`, `status`, `pricePaise`, `regularPricePaise`, `savingsPaise`, `paymentMode`, `paymentStatus`, `autoRenew`, `qualifyingOrderId`, `startedAt`, `expiresAt`, `cancelledAt` |
| `fitnessactivities` | **New** | `userId`, `type`, `recordedAt`, `weightKg`, `heightCm`, `bmi`, `exercise`, `sets`, `reps`, `durationMinutes`, `targetWeightKg`, `weeklyWorkoutTarget`, `notes` |
| `promotions` | **New** | `key` (`top_banner`), `enabled`, `messages[]`, `linkUrl`, `speedSeconds` |

---

## 4. New API Endpoints

| Method | Endpoint | Auth | Purpose |
| --- | --- | --- | --- |
| `PATCH` | `/api/auth/preferences` | Customer/Admin | Save `preferredLanguage` and `healthCheckupStatus` |
| `GET` | `/api/health-profile` | Authenticated | Fetch own saved health profile |
| `POST` | `/api/health-profile` | Authenticated | Save consented BMI profile (server-computed) |
| `DELETE` | `/api/health-profile` | Authenticated | Permanently delete own health profile |
| `GET` | `/api/fitness/plans` | Public | Dynamic FitTrack Pro plans & savings vs ₹99/mo |
| `GET` | `/api/fitness/subscription` | Authenticated | Entitlement, history, trial/bonus eligibility |
| `POST` | `/api/fitness/start-trial` | Authenticated | One-time 7-day free trial |
| `POST` | `/api/fitness/claim-bonus-trial` | Authenticated | One-time 30-day bonus (requires non-cancelled `protein`/`supplements` order) |
| `POST` | `/api/fitness/subscribe` | Authenticated | Simulated/test paid plan activation (`autoRenew: false`) |
| `POST` | `/api/fitness/cancel` | Authenticated | Cancel active membership |
| `POST` | `/api/fitness/activity` | Active member | Log weight/workout/activity/goal (`403` without entitlement) |
| `GET` | `/api/fitness/progress` | Authenticated | Progress stats, history & subscription state |
| `GET` | `/api/promotions/banner` | Public | Fetch top promo banner config |
| `GET` | `/api/admin/fitness/overview` | Admin | Membership & bonus eligibility counts |
| `GET` | `/api/admin/subscriptions` | Admin | List subscriptions |
| `GET` | `/api/admin/health-profiles` | Admin | Privacy-safe consent audit list (no raw BMI/measurements) |
| `DELETE` | `/api/admin/health-profiles/:userId` | Admin | Remove user health profile |
| `GET/PATCH` | `/api/admin/promotions/banner` | Admin | Manage top animated banner |
| `PATCH` | `/api/admin/products/:id` | Admin | Alias for updating product & MRP discount |

---

## 5. Verification Results (Honest Report)

| Check | Result | Notes |
| --- | --- | --- |
| Backend full suite (`cd server; npm test`) | **30/31 pass on run 1; 4/4 pass on `module7` re-run = `31/31` passing** | Fixed test expectation for exact 12-month savings math: `(1188 - 899) / 1188 * 100 = 24.3%` (`Documentation3.md` rounded as "approximately 24.2%") |
| Frontend prod build (`cd client; npm run build`) | **Passed** | `1648` modules, `index-BBX5-Sfk.js` `451.89 kB` (gzip `125.86 kB`), CSS `42.78 kB` (gzip `7.43 kB`) |
| PWA manifest & assets check | **Passed** | `valid: true`, `3` icon entries, `3` shortcuts, `manifest.webmanifest`, `sw.js`, `offline.html`, and `4` PNGs present in `client/dist/` |
| `docker-compose.yml` syntax check | **Passed** | `docker-compose.yml VALID` |

### Features That Are Mocked / Simulated (By Design)
- **FitTrack Pro paid checkout:** Uses `paymentMode: 'simulated_test'`, `paymentStatus: 'simulated_paid'`, `autoRenew: false`. No real payment gateway is charged.
- **WhatsApp notifications:** Defaults to `mock` mode (`mock_sent`). Live Meta Cloud API is untested without credentials.
- **Product MRP discounts & testimonials:** Seeded values are labeled demo pricing / demo content.

### Remaining Items Not Yet Verified Live
- Full Docker Compose stack (`api1`, `api2`, `client`, `nginx` on `:8080`) + live Nginx load-balancing & `k6` tests (root `.env` still needs to be created alongside `server/.env`).
- Live **Gemini API** request with a real `GEMINI_API_KEY` (`gemini-3.8-flash`).
- Manual browser viewport QA across `360px`, `375px`, `390px`, `430px`, `768px`, `1024px`, `1440px` and real Android/iOS HTTPS PWA install prompts.
- Expanding translation keys for secondary admin labels and FAQ/footer prose (primary customer storefront, nav, mega menu, FitBuddy AI, BMI, FitTrack Pro, and PWA install strings are translated in `en`, `hi`, and `gu`).
