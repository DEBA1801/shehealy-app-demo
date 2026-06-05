import assert from 'node:assert/strict';
import test from 'node:test';

import { normalizeAdminUserRoleFilter } from './adminUsers.ts';

test('normalizeAdminUserRoleFilter accepts the admin role', () => {
  assert.equal(normalizeAdminUserRoleFilter('admin'), 'admin');
});

test('normalizeAdminUserRoleFilter falls back to all for unknown roles', () => {
  assert.equal(normalizeAdminUserRoleFilter('staff'), 'all');
});
