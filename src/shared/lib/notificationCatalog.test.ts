import assert from 'node:assert/strict';
import test from 'node:test';

import {
  buildUserNotificationDraftForEvent,
  formatNotificationCatalogDateTime,
} from './notificationCatalog.ts';

test('buildUserNotificationDraftForEvent creates patient appointment requested copy', () => {
  const draft = buildUserNotificationDraftForEvent({
    key: 'appointment_requested',
    recipientRole: 'patient',
    notificationId: 'appointment-requested:appointment-1',
    timestamp: '2026-05-14T10:00:00.000Z',
    href: '/patient/consultations/appointment-1',
    counterpartName: 'Dr. Maya Kapoor',
    consultationMode: 'video',
    startsAt: '2026-05-20T10:30:00.000Z',
  });

  assert.equal(draft.kind, 'appointment_requested');
  assert.equal(draft.title, 'Consultation booked');
  assert.match(draft.message, /video/i);
  assert.match(draft.message, /Dr\. Maya Kapoor/);
  assert.equal(draft.href, '/patient/consultations/appointment-1');
});

test('buildUserNotificationDraftForEvent creates admin doctor review copy', () => {
  const draft = buildUserNotificationDraftForEvent({
    key: 'doctor_review_required',
    recipientRole: 'admin',
    notificationId: 'doctor-review-required:doctor-1',
    timestamp: '2026-05-14T10:00:00.000Z',
    href: '/admin/doctors/doctor-1',
    actorName: 'Dr. Maya Kapoor',
    summary: 'New profile submitted for review.',
  });

  assert.equal(draft.kind, 'doctor_review_required');
  assert.equal(draft.title, 'Doctor review required');
  assert.match(draft.message, /Dr\. Maya Kapoor/);
  assert.match(draft.message, /submitted/i);
});

test('buildUserNotificationDraftForEvent creates doctor reminder copy', () => {
  const draft = buildUserNotificationDraftForEvent({
    key: 'appointment_reminder',
    recipientRole: 'doctor',
    notificationId: 'appointment-reminder:appointment-1:24h',
    timestamp: '2026-05-14T10:00:00.000Z',
    href: '/doctor/consultations/appointment-1',
    counterpartName: 'Aanya Sharma',
    consultationMode: 'video',
    startsAt: '2026-05-20T10:30:00.000Z',
    reminderWindow: '24h',
  });

  assert.equal(draft.kind, 'appointment_reminder');
  assert.equal(draft.title, 'Consultation reminder');
  assert.match(draft.message, /Aanya Sharma/);
  assert.match(draft.message, /tomorrow/i);
});

test('buildUserNotificationDraftForEvent creates doctor payout processed copy', () => {
  const draft = buildUserNotificationDraftForEvent({
    key: 'doctor_payout_processed',
    recipientRole: 'doctor',
    notificationId: 'doctor-payout-processed:payout-1',
    timestamp: '2026-05-14T10:00:00.000Z',
    href: '/doctor/earnings',
  });

  assert.equal(draft.kind, 'doctor_payout_processed');
  assert.equal(draft.title, 'Payout processed');
  assert.match(draft.message, /earnings page/i);
  assert.equal(draft.href, '/doctor/earnings');
});

test('formatNotificationCatalogDateTime returns a fallback for invalid values', () => {
  assert.equal(formatNotificationCatalogDateTime('not-a-date'), 'the scheduled consultation');
});
