import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';

function readAdminCasesMigrationSql(): string {
  const migrationsDir = join(process.cwd(), 'supabase/migrations');

  return readdirSync(migrationsDir)
    .filter((filename) => filename.endsWith('.sql'))
    .map((filename) => readFileSync(join(migrationsDir, filename), 'utf8'))
    .filter((sql) => sql.includes('admin_cases'))
    .join('\n')
    .replace(/\s+/g, ' ')
    .toLowerCase();
}

test('admin cases migrations preserve the doctor review upsert constraint', () => {
  const sql = readAdminCasesMigrationSql();

  assert.match(sql, /admin_cases/);
  assert.match(sql, /queue_type, entity_type, entity_id/);
  assert.match(sql, /create unique index admin_cases_queue_entity_unique_idx/);
  assert.match(sql, /add column if not exists case_type text/);
  assert.match(sql, /update public\.admin_cases set case_type = queue_type where case_type is null/);
  assert.match(sql, /alter column case_type set not null/);
  assert.match(sql, /add column if not exists subject_type text/);
  assert.match(sql, /update public\.admin_cases set subject_type = entity_type where subject_type is null/);
  assert.match(sql, /alter column subject_type set not null/);
  assert.match(sql, /add column if not exists subject_id uuid/);
  assert.match(sql, /update public\.admin_cases set subject_id = entity_id where subject_id is null/);
  assert.match(sql, /alter column subject_id set not null/);
});
