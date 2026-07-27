import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';

function readUserNotificationsMigrationSql(): string {
  const migrationsDir = join(process.cwd(), 'supabase/migrations');

  return readdirSync(migrationsDir)
    .filter((filename) => filename.endsWith('.sql'))
    .map((filename) => readFileSync(join(migrationsDir, filename), 'utf8'))
    .filter((sql) => sql.includes('user_notifications'))
    .join('\n')
    .replace(/\s+/g, ' ')
    .toLowerCase();
}

test('user notifications migrations support admin recipients and realtime publication', () => {
  const sql = readUserNotificationsMigrationSql();

  assert.match(sql, /recipient_role/);
  assert.match(sql, /recipient_role in \('healie', 'healer', 'admin'\)/);
  assert.match(sql, /user_notifications/);
  assert.match(sql, /realtime_tables text\[\]/);
  assert.match(sql, /recipient_user_id, notification_key/);
  assert.match(sql, /create unique index user_notifications_recipient_notification_key_idx/);
  assert.match(sql, /user_notifications_recipient_role_created_idx/);
  assert.match(sql, /recipient_user_id, recipient_role, created_at desc, id desc/);
});
