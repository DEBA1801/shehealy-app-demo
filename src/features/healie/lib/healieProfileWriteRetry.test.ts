import assert from 'node:assert/strict';
import test from 'node:test';

import {
  isHealieProfileAuthUserForeignKeyError,
  retryHealieProfileWriteAfterAuthUserRace,
} from './healieProfileWriteRetry.ts';

test('detects healie profile auth-user foreign key errors', () => {
  assert.equal(
    isHealieProfileAuthUserForeignKeyError({
      message:
        'insert or update on table "healie_profiles" violates foreign key constraint "healie_profiles_user_id_fkey"',
      details: 'Key (user_id)=(user-1) is not present in table "users".',
    }),
    true,
  );

  assert.equal(
    isHealieProfileAuthUserForeignKeyError({
      message: 'duplicate key value violates unique constraint',
    }),
    false,
  );
});

test('retries healie profile writes after the auth user FK race', async () => {
  let attempts = 0;
  const slept: number[] = [];

  const result = await retryHealieProfileWriteAfterAuthUserRace({
    delaysMs: [10, 20],
    sleep: async (delayMs) => {
      slept.push(delayMs);
    },
    write: async () => {
      attempts += 1;

      if (attempts === 1) {
        return {
          data: null,
          error: {
            message:
              'insert or update on table "healie_profiles" violates foreign key constraint "healie_profiles_user_id_fkey"',
          },
        };
      }

      return {
        data: { user_id: 'user-1' },
        error: null,
      };
    },
  });

  assert.deepEqual(result, {
    data: { user_id: 'user-1' },
    error: null,
  });
  assert.equal(attempts, 2);
  assert.deepEqual(slept, [10]);
});

test('does not retry unrelated healie profile write errors', async () => {
  let attempts = 0;

  const result = await retryHealieProfileWriteAfterAuthUserRace({
    delaysMs: [10, 20],
    sleep: async () => {
      throw new Error('sleep should not be called');
    },
    write: async () => {
      attempts += 1;

      return {
        data: null,
        error: { message: 'permission denied for table healie_profiles' },
      };
    },
  });

  assert.deepEqual(result, {
    data: null,
    error: { message: 'permission denied for table healie_profiles' },
  });
  assert.equal(attempts, 1);
});
