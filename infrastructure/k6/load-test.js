import http from 'k6/http';
import { check, group, sleep } from 'k6';
import { Counter } from 'k6/metrics';

/**
 * FitOps Lite load test (20, 50, or 100 virtual users)
 *
 * Examples:
 *   k6 run -e BASE_URL=http://localhost:8080 -e VUS=20 infrastructure/k6/load-test.js
 *   k6 run -e BASE_URL=http://localhost:8080 -e VUS=50 infrastructure/k6/load-test.js
 *   k6 run -e BASE_URL=http://localhost:8080 -e VUS=100 infrastructure/k6/load-test.js
 *
 * Using Docker (no local k6 install required):
 *   docker run --rm -i --network host grafana/k6 run -e BASE_URL=http://localhost:8080 -e VUS=50 - < infrastructure/k6/load-test.js
 */

const BASE_URL = (__ENV.BASE_URL || 'http://localhost:8080').replace(/\/$/, '');
const TARGET_VUS = Number(__ENV.VUS || 20);
const DURATION = __ENV.DURATION || '30s';

const instanceHits = new Counter('fitops_instance_hits');

export const options = {
  stages: [
    { duration: '10s', target: TARGET_VUS },
    { duration: DURATION, target: TARGET_VUS },
    { duration: '10s', target: 0 },
  ],
  thresholds: {
    http_req_failed: ['rate<0.02'],
    http_req_duration: ['p(95)<500'],
  },
};

export default function () {
  group('instance distribution & health', () => {
    const res = http.get(`${BASE_URL}/api/instance`);
    check(res, {
      'instance 200': (r) => r.status === 200,
      'has instanceId': (r) => Boolean(r.json('data.instanceId')),
    });
    const instanceId = res.json('data.instanceId');
    if (instanceId) {
      instanceHits.add(1, { instance: instanceId });
    }

    const health = http.get(`${BASE_URL}/api/health`);
    check(health, {
      'health 200': (r) => r.status === 200,
      'db connected': (r) => r.json('data.database') === 'connected',
    });
  });

  group('public product catalogue', () => {
    const list = http.get(`${BASE_URL}/api/products?limit=20&sort=newest`);
    check(list, {
      'products 200': (r) => r.status === 200,
      'success envelope': (r) => r.json('success') === true,
    });

    const filtered = http.get(`${BASE_URL}/api/products?q=protein&inStock=true`);
    check(filtered, {
      'filtered products 200': (r) => r.status === 200,
    });
  });

  sleep(0.5);
}
