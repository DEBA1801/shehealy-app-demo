import assert from 'node:assert/strict';
import test from 'node:test';

import {
  SESSION_EXPIRED_MESSAGE,
  getCustomerSafeErrorMessage,
  getCustomerSafeOtpError,
  getCustomerSafeSignInError,
} from './customerSafeErrors.ts';

const rawJwtError =
  'invalid JWT: unable to parse or verify signature, token is unverifiable: error while executing keyfunc: unrecognized JWT kid <nil> for algorithm ES256';

test('technical JWT details are never returned as customer-facing copy', () => {
  assert.equal(
    getCustomerSafeErrorMessage(new Error(rawJwtError), SESSION_EXPIRED_MESSAGE),
    SESSION_EXPIRED_MESSAGE
  );
  assert.equal(
    getCustomerSafeSignInError({ code: 'bad_jwt', message: rawJwtError }),
    'Unable to sign in right now. Please try again shortly.'
  );
});

test('sign-in and OTP errors preserve useful customer-safe guidance', () => {
  assert.equal(
    getCustomerSafeSignInError({ code: 'invalid_credentials' }),
    'The email or password you entered is incorrect.'
  );
  assert.equal(
    getCustomerSafeOtpError({ code: 'otp_expired' }),
    'That verification code is invalid or expired. Please request a new code.'
  );
});
