import assert from 'node:assert/strict';
import test from 'node:test';

import {
  buildUserDirectorySelectColumns,
  isUserDirectoryMissingAccountTypeColumnError,
  isUserDirectoryMissingRoleColumnError,
  serializeUserDirectoryBackfillEntry,
} from './userDirectorySchema.ts';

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
        email: 'patient@example.com',
        full_name: 'Patient Example',
        role: 'patient',
        account_type: 'patient',
      },
      {
        includeAccountTypeColumn: true,
        includeRoleColumn: false,
      }
    ),
    {
      user_id: 'user-id',
      email: 'patient@example.com',
      full_name: 'Patient Example',
      account_type: 'patient',
    }
  );
});

test('user directory backfill payload can omit the account type column', () => {
  assert.deepEqual(
    serializeUserDirectoryBackfillEntry(
      {
        id: 'user-id',
        email: 'doctor@example.com',
        full_name: 'Doctor Example',
        role: 'doctor',
        account_type: 'doctor',
      },
      {
        includeAccountTypeColumn: false,
        includeRoleColumn: false,
      }
    ),
    {
      user_id: 'user-id',
      email: 'doctor@example.com',
      full_name: 'Doctor Example',
    }
  );
});
