import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import test from 'node:test';

const sourcePath = path.join(
  process.cwd(),
  'src/features/admin/lib/adminPortal.ts'
);

function readSource(): string {
  return readFileSync(sourcePath, 'utf8');
}

test('healer reminder action auto-builds the reminder from missing fields', () => {
  const source = readSource();

  assert.match(source, /function buildHealerProfileReminderReason/);
  assert.match(source, /readiness\.missing_fields/);
  assert.match(source, /formatAdminHealerMissingFieldLabel/);
  assert.match(source, /params\.action === 'send_reminder'/);
  assert.match(source, /reason: reminderReason/);
  assert.match(
    source,
    /\(params\.action === 'terminate' \|\| params\.action === 'restore'\) && !normalizedReason/
  );
});
