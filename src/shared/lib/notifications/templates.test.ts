import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';

function readSource(relativePath: string): string {
  return readFileSync(join(process.cwd(), relativePath), 'utf8');
}

const ACTIVE_TEMPLATE_KEYS = [
  'healer_review_submitted',
  'healer_review_approved',
  'healer_profile_reminder',
  'healer_review_changes_requested',
  'healer_access_restored',
  'healer_access_terminated',
  'healer_review_required',
  'appointment_requested',
  'healer_appointment_requested',
  'appointment_status_changed',
  'healer_appointment_status_changed',
  'appointment_rescheduled',
  'appointment_refund_initiated',
  'appointment_reminder',
  'consultation_note_available',
  'healie_prescription_pdf',
  'follow_up_reminder',
  'healer_payout_processed',
  'healie_cancellation_requested',
  'appointment_cancellation_request_declined',
  'urgent_healie_case_opened',
  'appointment_exception_opened',
  'eiva_subscription_started',
  'eiva_subscription_cancelled',
  'eiva_subscription_rejoined',
  'eiva_payment_pending',
  'eiva_payment_halted',
  'eiva_payment_recovered',
  'admin_invitation',
  'contact_inquiry_submitted',
] as const;

test('active email templates are defined, rendered, and previewed', () => {
  const typesSource = readSource('src/shared/lib/notifications/types.ts');
  const templatesSource = readSource('src/shared/lib/notifications/templates.tsx');
  const notificationIndexSource = readSource('src/shared/lib/notifications/index.ts');

  for (const key of ACTIVE_TEMPLATE_KEYS) {
    assert.match(typesSource, new RegExp(`'${key}'`));
    assert.match(templatesSource, new RegExp(`case '${key}'`));
    assert.match(notificationIndexSource, new RegExp(`templateKey: '${key}'`));
  }
});

test('cancellation request email templates include the expected payload fields', () => {
  const typesSource = readSource('src/shared/lib/notifications/types.ts');
  const templatesSource = readSource('src/shared/lib/notifications/templates.tsx');

  assert.match(typesSource, /healie_cancellation_requested:\s*\{/);
  assert.match(typesSource, /appointment_cancellation_request_declined:\s*\{/);
  assert.match(templatesSource, /case 'healie_cancellation_requested'/);
  assert.match(templatesSource, /case 'appointment_cancellation_request_declined'/);
  assert.match(templatesSource, /healie_name/);
  assert.match(templatesSource, /consultation_mode/);
  assert.match(templatesSource, /reason/);
});

test('dormant healer review rejected email template is removed from the email system', () => {
  const typesSource = readSource('src/shared/lib/notifications/types.ts');
  const templatesSource = readSource('src/shared/lib/notifications/templates.tsx');
  const notificationIndexSource = readSource('src/shared/lib/notifications/index.ts');

  assert.doesNotMatch(typesSource, /'healer_review_rejected'/);
  assert.doesNotMatch(templatesSource, /case 'healer_review_rejected'/);
  assert.doesNotMatch(notificationIndexSource, /healer_review_rejected/);
});

test('healer profile reminder email template includes reminder-specific payload fields', () => {
  const typesSource = readSource('src/shared/lib/notifications/types.ts');
  const templatesSource = readSource('src/shared/lib/notifications/templates.tsx');

  assert.match(typesSource, /healer_profile_reminder:\s*\{/);
  assert.match(typesSource, /reminder_message:\s*string;/);
  assert.match(typesSource, /healer_onboarding_url:\s*string;/);
  assert.match(templatesSource, /case 'healer_profile_reminder'/);
  assert.match(templatesSource, /reminder_message/);
  assert.match(templatesSource, /healer_onboarding_url/);
});

test('email layout uses client-safe table cell padding', () => {
  const templatesSource = readSource('src/shared/lib/notifications/templates.tsx');

  assert.match(templatesSource, /<Column style=\{canvasCellStyle\}>/);
  assert.match(templatesSource, /adminHeroContentStyle/);
  assert.match(templatesSource, /<Column style=\{contentCellStyle\}>/);
  assert.match(templatesSource, /<Column style=\{cardContentStyle\}>/);
  assert.match(templatesSource, /<Column style=\{actionReminderContentStyle\}>/);
  assert.match(templatesSource, /<Column style=\{footerCellStyle\}>/);
});
