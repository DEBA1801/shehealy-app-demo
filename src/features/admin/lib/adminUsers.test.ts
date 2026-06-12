import assert from 'node:assert/strict';
import test from 'node:test';

import { normalizeAdminUserRoleFilter } from './adminUsers.ts';

test('normalizeAdminUserRoleFilter accepts the admin role', () => {
  assert.equal(normalizeAdminUserRoleFilter('admin'), 'admin');
});

test('normalizeAdminUserRoleFilter uses healer and healie roles', () => {
  assert.equal(normalizeAdminUserRoleFilter('healie'), 'healie');
  assert.equal(normalizeAdminUserRoleFilter('healer'), 'healer');
});

test('normalizeAdminUserRoleFilter maps legacy role values forward', () => {
  assert.equal(normalizeAdminUserRoleFilter('patient'), 'healie');
  assert.equal(normalizeAdminUserRoleFilter('doctor'), 'healer');
});

test('normalizeAdminUserRoleFilter falls back to all for unknown roles', () => {
  assert.equal(normalizeAdminUserRoleFilter('staff'), 'all');
});
