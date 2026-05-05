import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';

function readDoctorEarningsSplitMigrationSql(): string {
  const migrationsDir = join(process.cwd(), 'supabase/migrations');

  return readdirSync(migrationsDir)
    .filter((filename) => filename.endsWith('.sql'))
    .filter((filename) => filename.includes('doctor_earnings_split'))
    .map((filename) => readFileSync(join(migrationsDir, filename), 'utf8'))
    .join('\n')
    .replace(/\s+/g, ' ')
    .toLowerCase();
}

test('doctor earnings split migration adds payout snapshot columns', () => {
  const sql = readDoctorEarningsSplitMigrationSql();

  assert.match(sql, /alter table public\.appointment_payments/);
  assert.match(sql, /service_charge_rate_bps integer not null default 3000/);
  assert.match(sql, /service_charge_subunits integer/);
  assert.match(sql, /doctor_share_subunits integer/);
  assert.match(sql, /earnings_split_calculated_at timestamptz/);
});

test('doctor earnings split migration backfills captured payment snapshots', () => {
  const sql = readDoctorEarningsSplitMigrationSql();

  assert.match(sql, /where status = 'captured'/);
  assert.match(sql, /round\(amount_subunits \* 0\.3\)/);
  assert.match(sql, /amount_subunits - round\(amount_subunits \* 0\.3\)/);
});
