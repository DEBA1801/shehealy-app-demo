import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';

function readRoute(relativePath: string): string {
  return readFileSync(join(process.cwd(), relativePath), 'utf8');
}

test('otp auth routes exist for request and verify flows', () => {
  const requestRoute = readRoute('app/api/auth/otp/request/route.ts');
  const verifyRoute = readRoute('app/api/auth/otp/verify/route.ts');
  const roleRoute = readRoute('app/api/auth/role/route.ts');

  assert.match(requestRoute, /export async function POST/);
  assert.match(requestRoute, /signInWithOtp/);
  assert.match(verifyRoute, /export async function POST/);
  assert.match(verifyRoute, /verifyOtp/);
  assert.match(verifyRoute, /setSession/i);
  assert.match(roleRoute, /export async function POST/);
  assert.match(roleRoute, /syncAuthUserRole/);
});

test('otp request route auto-selects the delivery channel from the identifier during sign-in', () => {
  const requestRoute = readRoute('app/api/auth/otp/request/route.ts');

  assert.match(requestRoute, /preparation\.identifierType === 'email'/);
  assert.match(requestRoute, /preparation\.identifierType === 'phone'/);
  assert.match(requestRoute, /mode === 'signin'/);
  assert.match(requestRoute, /autoSelectedSignInChannel/);
  assert.match(requestRoute, /: autoSelectedSignInChannel/);
});

test('otp verify route syncs selected role for sign-in before returning a destination', () => {
  const verifyRoute = readRoute('app/api/auth/otp/verify/route.ts');

  assert.match(verifyRoute, /syncAuthUserRole/);
  assert.match(verifyRoute, /mode === 'signup'[\s\S]*else \{[\s\S]*syncAuthUserRole/);
  assert.match(verifyRoute, /resolveOtpAuthenticatedDestination/);
});
