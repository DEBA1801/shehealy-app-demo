import test from 'node:test';
import assert from 'node:assert/strict';

import {
  getAuthAccountType,
  getAuthMetadataRole,
  canUseHealerAccount,
  canUseHealieAccount,
} from './authAccountType.ts';

test('metadata role is the account type source of truth', () => {
  assert.equal(
    getAuthAccountType({
      email: 'healer@example.com',
      user_metadata: { role: 'healer' },
    }),
    'healer'
  );
  assert.equal(
    getAuthAccountType({
      email: 'healie@example.com',
      user_metadata: { role: 'healie' },
    }),
    'healie'
  );
  assert.equal(
    getAuthAccountType({
      email: 'healie@example.com',
      user_metadata: { role: 'healie' },
    }),
    'healie'
  );
  assert.equal(
    getAuthAccountType({
      email: 'admin@example.com',
      app_metadata: { role: 'admin' },
      user_metadata: {},
    }),
    'admin'
  );
});

test('user-editable metadata cannot grant admin access', () => {
  assert.equal(
    getAuthAccountType({
      email: 'not-an-admin@example.com',
      user_metadata: { role: 'admin' },
    }),
    null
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
        user_metadata: { role: 'healie' },
      }),
      'admin'
    );
  } finally {
    process.env.SHEHEALY_ADMIN_EMAILS = previousAdminEmails;
  }
});

test('invalid or missing metadata role is not treated as an account type', () => {
  assert.equal(getAuthMetadataRole({ user_metadata: { role: 'healie' } }), 'healie');
  assert.equal(getAuthMetadataRole({ user_metadata: { role: 'healie' } }), 'healie');
  assert.equal(getAuthMetadataRole({ user_metadata: { role: 'therapist' } }), null);
  assert.equal(getAuthMetadataRole({ user_metadata: {} }), null);
});

test('healer and healie account gates reject other account types', () => {
  assert.equal(canUseHealieAccount('healie'), true);
  assert.equal(canUseHealieAccount('healie'), true);
  assert.equal(canUseHealieAccount(null), true);
  assert.equal(canUseHealieAccount('healer'), false);
  assert.equal(canUseHealieAccount('healer'), false);
  assert.equal(canUseHealieAccount('admin'), false);

  assert.equal(canUseHealerAccount('healer'), true);
  assert.equal(canUseHealerAccount('healer'), true);
  assert.equal(canUseHealerAccount(null), false);
  assert.equal(canUseHealerAccount('healie'), false);
  assert.equal(canUseHealerAccount('healie'), false);
  assert.equal(canUseHealerAccount('admin'), false);
});
