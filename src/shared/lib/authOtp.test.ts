import assert from 'node:assert/strict';
import test from 'node:test';

import {
  getAvailableOtpChannels,
  getOtpIdentifierType,
  maskOtpDestination,
  normalizeOtpEmail,
  normalizeOtpIdentifier,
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

test('normalizeOtpIdentifier detects email and phone identifiers', () => {
  assert.deepEqual(normalizeOtpIdentifier('hello@example.com'), {
    type: 'email',
    value: 'hello@example.com',
  });

  assert.deepEqual(normalizeOtpIdentifier('9876543210'), {
    type: 'phone',
    value: '+919876543210',
  });

  assert.equal(normalizeOtpIdentifier('invalid'), null);
  assert.equal(getOtpIdentifierType('invalid'), null);
});

test('getAvailableOtpChannels exposes unique channels based on stored contacts', () => {
  assert.deepEqual(
    getAvailableOtpChannels({
      email: 'doctor@example.com',
      phoneNumber: '+919876543210',
    }),
    ['email', 'sms']
  );

  assert.deepEqual(
    getAvailableOtpChannels({
      email: 'doctor@example.com',
      phoneNumber: null,
    }),
    ['email']
  );
});

test('maskOtpDestination hides sensitive parts of email and phone destinations', () => {
  assert.equal(maskOtpDestination('email', 'doctor@example.com'), 'd•••••@example.com');
  assert.equal(maskOtpDestination('sms', '+919876543210'), '+91••••••3210');
});
