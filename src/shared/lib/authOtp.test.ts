import assert from 'node:assert/strict';
import test from 'node:test';

import {
  maskOtpDestination,
  normalizeOtpEmail,
  normalizeOtpPhoneNumber,
} from './authOtp.ts';

test('normalizeOtpEmail trims and lowercases email identifiers', () => {
  assert.equal(normalizeOtpEmail('  TEST@Example.COM  '), 'test@example.com');
  assert.equal(normalizeOtpEmail('not-an-email'), null);
});

test('normalizeOtpPhoneNumber converts supported formats to normalized international form', () => {
  assert.equal(normalizeOtpPhoneNumber('98765 43210'), '+919876543210');
  assert.equal(normalizeOtpPhoneNumber('+1 (415) 555-0100'), '+14155550100');
  assert.equal(normalizeOtpPhoneNumber('abc'), null);
});

test('maskOtpDestination hides sensitive email destinations for public auth', () => {
  assert.equal(maskOtpDestination('healer@example.com'), 'h•••••@example.com');
});
