import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';

function readDoctorBankAccountMigrationSql(): string {
  const migrationsDir = join(process.cwd(), 'supabase/migrations');

  return readdirSync(migrationsDir)
    .filter((filename) => filename.endsWith('.sql'))
    .filter((filename) => filename.includes('doctor_bank_accounts'))
    .map((filename) => readFileSync(join(migrationsDir, filename), 'utf8'))
    .join('\n')
    .replace(/\s+/g, ' ')
    .toLowerCase();
}

test('doctor bank account migration supports multiple accounts with a primary account', () => {
  const sql = readDoctorBankAccountMigrationSql();

  assert.match(sql, /add column if not exists id uuid/);
  assert.match(sql, /add column if not exists is_primary boolean not null default false/);
  assert.match(sql, /create unique index if not exists doctor_bank_accounts_primary_uidx/);
  assert.match(sql, /where is_primary is true/);
});

test('doctor bank account migration allows doctors to delete their own bank accounts', () => {
  const sql = readDoctorBankAccountMigrationSql();

  assert.match(sql, /grant select, insert, update, delete on table public\.doctor_bank_accounts to authenticated/);
  assert.match(sql, /create policy "doctors can delete their own bank account"/);
});
