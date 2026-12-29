# FitOps Lite — Performance Testing Report (k6)

> **Status:** Script created and ready (`infrastructure/k6/load-test.js`). Live load-test runs have **not** yet been executed in this environment because Docker Desktop is not running and `k6` is not installed on the host `PATH`. Record real measurements below once you run the suite.

## How to Run

1. Start the Docker Compose stack (two Express instances behind Nginx on `:8080`):
   ```powershell
   docker compose up -d --build
   ```
2. Run load tests at 20, 50, and 100 virtual users (with local `k6` or via Docker):
   ```powershell
   # Using Docker (no host install needed)
   docker run --rm -i grafana/k6 run -e BASE_URL=http://host.docker.internal:8080 -e VUS=20 - < infrastructure/k6/load-test.js
   docker run --rm -i grafana/k6 run -e BASE_URL=http://host.docker.internal:8080 -e VUS=50 - < infrastructure/k6/load-test.js
   docker run --rm -i grafana/k6 run -e BASE_URL=http://host.docker.internal:8080 -e VUS=100 - < infrastructure/k6/load-test.js
   ```
   *(Note: Raise `RATE_LIMIT_MAX` temporarily in `.env` during 50/100 VU single-IP tests so k6 measures API throughput rather than triggering `429` protection.)*

## Test Script Coverage

Each VU iteration exercises:
- `GET /api/instance` (records `fitops_instance_hits` per `api-1` / `api-2`)
- `GET /api/health` (verifies MongoDB connectivity)
- `GET /api/products?limit=20&sort=newest`
- `GET /api/products?q=protein&inStock=true`

Default thresholds:
- `http_req_failed`: `< 2%`
- `http_req_duration`: `p(95) < 500ms`

## Results Template (Fill After Execution)

| Run | VUs | Duration | Total Requests | Req/sec | Avg (ms) | p95 (ms) | Error Rate | api-1 Hits | api-2 Hits |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Baseline | 20 | 30s | _pending_ | _pending_ | _pending_ | _pending_ | _pending_ | _pending_ | _pending_ |
| Moderate | 50 | 30s | _pending_ | _pending_ | _pending_ | _pending_ | _pending_ | _pending_ | _pending_ |
| Peak | 100 | 30s | _pending_ | _pending_ | _pending_ | _pending_ | _pending_ | _pending_ | _pending_ |

## Observations & Bottlenecks to Record

- Did Nginx distribute requests evenly across `api-1` and `api-2`?
- Did `p95` stay under 500 ms at 100 VUs?
- What happens when `docker stop fitops-api-1` runs mid-test (Nginx `max_fails` + `proxy_next_upstream` failover)?
- Did MongoDB CPU/memory spike on regex search queries (candidate for text index or Redis caching)?
