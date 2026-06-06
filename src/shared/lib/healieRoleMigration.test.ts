import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';

test('healie schema migration renames patient tables and columns', () => {
  const sql = readFileSync(
    join(
      process.cwd(),
      'supabase/migrations/20260606150000_rename_patient_schema_objects_to_healie.sql',
    ),
    'utf8',
  ).toLowerCase();

  assert.match(sql, /rename to healie_profiles/);
  assert.match(sql, /rename to healie_admin_controls/);
  assert.match(sql, /rename to doctor_healie_care_statuses/);
  assert.match(sql, /rename column patient_user_id to healie_user_id/);
  assert.match(
    sql,
    /table_name = 'healie_admin_controls'[\s\S]*rename column patient_user_id to healie_user_id/,
  );
  assert.match(sql, /patient_admin_controls_pkey/);
  assert.match(sql, /healie_admin_controls_pkey/);
  assert.match(sql, /requested_by_role in \('healie', 'doctor', 'admin'\)/);
  assert.match(sql, /disable trigger appointment_cancellation_request_events_no_update/);
  assert.match(sql, /enable trigger appointment_cancellation_request_events_no_update/);
});
