import test from 'node:test';
import assert from 'node:assert/strict';

import {
  getAdminPortalRedirectTarget,
  isAdminUser,
} from './adminServerSession.ts';

function buildUser(input: {
  email?: string | null;
  role?: string | null;
  appRole?: string | null;
}) {
  return {
    email: input.email ?? null,
    app_metadata: input.appRole ? { role: input.appRole } : {},
    user_metadata: input.role ? { role: input.role } : {},
  };
}

test('admin routes redirect missing sessions to admin login', () => {
  assert.equal(
    getAdminPortalRedirectTarget({
      nextPath: '/admin',
      authenticated: false,
      hasAdminAccess: false,
    }),
    '/admin/login?next=%2Fadmin'
  );
});

test('admin routes redirect non-admin sessions to admin login', () => {
  assert.equal(
    getAdminPortalRedirectTarget({
      nextPath: '/admin?workspace=healies',
      authenticated: true,
      hasAdminAccess: false,
    }),
    '/admin/login?next=%2Fadmin%3Fworkspace%3Dhealies'
  );
});

test('admin routes allow authenticated admin sessions through', () => {
  assert.equal(
    getAdminPortalRedirectTarget({
      nextPath: '/admin?workspace=healers',
      authenticated: true,
      hasAdminAccess: true,
    }),
    null
  );
});

test('isAdminUser accepts server-controlled admin role', () => {
  assert.equal(isAdminUser(buildUser({ appRole: 'admin' })), true);
});

test('isAdminUser rejects user-editable admin role', () => {
  assert.equal(isAdminUser(buildUser({ role: 'admin' })), false);
});

test('isAdminUser accepts configured admin emails case-insensitively', () => {
  const originalEmails = process.env.SHEHEALY_ADMIN_EMAILS;
  process.env.SHEHEALY_ADMIN_EMAILS = 'ops@shehealy.com, Founder@SheHealy.com';

  try {
    assert.equal(
      isAdminUser(buildUser({ email: 'founder@shehealy.com' })),
      true
    );
  } finally {
    process.env.SHEHEALY_ADMIN_EMAILS = originalEmails;
  }
});

test('isAdminUser rejects non-admin users', () => {
  const originalEmails = process.env.SHEHEALY_ADMIN_EMAILS;
  process.env.SHEHEALY_ADMIN_EMAILS = 'ops@shehealy.com';

  try {
    assert.equal(
      isAdminUser(buildUser({ email: 'healie@example.com', role: 'healie' })),
      false
    );
  } finally {
    process.env.SHEHEALY_ADMIN_EMAILS = originalEmails;
  }
});
