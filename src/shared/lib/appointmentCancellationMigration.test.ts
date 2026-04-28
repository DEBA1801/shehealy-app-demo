import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';

function readCancellationMigrationSql(): string {
  const migrationsDir = join(process.cwd(), 'supabase/migrations');

  return readdirSync(migrationsDir)
    .filter((filename) => filename.endsWith('.sql'))
    .map((filename) => readFileSync(join(migrationsDir, filename), 'utf8'))
    .filter((sql) => sql.includes('public.appointment_cancellation_requests'))
    .join('\n')
    .replace(/\s+/g, ' ')
    .toLowerCase();
}

test('appointment cancellation workflow migration creates auditable request tables', () => {
  const sql = readCancellationMigrationSql();

  assert.match(
    sql,
    /create table if not exists public\.appointment_cancellation_requests/
  );
  assert.match(
    sql,
    /create table if not exists public\.appointment_cancellation_request_events/
  );
  assert.match(
    sql,
    /create table if not exists public\.appointment_refund_records/
  );
  assert.match(
    sql,
    /status in \('pending_review', 'approved', 'declined', 'withdrawn'\)/
  );
  assert.match(
    sql,
    /where status = 'pending_review'/
  );
  assert.match(
    sql,
    /refund_status in \('not_required', 'pending', 'initiated', 'completed', 'failed'\)/
  );
});

test('appointment cancellation workflow migration protects admin-only records with RLS and service role grants', () => {
  const sql = readCancellationMigrationSql();

  assert.match(
    sql,
    /grant select, insert, update on table public\.appointment_cancellation_requests to service_role;/
  );
  assert.match(
    sql,
    /grant select, insert on table public\.appointment_cancellation_request_events to service_role;/
  );
  assert.match(
    sql,
    /grant select, insert, update on table public\.appointment_refund_records to service_role;/
  );
  assert.match(
    sql,
    /alter table public\.appointment_cancellation_requests enable row level security;/
  );
  assert.match(
    sql,
    /alter table public\.appointment_cancellation_request_events enable row level security;/
  );
  assert.match(
    sql,
    /alter table public\.appointment_refund_records enable row level security;/
  );
});
