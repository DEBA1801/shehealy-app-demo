import assert from 'node:assert/strict';
import test from 'node:test';

import {
  buildUserDirectorySelectColumns,
  isUserDirectoryMissingAccountTypeColumnError,
  isUserDirectoryMissingRoleColumnError,
  serializeUserDirectoryBackfillEntry,
} from './userDirectorySchema.ts';
import { isMissingAuthUserError } from './userDirectoryErrors.ts';

test('user directory select can omit the legacy role column', () => {
  assert.equal(
    buildUserDirectorySelectColumns({
      includeAccountTypeColumn: true,
      includeRoleColumn: false,
    }),
    'user_id, email, full_name, account_type'
  );
});

test('user directory select can omit the account type column', () => {
  assert.equal(
    buildUserDirectorySelectColumns({
      includeAccountTypeColumn: false,
      includeRoleColumn: false,
    }),
    'user_id, email, full_name'
  );
});

test('user directory detects missing legacy role column errors', () => {
  assert.equal(
    isUserDirectoryMissingRoleColumnError({
      message: 'column user_directory.role does not exist',
      details: null,
    }),
    true
  );
});

test('user directory detects missing account type column errors', () => {
  assert.equal(
    isUserDirectoryMissingAccountTypeColumnError({
      message: 'column user_directory.account_type does not exist',
      details: null,
    }),
    true
  );
});

test('user directory backfill payload can omit the legacy role column', () => {
  assert.deepEqual(
    serializeUserDirectoryBackfillEntry(
      {
        id: 'user-id',
        email: 'healie@example.com',
        full_name: 'Healie Example',
        role: 'healie',
        account_type: 'healie',
      },
      {
        includeAccountTypeColumn: true,
        includeRoleColumn: false,
      }
    ),
    {
      user_id: 'user-id',
      email: 'healie@example.com',
      full_name: 'Healie Example',
      account_type: 'healie',
    }
  );
});

test('user directory backfill payload can omit the account type column', () => {
  assert.deepEqual(
    serializeUserDirectoryBackfillEntry(
      {
        id: 'user-id',
        email: 'healer@example.com',
        full_name: 'Healer Example',
        role: 'healer',
        account_type: 'healer',
      },
      {
        includeAccountTypeColumn: false,
        includeRoleColumn: false,
      }
    ),
    {
      user_id: 'user-id',
      email: 'healer@example.com',
      full_name: 'Healer Example',
    }
  );
});

test('isMissingAuthUserError recognizes Supabase missing user responses', () => {
  assert.equal(
    isMissingAuthUserError({ message: 'User not found' }),
    true
  );
});

test('isMissingAuthUserError ignores unrelated auth fallback errors', () => {
  assert.equal(
    isMissingAuthUserError({ message: 'service role key is invalid' }),
    false
  );
});
