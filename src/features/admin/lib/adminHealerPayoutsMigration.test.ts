import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';

function readHealerPayoutMigrationSql(): string {
  const migrationsDir = join(process.cwd(), 'supabase/migrations');

  return readdirSync(migrationsDir)
    .filter((filename) => filename.endsWith('.sql'))
    .filter((filename) => filename.includes('doctor_payout_batches'))
    .map((filename) => readFileSync(join(migrationsDir, filename), 'utf8'))
    .join('\n')
    .replace(/\s+/g, ' ')
    .toLowerCase();
}

test('doctor payout migration creates batch and item tables', () => {
  const sql = readHealerPayoutMigrationSql();

  assert.match(sql, /create table if not exists public\.doctor_payout_batches/);
  assert.match(sql, /create table if not exists public\.doctor_payout_batch_items/);
  assert.match(sql, /status text not null default 'pending_transfer'/);
  assert.match(sql, /check \(status in \('draft', 'pending_transfer', 'paid', 'cancelled'\)\)/);
});

test('doctor payout migration snapshots payout totals and bank details', () => {
  const sql = readHealerPayoutMigrationSql();

  assert.match(sql, /gross_collected_subunits integer not null/);
  assert.match(sql, /service_charge_subunits integer not null/);
  assert.match(sql, /doctor_payout_subunits integer not null/);
  assert.match(sql, /bank_account_number_encrypted text/);
  assert.match(sql, /bank_ifsc_code text/);
});

test('doctor payout migration prevents double payout until items are released', () => {
  const sql = readHealerPayoutMigrationSql();

  assert.match(sql, /released_at timestamptz/);
  assert.match(sql, /create unique index if not exists doctor_payout_batch_items_active_payment_uidx/);
  assert.match(sql, /where released_at is null/);
});

test('doctor payout migration allows payout audit entity logs', () => {
  const sql = readHealerPayoutMigrationSql();

  assert.match(sql, /alter table public\.admin_action_logs/);
  assert.match(sql, /entity_type in \('doctor', 'patient', 'appointment', 'payout'\)/);
});
