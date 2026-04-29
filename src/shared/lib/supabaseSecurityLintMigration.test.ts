import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';

function readSecurityLintMigrationSql(): string {
  const migrationsDir = join(process.cwd(), 'supabase/migrations');

  return readdirSync(migrationsDir)
    .filter((filename) => filename.endsWith('.sql'))
    .filter((filename) => filename.includes('fix_supabase_security_lints'))
    .map((filename) => readFileSync(join(migrationsDir, filename), 'utf8'))
    .join('\n')
    .replace(/\s+/g, ' ')
    .toLowerCase();
}

test('supabase security lint migration pins trigger function search paths', () => {
  const sql = readSecurityLintMigrationSql();

  assert.match(
    sql,
    /alter function public\.set_updated_at\(\) set search_path = public;/
  );
  assert.match(
    sql,
    /alter function public\.prevent_appointment_cancellation_request_event_mutation\(\) set search_path = public;/
  );
});

test('supabase security lint migration moves public extensions to the extensions schema', () => {
  const sql = readSecurityLintMigrationSql();

  assert.match(sql, /create schema if not exists extensions;/);
  assert.match(sql, /alter extension citext set schema extensions;/);
  assert.match(sql, /alter extension btree_gist set schema extensions;/);
});

test('supabase security lint migration removes public rpc execution from service-only functions', () => {
  const sql = readSecurityLintMigrationSql();

  assert.match(sql, /record_route_monitoring_event/);
  assert.match(sql, /sync_user_directory_from_auth_user/);
  assert.match(sql, /validate_appointment_slot/);
  assert.match(
    sql,
    /revoke execute on function %s from public/
  );
  assert.match(
    sql,
    /revoke execute on function %s from anon/
  );
  assert.match(
    sql,
    /revoke execute on function %s from authenticated/
  );
  assert.match(
    sql,
    /grant execute on function %s to service_role/
  );
});

test('supabase security lint migration keeps authenticated access for possible rls helpers', () => {
  const sql = readSecurityLintMigrationSql();

  assert.match(sql, /can_access_patient/);
  assert.match(sql, /current_user_has_role/);
  assert.match(sql, /current_user_is_admin/);
  assert.match(
    sql,
    /grant execute on function %s to authenticated/
  );
});
