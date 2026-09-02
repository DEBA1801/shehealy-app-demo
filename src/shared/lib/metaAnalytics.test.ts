import assert from 'node:assert/strict';
import test from 'node:test';

import {
  trackMetaPageView,
  trackMetaSchedule,
  trackMetaViewContent,
} from './metaAnalytics.ts';

function installMetaWindow() {
  const pixelCalls: unknown[][] = [];
  const fetchCalls: Array<{ url: string; init?: RequestInit }> = [];
  const storage = new Map<string, string>();
  const originalWindow = Object.getOwnPropertyDescriptor(globalThis, 'window');
  const originalDocument = Object.getOwnPropertyDescriptor(globalThis, 'document');
  const consentCookie = encodeURIComponent(
    JSON.stringify({
      version: '2026-09-02',
      analytics: false,
      marketing: true,
      updatedAt: '2026-09-02T12:00:00.000Z',
    }),
  );

  Object.defineProperty(globalThis, 'document', {
    configurable: true,
    value: { cookie: `shehealy-tracking-consent=${consentCookie}` },
  });

  Object.defineProperty(globalThis, 'window', {
    configurable: true,
    value: {
      crypto: globalThis.crypto,
      fbq: (...args: unknown[]) => pixelCalls.push(args),
      fetch: async (url: string, init?: RequestInit) => {
        fetchCalls.push({ url, init });
        return new Response(null, { status: 200 });
      },
      location: { href: 'https://www.shehealy.com/healers/example' },
      sessionStorage: {
        getItem: (key: string) => storage.get(key) ?? null,
        setItem: (key: string, value: string) => storage.set(key, value),
      },
    },
  });

  return {
    fetchCalls,
    pixelCalls,
    restore() {
      if (originalWindow) {
        Object.defineProperty(globalThis, 'window', originalWindow);
      } else {
        Reflect.deleteProperty(globalThis, 'window');
      }
      if (originalDocument) {
        Object.defineProperty(globalThis, 'document', originalDocument);
      } else {
        Reflect.deleteProperty(globalThis, 'document');
      }
    },
  };
}

test('uses the same event ID for browser and server PageView events', () => {
  const metaWindow = installMetaWindow();

  try {
    trackMetaPageView();

    const pixelOptions = metaWindow.pixelCalls[0]?.[3] as { eventID: string };
    const requestBody = JSON.parse(
      String(metaWindow.fetchCalls[0]?.init?.body),
    ) as { event_id: string; event_name: string };

    assert.equal(metaWindow.pixelCalls[0]?.[0], 'track');
    assert.equal(metaWindow.pixelCalls[0]?.[1], 'PageView');
    assert.equal(requestBody.event_name, 'PageView');
    assert.equal(requestBody.event_id, pixelOptions.eventID);
  } finally {
    metaWindow.restore();
  }
});

test('tracks provider profile views without exposing a provider identifier in custom data', () => {
  const metaWindow = installMetaWindow();

  try {
    trackMetaViewContent('/healers/example');

    assert.deepEqual(metaWindow.pixelCalls[0]?.[2], {
      content_type: 'provider_profile',
      content_category: 'consultation',
    });
  } finally {
    metaWindow.restore();
  }
});

test('deduplicates Schedule events for the same appointment in a session', () => {
  const metaWindow = installMetaWindow();

  try {
    trackMetaSchedule({
      appointmentId: 'appointment-123',
      value: 1500,
      currency: 'inr',
    });
    trackMetaSchedule({
      appointmentId: 'appointment-123',
      value: 1500,
      currency: 'inr',
    });

    assert.equal(metaWindow.pixelCalls.length, 1);
    assert.equal(metaWindow.fetchCalls.length, 1);
    assert.deepEqual(metaWindow.pixelCalls[0]?.[2], {
      content_category: 'consultation',
      value: 1500,
      currency: 'INR',
    });
  } finally {
    metaWindow.restore();
  }
});
