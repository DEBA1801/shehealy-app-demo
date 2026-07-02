import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';

function readSource(relativePath: string): string {
  return readFileSync(join(process.cwd(), relativePath), 'utf8');
}

test('healer email queueing has a temporary delivery kill switch', () => {
  const notificationsSource = readSource('src/shared/lib/notifications/index.ts');
  const guardIndex = notificationsSource.indexOf('isHealerEmailDeliveryDisabled');
  const insertIndex = notificationsSource.indexOf(".from('email_notifications')");

  assert.ok(guardIndex > -1);
  assert.ok(insertIndex > -1);
  assert.ok(guardIndex < insertIndex);
  assert.match(notificationsSource, /input\.recipientRole === 'healer'/);
  assert.match(notificationsSource, /delivery disabled for healer accounts/i);
});
