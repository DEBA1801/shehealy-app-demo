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
  assert.match(verifyRoute, /access_token/);
  assert.match(verifyRoute, /refresh_token/);
  assert.match(verifyRoute, /withRouteMonitoring/);
  assert.match(verifyRoute, /getCustomerSafeOtpError/);
  assert.match(verifyRoute, /getOtpVerificationMonitoringRouteKey/);
  assert.match(verifyRoute, /auth_signup/);
  assert.match(verifyRoute, /healer_signin/);
  assert.match(verifyRoute, /healie_signin/);
  assert.match(verifyRoute, /sampleRate: 1/);
  assert.match(roleRoute, /export async function POST/);
  assert.match(roleRoute, /syncAuthUserRole/);
});

test('otp request route sends email codes only', () => {
  const requestRoute = readRoute('app/api/auth/otp/request/route.ts');

  assert.match(requestRoute, /normalizeOtpEmail/);
  assert.match(requestRoute, /signInWithOtp\(\{[\s\S]*email: normalizedEmail/);
  assert.doesNotMatch(requestRoute, /sms/);
  assert.doesNotMatch(requestRoute, /phone:/);
  assert.doesNotMatch(requestRoute, /syncAuthUserPhoneNumber/);
  assert.doesNotMatch(requestRoute, /channel/);
  assert.doesNotMatch(requestRoute, /available_channels/);
  assert.doesNotMatch(requestRoute, /selected_channel/);
});

test('otp request route can temporarily block healer signup emails', () => {
  const requestRoute = readRoute('app/api/auth/otp/request/route.ts');
  const guardIndex = requestRoute.indexOf('isHealerSignupOtpEmailDisabled');
  const otpSendIndex = requestRoute.indexOf('signInWithOtp');

  assert.ok(guardIndex > -1);
  assert.ok(otpSendIndex > -1);
  assert.ok(guardIndex < otpSendIndex);
  assert.match(requestRoute, /role === 'healer'/);
  assert.match(requestRoute, /resolvedMode === 'signup'/);
});

test('otp request route can temporarily block healer login emails', () => {
  const requestRoute = readRoute('app/api/auth/otp/request/route.ts');
  const guardIndex = requestRoute.indexOf('isHealerLoginOtpEmailDisabled');
  const otpSendIndex = requestRoute.indexOf('signInWithOtp');

  assert.ok(guardIndex > -1);
  assert.ok(otpSendIndex > -1);
  assert.ok(guardIndex < otpSendIndex);
  assert.match(requestRoute, /role === 'healer'/);
  assert.match(requestRoute, /resolvedMode === 'signin'/);
});

test('otp verify route verifies email codes only and keeps phone profile-only', () => {
  const verifyRoute = readRoute('app/api/auth/otp/verify/route.ts');

  assert.match(verifyRoute, /normalizeOtpEmail/);
  assert.match(verifyRoute, /verifyOtp\(\{[\s\S]*email: normalizedEmail/);
  assert.match(verifyRoute, /syncAuthUserRole/);
  assert.match(verifyRoute, /mode === 'signup'[\s\S]*else \{[\s\S]*syncAuthUserRole/);
  assert.match(verifyRoute, /resolveOtpAuthenticatedDestination/);
  assert.doesNotMatch(verifyRoute, /sms/);
  assert.doesNotMatch(verifyRoute, /phone:/);
  assert.doesNotMatch(verifyRoute, /syncAuthUserPhoneNumber/);
});
