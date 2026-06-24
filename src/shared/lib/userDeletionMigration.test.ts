import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';

function readMigration(): string {
  return readFileSync(
    join(
      process.cwd(),
      'supabase/migrations/20260624190000_preserve_history_on_user_delete.sql',
    ),
    'utf8',
  ).toLowerCase();
}

test('user deletion migration detaches appointment history from deleted identity constraints', () => {
  const sql = readMigration();

  assert.match(sql, /drop_fk_for_column/);
  assert.match(sql, /to_regclass\('public\.appointments'\), 'healer_user_id'/);
  assert.match(sql, /to_regclass\('public\.appointments'\), 'healie_user_id'/);
  assert.match(sql, /to_regclass\('public\.appointment_payments'\), 'healer_user_id'/);
  assert.match(sql, /to_regclass\('public\.appointment_cancellation_requests'\), 'healie_user_id'/);
  assert.match(sql, /to_regclass\('public\.consultation_records'\), 'healer_user_id'/);
  assert.match(sql, /to_regclass\('public\.consultation_records'\), 'healie_user_id'/);
  assert.match(sql, /to_regclass\('public\.prescriptions'\), 'healer_user_id'/);
  assert.match(sql, /to_regclass\('public\.prescriptions'\), 'healie_user_id'/);
  assert.match(sql, /to_regclass\('public\.doctor_payout_adjustments'\), 'healer_user_id'/);
  assert.match(
    sql,
    /to_regclass\('public\.doctor_payout_adjustments'\), 'created_by_admin_user_id'/,
  );
  assert.match(sql, /to_regclass\('public\.admin_action_logs'\), 'admin_user_id'/);
  assert.match(sql, /to_regclass\('public\.admin_notes'\), 'admin_user_id'/);
  assert.match(sql, /drop_constraint_if_table_exists/);
  assert.match(sql, /consultation_records_healer_user_id_fkey/);
  assert.match(sql, /consultation_records_healie_user_id_fkey/);
  assert.match(sql, /prescriptions_healer_user_id_fkey/);
  assert.match(sql, /prescriptions_healie_user_id_fkey/);
  assert.match(sql, /healer_payout_adjustments_healer_user_id_fkey/);
  assert.doesNotMatch(sql, /'set null'/);
  assert.doesNotMatch(sql, /drop not null/);
});

test('user deletion migration prevents append-only cancellation events from cascading away', () => {
  const sql = readMigration();

  assert.match(sql, /to_regclass\('public\.appointment_cancellation_request_events'\), 'actor_user_id'/);
  assert.match(sql, /appointment_cancellation_request_events_actor_user_id_fkey/);
  assert.match(sql, /appointment_cancellation_request_events_request_id_fkey/);
  assert.match(sql, /appointment_cancellation_request_events_appointment_id_fkey/);
  assert.match(sql, /'restrict'/);
  assert.doesNotMatch(
    sql,
    /appointment_cancellation_request_events_request_id_fkey[\s\S]*'cascade'/,
  );
});
