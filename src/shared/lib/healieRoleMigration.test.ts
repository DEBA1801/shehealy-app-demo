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

test('doctor schema migration renames doctor tables and columns to healer names with shims', () => {
  const sql = readFileSync(
    join(
      process.cwd(),
      'supabase/migrations/20260610120000_rename_doctor_domain_to_healer.sql',
    ),
    'utf8',
  ).toLowerCase();

  assert.match(sql, /table_name = 'doctor_profiles'/);
  assert.match(sql, /table_name = 'healer_profiles'/);
  assert.match(sql, /execute 'alter table public\.doctor_profiles rename to healer_profiles'/);
  assert.match(sql, /rename column doctor_user_id to healer_user_id/);
  assert.match(sql, /indexname = 'appointments_doctor_user_id_idx'/);
  assert.match(sql, /indexname = 'appointments_healer_user_id_idx'/);
  assert.match(sql, /execute 'alter index public\.appointments_doctor_user_id_idx rename to appointments_healer_user_id_idx'/);
  assert.match(sql, /create or replace view public\.doctor_profiles as/);
  assert.match(sql, /from public\.healer_profiles/);
  assert.match(sql, /'healer-profile-photos'/);
  assert.match(sql, /policyname = 'healers can upload their own profile photos'/);
  assert.match(sql, /\(storage\.foldername\(name\)\)\[1\] = 'healer'/);
});

test('healer photo helper can read legacy doctor profile photos', () => {
  const source = readFileSync(
    join(process.cwd(), 'src/features/healer/lib/healerPhotos.ts'),
    'utf8',
  );

  assert.match(source, /HEALER_PROFILE_PHOTO_BUCKET = 'healer-profile-photos'/);
  assert.match(source, /LEGACY_DOCTOR_PROFILE_PHOTO_BUCKET = 'doctor-profile-photos'/);
  assert.match(source, /photoPath\.startsWith\('doctor\/'\)/);
  assert.ok(source.includes("photoPath.replace(/^doctor\\//, 'healer/')"));
  assert.ok(source.includes("photoPath.replace(/^healer\\//, 'doctor/')"));
});
