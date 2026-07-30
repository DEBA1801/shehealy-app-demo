import assert from 'node:assert/strict';
import test from 'node:test';

import { buildSecurityHeaders } from './securityHeaders.ts';

test('security headers include baseline browser protections', () => {
  const headers = buildSecurityHeaders({ enforceCsp: false });
  const byKey = new Map(headers.map((entry) => [entry.key, entry.value]));

  assert.equal(byKey.get('X-Content-Type-Options'), 'nosniff');
  assert.equal(byKey.get('X-Frame-Options'), 'DENY');
  assert.match(byKey.get('Strict-Transport-Security') ?? '', /max-age=31536000/);
  assert.ok(byKey.has('Content-Security-Policy-Report-Only'));
  assert.equal(byKey.has('Content-Security-Policy'), false);
  assert.match(
    byKey.get('Content-Security-Policy-Report-Only') ?? '',
    /https:\/\/www\.googletagmanager\.com/,
  );
  assert.match(
    byKey.get('Content-Security-Policy-Report-Only') ?? '',
    /https:\/\/www\.google-analytics\.com/,
  );
  assert.match(
    byKey.get('Content-Security-Policy-Report-Only') ?? '',
    /https:\/\/connect\.facebook\.net/,
  );
  assert.match(
    byKey.get('Content-Security-Policy-Report-Only') ?? '',
    /https:\/\/www\.facebook\.com/,
  );
});

test('security headers can enforce CSP after the observation window', () => {
  const headers = buildSecurityHeaders({ enforceCsp: true });
  const keys = new Set(headers.map((entry) => entry.key));

  assert.ok(keys.has('Content-Security-Policy'));
  assert.equal(keys.has('Content-Security-Policy-Report-Only'), false);
});
