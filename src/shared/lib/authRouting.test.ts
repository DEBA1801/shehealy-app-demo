import test, { mock } from 'node:test';
import assert from 'node:assert/strict';

import {
  clearRememberedAdminSession,
  hasRememberedAdminSession,
  resolveAuthenticatedDestination,
  verifyAdminSession,
} from './authRouting.ts';

function jsonResponse(body: unknown, ok = true): Response {
  return {
    ok,
    json: async () => body,
  } as Response;
}

test('metadata role wins over the selected sign-in tab', async () => {
  const fetchMock = mock.method(globalThis, 'fetch', async (input: string | URL | Request) => {
    assert.equal(String(input), '/api/doctor/me?view=route');
    return jsonResponse({ authenticated: true, profile_complete: true });
  });

  try {
    const destination = await resolveAuthenticatedDestination({
      accessToken: 'access-token',
      userRole: 'doctor',
      nextPath: '/patient',
      typeHint: 'patient',
    });

    assert.equal(destination, '/doctor');
    assert.equal(fetchMock.mock.callCount(), 1);
  } finally {
    fetchMock.mock.restore();
  }
});

test('untyped legacy sign-ins prefer an existing patient account over the selected doctor tab', async () => {
  const fetchMock = mock.method(globalThis, 'fetch', async (input: string | URL | Request) => {
    const url = String(input);

    if (url === '/api/admin/me') {
      return jsonResponse({ authenticated: false });
    }

    if (url === '/api/patient/me?view=route') {
      return jsonResponse({ authenticated: true, profile_complete: true });
    }

    if (url === '/api/doctor/me?view=route') {
      return jsonResponse({ authenticated: true, profile_complete: false });
    }

    throw new Error(`Unexpected fetch: ${url}`);
  });

  try {
    const destination = await resolveAuthenticatedDestination({
      accessToken: 'legacy-access-token',
      userRole: undefined,
      nextPath: '/doctor',
      typeHint: 'doctor',
    });

    assert.equal(destination, '/patient');
  } finally {
    fetchMock.mock.restore();
  }
});

test('admin session verification is remembered for the current browser session', async () => {
  clearRememberedAdminSession();
  assert.equal(hasRememberedAdminSession(), false);

  const fetchMock = mock.method(globalThis, 'fetch', async (input: string | URL | Request) => {
    assert.equal(String(input), '/api/admin/me');
    return jsonResponse({ authenticated: true });
  });

  try {
    assert.equal(await verifyAdminSession('admin-access-token'), true);
    assert.equal(hasRememberedAdminSession(), true);

    clearRememberedAdminSession();
    assert.equal(hasRememberedAdminSession(), false);
  } finally {
    fetchMock.mock.restore();
    clearRememberedAdminSession();
  }
});
