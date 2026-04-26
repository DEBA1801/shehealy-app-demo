import test from 'node:test';
import assert from 'node:assert/strict';

import {
  getAuthAccountType,
  getAuthMetadataRole,
  canUseDoctorAccount,
  canUsePatientAccount,
} from './authAccountType.ts';

test('metadata role is the account type source of truth', () => {
  assert.equal(
    getAuthAccountType({
      email: 'doctor@example.com',
      user_metadata: { role: 'doctor' },
    }),
    'doctor'
  );
  assert.equal(
    getAuthAccountType({
      email: 'patient@example.com',
      user_metadata: { role: 'patient' },
    }),
    'patient'
  );
  assert.equal(
    getAuthAccountType({
      email: 'admin@example.com',
      user_metadata: { role: 'admin' },
    }),
    'admin'
  );
});

test('configured admin email is treated as admin without metadata role', () => {
  const previousAdminEmails = process.env.SHEHEALY_ADMIN_EMAILS;
  process.env.SHEHEALY_ADMIN_EMAILS = 'Owner@Example.com';

  try {
    assert.equal(
      getAuthAccountType({
        email: 'owner@example.com',
        user_metadata: {},
      }),
      'admin'
    );
  } finally {
    process.env.SHEHEALY_ADMIN_EMAILS = previousAdminEmails;
  }
});

test('configured admin email is admin even when metadata has another role', () => {
  const previousAdminEmails = process.env.SHEHEALY_ADMIN_EMAILS;
  process.env.SHEHEALY_ADMIN_EMAILS = 'Owner@Example.com';

  try {
    assert.equal(
      getAuthAccountType({
        email: 'owner@example.com',
        user_metadata: { role: 'patient' },
      }),
      'admin'
    );
  } finally {
    process.env.SHEHEALY_ADMIN_EMAILS = previousAdminEmails;
  }
});

test('invalid or missing metadata role is not treated as an account type', () => {
  assert.equal(getAuthMetadataRole({ user_metadata: { role: 'patient' } }), 'patient');
  assert.equal(getAuthMetadataRole({ user_metadata: { role: 'therapist' } }), null);
  assert.equal(getAuthMetadataRole({ user_metadata: {} }), null);
});

test('doctor and patient account gates reject other account types', () => {
  assert.equal(canUsePatientAccount('patient'), true);
  assert.equal(canUsePatientAccount(null), true);
  assert.equal(canUsePatientAccount('doctor'), false);
  assert.equal(canUsePatientAccount('admin'), false);

  assert.equal(canUseDoctorAccount('doctor'), true);
  assert.equal(canUseDoctorAccount(null), false);
  assert.equal(canUseDoctorAccount('patient'), false);
  assert.equal(canUseDoctorAccount('admin'), false);
});
