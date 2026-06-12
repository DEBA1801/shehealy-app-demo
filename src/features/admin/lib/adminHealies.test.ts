import assert from 'node:assert/strict';
import test from 'node:test';

import {
  parseAdminRosterEmailBlocklist,
  shouldIncludeAdminHealieRosterAccount,
} from './adminHealieRosterFilters.ts';

test('shouldIncludeAdminHealieRosterAccount excludes doctor accounts', () => {
  assert.equal(
    shouldIncludeAdminHealieRosterAccount({
      userId: 'doctor-user',
      email: 'doctor@example.com',
      doctorUserIds: new Set(['doctor-user']),
      adminEmails: new Set(),
    }),
    false
  );
});

test('shouldIncludeAdminHealieRosterAccount excludes admin emails case-insensitively', () => {
  assert.equal(
    shouldIncludeAdminHealieRosterAccount({
      userId: 'admin-user',
      email: 'Admin@Example.com',
      doctorUserIds: new Set(),
      adminEmails: parseAdminRosterEmailBlocklist(' admin@example.com,owner@example.com '),
    }),
    false
  );
});

test('shouldIncludeAdminHealieRosterAccount keeps normal patient accounts', () => {
  assert.equal(
    shouldIncludeAdminHealieRosterAccount({
      userId: 'patient-user',
      email: 'patient@example.com',
      doctorUserIds: new Set(['different-doctor']),
      adminEmails: parseAdminRosterEmailBlocklist('admin@example.com'),
    }),
    true
  );
});
