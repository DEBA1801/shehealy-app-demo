import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';

function readSource(relativePath: string): string {
  return readFileSync(join(process.cwd(), relativePath), 'utf8');
}

const ACTIVE_TEMPLATE_KEYS = [
  'doctor_review_submitted',
  'doctor_review_approved',
  'doctor_profile_reminder',
  'doctor_review_changes_requested',
  'doctor_access_restored',
  'doctor_access_terminated',
  'doctor_review_required',
  'appointment_requested',
  'doctor_appointment_requested',
  'appointment_status_changed',
  'doctor_appointment_status_changed',
  'appointment_rescheduled',
  'appointment_refund_initiated',
  'appointment_reminder',
  'consultation_note_available',
  'patient_prescription_pdf',
  'follow_up_reminder',
  'doctor_payout_processed',
  'patient_cancellation_requested',
  'appointment_cancellation_request_declined',
  'urgent_patient_case_opened',
  'appointment_exception_opened',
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

  assert.match(typesSource, /patient_cancellation_requested:\s*\{/);
  assert.match(typesSource, /appointment_cancellation_request_declined:\s*\{/);
  assert.match(templatesSource, /case 'patient_cancellation_requested'/);
  assert.match(templatesSource, /case 'appointment_cancellation_request_declined'/);
  assert.match(templatesSource, /patient_name/);
  assert.match(templatesSource, /consultation_mode/);
  assert.match(templatesSource, /reason/);
});

test('dormant doctor review rejected email template is removed from the email system', () => {
  const typesSource = readSource('src/shared/lib/notifications/types.ts');
  const templatesSource = readSource('src/shared/lib/notifications/templates.tsx');
  const notificationIndexSource = readSource('src/shared/lib/notifications/index.ts');

  assert.doesNotMatch(typesSource, /'doctor_review_rejected'/);
  assert.doesNotMatch(templatesSource, /case 'doctor_review_rejected'/);
  assert.doesNotMatch(notificationIndexSource, /doctor_review_rejected/);
});

test('doctor profile reminder email template includes reminder-specific payload fields', () => {
  const typesSource = readSource('src/shared/lib/notifications/types.ts');
  const templatesSource = readSource('src/shared/lib/notifications/templates.tsx');

  assert.match(typesSource, /doctor_profile_reminder:\s*\{/);
  assert.match(typesSource, /reminder_message:\s*string;/);
  assert.match(typesSource, /doctor_onboarding_url:\s*string;/);
  assert.match(templatesSource, /case 'doctor_profile_reminder'/);
  assert.match(templatesSource, /reminder_message/);
  assert.match(templatesSource, /doctor_onboarding_url/);
});
