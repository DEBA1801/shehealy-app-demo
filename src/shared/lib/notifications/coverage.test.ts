import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';

function readSource(relativePath: string): string {
  return readFileSync(join(process.cwd(), relativePath), 'utf8');
}

test('healie cancellation request queues a healer email and admin decline queues a healie email', () => {
  const notificationsSource = readSource('src/shared/lib/notifications/index.ts');
  const adminAppointmentsSource = readSource('src/features/admin/lib/adminAppointmentsData.ts');

  assert.match(
    notificationsSource,
    /export async function queueHealerHealieCancellationRequestedNotification[\s\S]*templateKey: 'healie_cancellation_requested'/
  );
  assert.match(
    notificationsSource,
    /export async function queueAppointmentCancellationRequestDeclinedNotification[\s\S]*templateKey: 'appointment_cancellation_request_declined'/
  );
  assert.match(
    adminAppointmentsSource,
    /queueAppointmentCancellationRequestDeclinedNotification/
  );
  assert.match(
    notificationsSource,
    /export async function queueHealerPayoutProcessedNotification[\s\S]*persistUserNotificationEvent\({[\s\S]*key: 'healer_payout_processed'/
  );
  assert.match(
    notificationsSource,
    /export async function queueHealerPayoutProcessedNotification[\s\S]*templateKey: 'healer_payout_processed'/
  );
});

test('email inventory documentation covers auth ownership and active template keys', () => {
  const inventorySource = readSource('docs/email-template-inventory.md');
  const authAuditSource = readSource('docs/auth-email-audit.md');

  assert.match(inventorySource, /healie_cancellation_requested/);
  assert.match(inventorySource, /appointment_cancellation_request_declined/);
  assert.match(inventorySource, /healer_review_required/);
  assert.match(authAuditSource, /Supabase/);
  assert.match(authAuditSource, /email OTP/i);
  assert.match(authAuditSource, /public auth is email OTP only/i);
  assert.doesNotMatch(authAuditSource, /reset-password/i);
});
