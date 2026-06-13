import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';

test('healie schema migration renames healie tables and columns', () => {
  const sql = readFileSync(
    join(
      process.cwd(),
      'supabase/migrations/20260606150000_rename_healie_schema_objects_to_healie.sql',
    ),
    'utf8',
  ).toLowerCase();

  assert.match(sql, /rename to healie_profiles/);
  assert.match(sql, /rename to healie_admin_controls/);
  assert.match(sql, /rename to healer_healie_care_statuses/);
  assert.match(sql, /rename column healie_user_id to healie_user_id/);
  assert.match(
    sql,
    /table_name = 'healie_admin_controls'[\s\S]*rename column healie_user_id to healie_user_id/,
  );
  assert.match(sql, /healie_admin_controls_pkey/);
  assert.match(sql, /healie_admin_controls_pkey/);
  assert.match(sql, /requested_by_role in \('healie', 'healer', 'admin'\)/);
  assert.match(sql, /disable trigger appointment_cancellation_request_events_no_update/);
  assert.match(sql, /enable trigger appointment_cancellation_request_events_no_update/);
});

test('healer schema migration renames healer tables and columns to healer names with shims', () => {
  const sql = readFileSync(
    join(
      process.cwd(),
      'supabase/migrations/20260610120000_rename_healer_domain_to_healer.sql',
    ),
    'utf8',
  ).toLowerCase();

  assert.match(sql, /table_name = 'healer_profiles'/);
  assert.match(sql, /table_name = 'healer_profiles'/);
  assert.match(sql, /execute 'alter table public\.healer_profiles rename to healer_profiles'/);
  assert.match(sql, /rename column healer_user_id to healer_user_id/);
  assert.match(sql, /indexname = 'appointments_healer_user_id_idx'/);
  assert.match(sql, /indexname = 'appointments_healer_user_id_idx'/);
  assert.match(sql, /execute 'alter index public\.appointments_healer_user_id_idx rename to appointments_healer_user_id_idx'/);
  assert.match(sql, /create or replace view public\.healer_profiles as/);
  assert.match(sql, /from public\.healer_profiles/);
  assert.match(sql, /'healer-profile-photos'/);
  assert.match(sql, /policyname = 'healers can upload their own profile photos'/);
  assert.match(sql, /\(storage\.foldername\(name\)\)\[1\] = 'healer'/);
});

test('healer photo helper uses canonical healer profile photo storage', () => {
  const source = readFileSync(
    join(process.cwd(), 'src/features/healer/lib/healerPhotos.ts'),
    'utf8',
  );

  assert.match(source, /HEALER_PROFILE_PHOTO_BUCKET = 'healer-profile-photos'/);
  assert.doesNotMatch(source, /FALLBACK_BUCKET/);
  assert.match(source, /\.from\(HEALER_PROFILE_PHOTO_BUCKET\)/);
});

test('complete terminology cutover removes auth profile trigger before user metadata updates', () => {
  const sql = readFileSync(
    join(
      process.cwd(),
      'supabase/migrations/20260612120000_complete_healer_healie_terminology_cutover.sql',
    ),
    'utf8',
  ).toLowerCase();
  const triggerRemovalIndex = sql.indexOf('drop trigger if exists %i on %i.%i');
  const functionRemovalIndex = sql.indexOf('drop function if exists public.sync_auth_user_profile()');
  const authUsersUpdateIndex = sql.indexOf('update auth.users');

  assert.ok(triggerRemovalIndex >= 0);
  assert.ok(functionRemovalIndex > triggerRemovalIndex);
  assert.ok(authUsersUpdateIndex > functionRemovalIndex);
  assert.match(sql, /trigger_function\.proname = 'sync_auth_user_profile'/);
  assert.doesNotMatch(sql, /insert into public\.healie_profiles \(user_id\)/);
  assert.doesNotMatch(sql, /insert into public\.healer_profiles \(user_id\)/);
});

test('complete terminology cutover replaces role checks before data rewrites', () => {
  const sql = readFileSync(
    join(
      process.cwd(),
      'supabase/migrations/20260612120000_complete_healer_healie_terminology_cutover.sql',
    ),
    'utf8',
  ).toLowerCase();
  const roleCheckIndex = sql.indexOf('user_notifications_recipient_role_check');
  const notificationUpdateIndex = sql.indexOf('update public.user_notifications');
  const validationIndex = sql.lastIndexOf('validate constraint %i');

  assert.ok(roleCheckIndex >= 0);
  assert.ok(notificationUpdateIndex > roleCheckIndex);
  assert.ok(validationIndex > notificationUpdateIndex);
  assert.match(sql, /recipient_role in \(''healie'', ''healer'', ''admin''\)/);
  assert.match(sql, /admin_cases_case_type_check/);
  assert.match(sql, /event_type in \(''request_created''/);
  assert.match(sql, /''healie_ops''/);
  assert.match(sql, /update public\.admin_cases[\s\S]*entity_type = case[\s\S]*subject_type = case[\s\S]*queue_type = case[\s\S]*case_type = case/);
  assert.match(sql, /add constraint %i check \(%s\) not valid/);
  assert.match(sql, /check_pair\[4\]/);
});

test('complete terminology cutover scrubs persisted notification and email payload text', () => {
  const sql = readFileSync(
    join(
      process.cwd(),
      'supabase/migrations/20260612120000_complete_healer_healie_terminology_cutover.sql',
    ),
    'utf8',
  ).toLowerCase();

  assert.match(sql, /notification_key = replace/);
  assert.match(sql, /href = replace/);
  assert.match(sql, /metadata = replace/);
  assert.match(sql, /template_key = replace/);
  assert.match(sql, /payload = replace/);
  assert.match(sql, /idempotency_key = replace/);
  assert.match(sql, /event_type = case/);
  assert.match(sql, /healer_notified/);
  assert.match(sql, /healie_notified/);
});

test('complete terminology cutover leaves storage moves to the Storage API script', () => {
  const sql = readFileSync(
    join(
      process.cwd(),
      'supabase/migrations/20260612120000_complete_healer_healie_terminology_cutover.sql',
    ),
    'utf8',
  ).toLowerCase();
  const script = readFileSync(
    join(process.cwd(), 'scripts/complete-healer-healie-storage-cutover.mjs'),
    'utf8',
  ).toLowerCase();

  assert.doesNotMatch(sql, /update storage\.objects/);
  assert.doesNotMatch(sql, /delete from storage\.buckets/);
  assert.doesNotMatch(sql, /update storage\.buckets[\s\S]*set[\s\S]*id = 'healer-profile-photos'/);
  assert.match(script, /createbucket/);
  assert.match(script, /\.download\(/);
  assert.match(script, /\.upload\(/);
  assert.match(script, /\.remove\(/);
  assert.match(script, /deletebucket/);
});
