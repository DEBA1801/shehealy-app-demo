import test from 'node:test';
import assert from 'node:assert/strict';

import {
  getSignupNoSessionMessage,
  isDuplicateSignupResult,
} from './signupResult.ts';

test('isDuplicateSignupResult detects Supabase obfuscated existing-user responses', () => {
  assert.equal(
    isDuplicateSignupResult({
      user: {
        identities: [],
      },
    }),
    true
  );
});

test('isDuplicateSignupResult does not flag new users with an identity', () => {
  assert.equal(
    isDuplicateSignupResult({
      user: {
        identities: [{ id: 'identity-id' }],
      },
    }),
    false
  );
});

test('getSignupNoSessionMessage tells existing emails to sign in instead of confirming email', () => {
  assert.equal(
    getSignupNoSessionMessage({
      userType: 'healie',
      duplicateSignup: true,
    }),
    'An account already exists for this email address. Please sign in with the account type you originally created.'
  );
});

