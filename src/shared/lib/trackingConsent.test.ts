import assert from 'node:assert/strict';
import test from 'node:test';

import {
  CURRENT_TRACKING_CONSENT_VERSION,
  createTrackingConsentPreferences,
  getCookieValue,
  parseTrackingConsentCookie,
} from './trackingConsent.ts';

test('round-trips a current versioned tracking consent cookie', () => {
  const preferences = createTrackingConsentPreferences({
    analytics: true,
    marketing: false,
    updatedAt: '2026-09-02T12:00:00.000Z',
  });
  const serialized = encodeURIComponent(JSON.stringify(preferences));

  assert.deepEqual(parseTrackingConsentCookie(serialized), preferences);
});

test('rejects stale or malformed tracking consent', () => {
  assert.equal(parseTrackingConsentCookie('not-json'), null);
  assert.equal(
    parseTrackingConsentCookie(
      encodeURIComponent(
        JSON.stringify({
          version: 'old-version',
          analytics: true,
          marketing: true,
          updatedAt: '2026-09-02T12:00:00.000Z',
        }),
      ),
    ),
    null,
  );
  assert.equal(CURRENT_TRACKING_CONSENT_VERSION, '2026-09-02');
});

test('reads an encoded preference from a cookie header', () => {
  assert.equal(
    getCookieValue('essential=1; shehealy-tracking-consent=%7B%7D', 'shehealy-tracking-consent'),
    '%7B%7D',
  );
});
