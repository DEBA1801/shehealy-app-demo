import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';

function readSource(relativePath: string): string {
  return readFileSync(join(process.cwd(), relativePath), 'utf8');
}

test('admin-created healer profiles seed a non-null draft fee', () => {
  const source = readSource('src/features/admin/lib/adminUsersData.ts');

  assert.match(source, /fee_amount:\s*0/);
  assert.doesNotMatch(source, /fee_amount:\s*null/);
});
