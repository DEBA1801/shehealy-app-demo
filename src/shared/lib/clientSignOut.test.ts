import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';

test('global sign-out clears cached client and admin auth state', () => {
  const source = readFileSync(
    join(process.cwd(), 'src/shared/lib/clientSignOut.ts'),
    'utf8',
  );

  assert.match(source, /clearClientSessionCache\(\)/);
  assert.match(source, /clearRememberedAdminSession\(\)/);
  assert.match(source, /supabase\.auth\.signOut\(\{ scope: 'global' \}\)/);
});
