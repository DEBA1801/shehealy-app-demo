import assert from 'node:assert/strict';
import test from 'node:test';

import {
  trackAuthenticationSuccess,
  trackDonationCompleted,
} from './analytics.ts';

function installAnalyticsWindow() {
  const calls: unknown[][] = [];
  const storage = new Map<string, string>();
  const originalWindow = Object.getOwnPropertyDescriptor(globalThis, 'window');

  Object.defineProperty(globalThis, 'window', {
    configurable: true,
    value: {
      gtag: (...args: unknown[]) => calls.push(args),
      sessionStorage: {
        getItem: (key: string) => storage.get(key) ?? null,
        setItem: (key: string, value: string) => storage.set(key, value),
      },
    },
  });

  return {
    calls,
    restore() {
      if (originalWindow) {
        Object.defineProperty(globalThis, 'window', originalWindow);
      } else {
        Reflect.deleteProperty(globalThis, 'window');
      }
    },
  };
}

test('tracks a successful signup without personal information', () => {
  const analyticsWindow = installAnalyticsWindow();

  try {
    trackAuthenticationSuccess({ method: 'otp', mode: 'signup' });

    assert.deepEqual(analyticsWindow.calls, [
      ['event', 'sign_up', { method: 'otp' }],
    ]);
  } finally {
    analyticsWindow.restore();
  }
});

test('deduplicates completed donation purchases in the browser session', () => {
  const analyticsWindow = installAnalyticsWindow();

  try {
    const event = {
      donationId: 'donation-123',
      value: 1000,
      currency: 'INR',
    };

    trackDonationCompleted(event);
    trackDonationCompleted(event);

    assert.equal(analyticsWindow.calls.length, 2);
    assert.equal(analyticsWindow.calls[0]?.[0], 'event');
    assert.equal(analyticsWindow.calls[0]?.[1], 'purchase');
    assert.deepEqual(analyticsWindow.calls[0]?.[2], {
      transaction_id: 'donation:donation-123',
      affiliation: 'SheHealy Donations',
      currency: 'INR',
      value: 1000,
      checkout_type: 'donation',
      items: [
        {
          item_id: 'donation',
          item_name: 'SheHealy donation',
          item_category: 'donation',
          price: 1000,
          quantity: 1,
        },
      ],
    });
    assert.deepEqual(analyticsWindow.calls[1], [
      'event',
      'donation_completed',
      {
        transaction_id: 'donation:donation-123',
        currency: 'INR',
        value: 1000,
      },
    ]);
  } finally {
    analyticsWindow.restore();
  }
});
