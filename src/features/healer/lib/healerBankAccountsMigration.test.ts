import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';

function readHealerBankAccountMigrationSql(): string {
  const migrationsDir = join(process.cwd(), 'supabase/migrations');

  return readdirSync(migrationsDir)
    .filter((filename) => filename.endsWith('.sql'))
    .filter((filename) => filename.includes('healer_bank_accounts'))
    .map((filename) => readFileSync(join(migrationsDir, filename), 'utf8'))
    .join('\n')
    .replace(/\s+/g, ' ')
    .toLowerCase();
}

test('healer bank account migration supports multiple accounts with a primary account', () => {
  const sql = readHealerBankAccountMigrationSql();

  assert.match(sql, /add column if not exists id uuid/);
  assert.match(sql, /add column if not exists is_primary boolean not null default false/);
  assert.match(sql, /create unique index if not exists healer_bank_accounts_primary_uidx/);
  assert.match(sql, /where is_primary is true/);
});

test('healer bank account migration allows healers to delete their own bank accounts', () => {
  const sql = readHealerBankAccountMigrationSql();

  assert.match(sql, /grant select, insert, update, delete on table public\.healer_bank_accounts to authenticated/);
  assert.match(sql, /create policy "healers can delete their own bank account"/);
});
