import assert from 'node:assert/strict';
import test from 'node:test';

import {
  getOtpVerificationMonitoringRouteKey,
  getPasswordSigninMonitoringRouteKey,
} from './authMonitoring.ts';

test('password sign-in monitoring retains the requested portal role', () => {
  assert.equal(getPasswordSigninMonitoringRouteKey('healie'), 'healie_signin');
  assert.equal(getPasswordSigninMonitoringRouteKey('healer'), 'healer_signin');
  assert.equal(getPasswordSigninMonitoringRouteKey('unknown'), 'auth_signin');
});

test('OTP monitoring separates signups from role-specific sign-ins', () => {
  assert.equal(
    getOtpVerificationMonitoringRouteKey({ mode: 'signin', role: 'healer' }),
    'healer_signin'
  );
  assert.equal(
    getOtpVerificationMonitoringRouteKey({ mode: 'signin', role: 'healie' }),
    'healie_signin'
  );
  assert.equal(
    getOtpVerificationMonitoringRouteKey({ mode: 'signup', role: 'healer' }),
    'auth_signup'
  );
});
