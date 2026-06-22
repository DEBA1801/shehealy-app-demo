import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const migrationPath =
  'supabase/migrations/20260622120000_harden_donations_and_add_rate_limits.sql';

test('donation hardening migration removes public donation access', () => {
  const sql = readFileSync(migrationPath, 'utf8');

  assert.match(sql, /drop policy if exists "Allow public read access to completed donations"/i);
  assert.match(sql, /drop policy if exists "Allow public insert to donations"/i);
  assert.match(sql, /revoke all on table public\.donations from anon, authenticated/i);
  assert.match(
    sql,
    /grant select, insert, update, delete on table public\.donations to service_role/i,
  );
});

test('donation hardening migration adds lifecycle and payment uniqueness fields', () => {
  const sql = readFileSync(migrationPath, 'utf8');

  assert.match(sql, /completed_at timestamptz/i);
  assert.match(sql, /failed_at timestamptz/i);
  assert.match(sql, /verified_amount bigint/i);
  assert.match(sql, /verified_currency text/i);
  assert.match(sql, /confirmed_by uuid/i);
  assert.match(sql, /manual_reference text/i);
  assert.match(sql, /unique[\s\S]*razorpay_order_id/i);
  assert.match(sql, /unique[\s\S]*razorpay_payment_id/i);
});
