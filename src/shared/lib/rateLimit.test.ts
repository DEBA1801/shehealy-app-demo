import assert from 'node:assert/strict';
import test from 'node:test';

import {
  RATE_LIMIT_POLICIES,
  getClientIp,
  hashRateLimitIdentifier,
} from './rateLimit.ts';

test('rate limit policy values match the production readiness plan', () => {
  assert.deepEqual(RATE_LIMIT_POLICIES.otpRequestIp, {
    limit: 5,
    windowSeconds: 15 * 60,
  });
  assert.deepEqual(RATE_LIMIT_POLICIES.otpRequestIdentifier, {
    limit: 3,
    windowSeconds: 15 * 60,
  });
  assert.deepEqual(RATE_LIMIT_POLICIES.guestAiIp, {
    limit: 20,
    windowSeconds: 60 * 60,
  });
  assert.deepEqual(RATE_LIMIT_POLICIES.donationEmail, {
    limit: 5,
    windowSeconds: 24 * 60 * 60,
  });
});

test('hashRateLimitIdentifier does not expose the source identifier', () => {
  const value = 'asha@example.com';
  const hashed = hashRateLimitIdentifier({
    identifier: value,
    secret: 'rate-limit-secret',
  });

  assert.equal(hashed.length, 64);
  assert.equal(hashed.includes(value), false);
  assert.equal(
    hashed,
    hashRateLimitIdentifier({
      identifier: value,
      secret: 'rate-limit-secret',
    }),
  );
});

test('getClientIp uses the first forwarded IP and falls back safely', () => {
  assert.equal(
    getClientIp(new Headers({ 'x-forwarded-for': '203.0.113.7, 10.0.0.1' })),
    '203.0.113.7',
  );
  assert.equal(getClientIp(new Headers()), 'unknown');
});
