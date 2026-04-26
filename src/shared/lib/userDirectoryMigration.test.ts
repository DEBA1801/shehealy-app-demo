import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';

function readUserDirectoryMigrationSql(): string {
  const migrationsDir = join(process.cwd(), 'supabase/migrations');

  return readdirSync(migrationsDir)
    .filter((filename) => filename.endsWith('.sql'))
    .map((filename) => readFileSync(join(migrationsDir, filename), 'utf8'))
    .filter((sql) => sql.includes('public.user_directory'))
    .join('\n')
    .replace(/\s+/g, ' ')
    .toLowerCase();
}

test('user directory grants the server service role read and backfill access', () => {
  assert.match(
    readUserDirectoryMigrationSql(),
    /grant select, insert, update on table public\.user_directory to service_role;/
  );
});
