import assert from 'node:assert/strict';
import test from 'node:test';

import {
  parseAdminRosterEmailBlocklist,
  shouldIncludeAdminPatientRosterAccount,
} from './adminPatientRosterFilters.ts';

test('shouldIncludeAdminPatientRosterAccount excludes doctor accounts', () => {
  assert.equal(
    shouldIncludeAdminPatientRosterAccount({
      userId: 'doctor-user',
      email: 'doctor@example.com',
      doctorUserIds: new Set(['doctor-user']),
      adminEmails: new Set(),
    }),
    false
  );
});

test('shouldIncludeAdminPatientRosterAccount excludes admin emails case-insensitively', () => {
  assert.equal(
    shouldIncludeAdminPatientRosterAccount({
      userId: 'admin-user',
      email: 'Admin@Example.com',
      doctorUserIds: new Set(),
      adminEmails: parseAdminRosterEmailBlocklist(' admin@example.com,owner@example.com '),
    }),
    false
  );
});

test('shouldIncludeAdminPatientRosterAccount keeps normal patient accounts', () => {
  assert.equal(
    shouldIncludeAdminPatientRosterAccount({
      userId: 'patient-user',
      email: 'patient@example.com',
      doctorUserIds: new Set(['different-doctor']),
      adminEmails: parseAdminRosterEmailBlocklist('admin@example.com'),
    }),
    true
  );
});
