import test from 'node:test';
import assert from 'node:assert/strict';

import {
  getAccessTokenFromSerializedSupabaseSession,
  parseSupabaseSessionCookie,
} from './serverSupabaseSession.ts';

test('parseSupabaseSessionCookie returns null for missing cookie values', () => {
  assert.equal(parseSupabaseSessionCookie(undefined), null);
});

test('getAccessTokenFromSerializedSupabaseSession returns the access token', () => {
  assert.equal(
    getAccessTokenFromSerializedSupabaseSession(
      '{"access_token":"healer-access","refresh_token":"healer-refresh"}'
    ),
    'healer-access'
  );
});

test('getAccessTokenFromSerializedSupabaseSession returns null for invalid payloads', () => {
  assert.equal(
    getAccessTokenFromSerializedSupabaseSession('{"refresh_token":"only"}'),
    null
  );
});
