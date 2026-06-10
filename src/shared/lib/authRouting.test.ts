import test, { mock } from 'node:test';
import assert from 'node:assert/strict';

import {
  buildAuthHref,
  clearRememberedAdminSession,
  hasRememberedAdminSession,
  resolveAuthenticatedDestination,
  normalizeAuthTypeHint,
  verifyAdminSession,
} from './authRouting.ts';

function jsonResponse(
  body: unknown,
  ok = true,
  status = ok ? 200 : 500,
  url = '',
): Response {
  return {
    ok,
    status,
    url,
    json: async () => body,
  } as Response;
}

test('metadata role wins over the selected sign-in tab', async () => {
  const fetchMock = mock.method(globalThis, 'fetch', async (input: string | URL | Request) => {
    assert.equal(String(input), '/api/healer/me?view=route');
    return jsonResponse({ authenticated: true, profile_complete: true });
  });

  try {
    const destination = await resolveAuthenticatedDestination({
      accessToken: 'access-token',
      userRole: 'doctor',
      nextPath: '/healie',
      typeHint: 'healie',
    });

    assert.equal(destination, '/healer');
    assert.equal(fetchMock.mock.callCount(), 1);
  } finally {
    fetchMock.mock.restore();
  }
});

test('doctor auth links serialize the healer query alias', () => {
  assert.equal(
    buildAuthHref({ nextPath: '/doctor', type: 'doctor' }),
    '/auth?type=healer&next=%2Fdoctor',
  );
  assert.equal(normalizeAuthTypeHint('healer'), 'healer');
});

test('untyped legacy sign-ins prefer an existing healie account over the selected doctor tab', async () => {
  const fetchMock = mock.method(globalThis, 'fetch', async (input: string | URL | Request) => {
    const url = String(input);

    if (url === '/api/admin/me') {
      return jsonResponse({ authenticated: false });
    }

    if (url === '/api/healie/me?view=route') {
      return jsonResponse({ authenticated: true, profile_complete: true });
    }

    if (url === '/api/healer/me?view=route') {
      return jsonResponse({ authenticated: true, profile_complete: false });
    }

    throw new Error(`Unexpected fetch: ${url}`);
  });

  try {
    const destination = await resolveAuthenticatedDestination({
      accessToken: 'legacy-access-token',
      userRole: undefined,
      nextPath: '/healer',
      typeHint: 'doctor',
    });

    assert.equal(destination, '/healie');
  } finally {
    fetchMock.mock.restore();
  }
});

test('profile endpoint server errors surface instead of silently returning to auth', async () => {
  const fetchMock = mock.method(globalThis, 'fetch', async (input: string | URL | Request) => {
    assert.equal(String(input), '/api/healie/me?view=route');
    return jsonResponse(
      { error: 'relation "healie_profiles" does not exist' },
      false,
      500,
      '/api/healie/me?view=route',
    );
  });

  try {
    await assert.rejects(
      resolveAuthenticatedDestination({
        accessToken: 'access-token',
        userRole: 'healie',
        nextPath: '/healie',
        typeHint: 'healie',
      }),
      /healie_profiles/,
    );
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
