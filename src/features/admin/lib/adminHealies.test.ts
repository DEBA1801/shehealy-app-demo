import assert from 'node:assert/strict';
import test from 'node:test';

import {
  parseAdminRosterEmailBlocklist,
  shouldIncludeAdminHealieRosterAccount,
} from './adminHealieRosterFilters.ts';

test('shouldIncludeAdminHealieRosterAccount excludes healer accounts', () => {
  assert.equal(
    shouldIncludeAdminHealieRosterAccount({
      userId: 'healer-user',
      email: 'healer@example.com',
      healerUserIds: new Set(['healer-user']),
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
      healerUserIds: new Set(),
      adminEmails: parseAdminRosterEmailBlocklist(' admin@example.com,owner@example.com '),
    }),
    false
  );
});

test('shouldIncludeAdminHealieRosterAccount keeps normal healie accounts', () => {
  assert.equal(
    shouldIncludeAdminHealieRosterAccount({
      userId: 'healie-user',
      email: 'healie@example.com',
      healerUserIds: new Set(['different-healer']),
      adminEmails: parseAdminRosterEmailBlocklist('admin@example.com'),
    }),
    true
  );
});
