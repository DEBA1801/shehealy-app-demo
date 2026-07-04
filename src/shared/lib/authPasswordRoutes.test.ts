import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';

function readRoute(relativePath: string): string {
  return readFileSync(join(process.cwd(), relativePath), 'utf8');
}

test('password auth routes exist for signup and signin flows', () => {
  const signupRoute = readRoute('app/api/auth/password/signup/route.ts');
  const signinRoute = readRoute('app/api/auth/password/signin/route.ts');

  assert.match(signupRoute, /export async function POST/);
  assert.match(signupRoute, /admin\.createUser/);
  assert.match(signupRoute, /signInWithPassword/);
  assert.match(signupRoute, /access_token/);
  assert.match(signupRoute, /refresh_token/);

  assert.match(signinRoute, /export async function POST/);
  assert.match(signinRoute, /signInWithPassword/);
  assert.match(signinRoute, /syncAuthUserRole/);
  assert.match(signinRoute, /resolveOtpAuthenticatedDestination/);
});

test('password reset request route exists and calls resetPasswordForEmail', () => {
  const resetRoute = readRoute('app/api/auth/password/reset-request/route.ts');

  assert.match(resetRoute, /export async function POST/);
  assert.match(resetRoute, /resetPasswordForEmail/);
  assert.match(resetRoute, /lookupOtpAccountsByIdentifier/);
  assert.match(resetRoute, /nextUrl\.origin/);
});

