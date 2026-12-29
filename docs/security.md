# FitOps Lite — Security Controls & Checklist

## Implemented Controls

| Control | Implementation | Verified By |
| --- | --- | --- |
| HTTP security headers | `helmet()` enabled globally; `x-powered-by` disabled | Module 1 test asserts `X-Content-Type-Options` |
| CORS allowlist | Parsed from `CLIENT_ORIGIN` env var with `credentials: true` | Module 1 test rejects disallowed `Origin` (`403`) |
| Rate limiting | Global `/api` limiter (skipping `/health` & `/instance`) + strict `/api/auth/login` & `/register` limiter | Module 1 test verifies `429 RATE_LIMITED` |
| Password hashing | `bcryptjs` with cost factor `12`; `passwordHash` excluded by default (`select: false`) | Module 1 test asserts bcrypt hash & omission from API JSON |
| Token handling | 15m access JWT in memory; 7d refresh token in `HttpOnly` cookie; SHA-256 hashed in DB; rotation + reuse revocation | Module 1 tests cover login, refresh rotation, reuse detection, logout revocation |
| Role-based access control | Public signup forces `customer` role; `.strict()` Zod schema blocks `role` field injection; `requireRole('admin')` guards admin routes | Modules 1–5 tests verify `401` and `403` isolation |
| Input validation & mass assignment | Zod `.strict()` schemas validate `body`, `query`, `params`, and ObjectId formats | Tests assert `422 VALIDATION_ERROR` on invalid/unexpected fields |
| Server-side price integrity | Integer paise calculations from live DB prices; client price fields rejected | Module 3 test verifies tamper rejection & total accuracy |
| Safe search queries | User search terms passed through `escapeRegex()` before constructing `RegExp` | Module 2 test passes `(.*)+[` safely |
| Webhook verification | `GET` verifies `hub.verify_token`; `POST` checks `X-Hub-Signature-256` HMAC-SHA256 using `crypto.timingSafeEqual` over raw body | Module 5 tests verify accept/reject |
| Secret hygiene | `.env` gitignored; Zod validates required env vars on startup; `GET /api/notifications/status` returns booleans only | Module 5 test asserts secrets never appear in API payload |
| Container hardening | `server/Dockerfile` runs as non-root `node` user; Nginx sets `server_tokens off` | Configured in Dockerfiles & `nginx.conf` |

## Known Limitations (Documented Honestly)

- Rate limiting currently uses the default in-memory store per API instance (`api-1` and `api-2` keep separate counters). For strict cluster-wide limits in production, attach `rate-limit-redis` backed by a shared Redis instance.
- Local Docker Compose serves over HTTP (`localhost:8080`) with `COOKIE_SECURE=false`. Production VPS/cloud deployments must terminate HTTPS and set `COOKIE_SECURE=true`.
- Live Meta WhatsApp Cloud API delivery has **not** been tested against Meta's servers because real credentials were not provided; only the `mock` provider and stubbed `fetch` unit tests were executed.
