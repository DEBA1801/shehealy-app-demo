import test from 'node:test';
import assert from 'node:assert/strict';

import {
  SUPABASE_AUTH_COOKIE_NAME,
  deserializeSupabaseSessionCookie,
  serializeSupabaseSessionCookie,
} from './supabaseCookieStorage.ts';

test('serializeSupabaseSessionCookie stores the full session payload', () => {
  const serialized = serializeSupabaseSessionCookie({
    access_token: 'access-token',
    refresh_token: 'refresh-token',
    expires_at: 123,
  });

  assert.equal(typeof serialized, 'string');
  assert.deepEqual(JSON.parse(serialized), {
    access_token: 'access-token',
    refresh_token: 'refresh-token',
    expires_at: 123,
  });
});

test('deserializeSupabaseSessionCookie returns null for invalid JSON', () => {
  assert.equal(deserializeSupabaseSessionCookie('not-json'), null);
});

test('deserializeSupabaseSessionCookie falls back to encoded cookie values', () => {
  assert.deepEqual(
    deserializeSupabaseSessionCookie(
      encodeURIComponent('{"access_token":"encoded-access"}')
    ),
    { access_token: 'encoded-access' }
  );
});

test('cookie name stays stable for browser and server helpers', () => {
  assert.equal(SUPABASE_AUTH_COOKIE_NAME, 'shehealy-supabase-auth');
});
