import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

import {
  getAdminAppointmentStatusFilterLabel,
  getAdminAppointmentStatusFilterStatuses,
  getAdminAppointmentStatusLabel,
  isAdminLegacyFreeRequestedAppointment,
  normalizeAdminAppointmentStatusFilter,
} from './adminAppointments.ts';

const adminAppointmentsDataSource = readFileSync(
  new URL('./adminAppointmentsData.ts', import.meta.url),
  'utf8'
);
const adminAppointmentRouteSource = readFileSync(
  new URL(
    '../../../../app/api/admin/appointments/[appointmentId]/route.ts',
    import.meta.url
  ),
  'utf8'
);
const adminAppointmentDetailSource = readFileSync(
  new URL('../components/AdminAppointmentDetailPage.tsx', import.meta.url),
  'utf8'
);
const adminAppointmentHookSource = readFileSync(
  new URL('../hooks/useAdminAppointmentDetail.ts', import.meta.url),
  'utf8'
);

test('normalizeAdminAppointmentStatusFilter defaults unknown values to all', () => {
  assert.equal(normalizeAdminAppointmentStatusFilter('confirmed'), 'confirmed');
  assert.equal(
    normalizeAdminAppointmentStatusFilter('cancellation_requests'),
    'cancellation_requests'
  );
  assert.equal(normalizeAdminAppointmentStatusFilter('anything-else'), 'all');
  assert.equal(normalizeAdminAppointmentStatusFilter(null), 'all');
});

test('getAdminAppointmentStatusFilterStatuses maps admin filters to appointment statuses', () => {
  assert.deepEqual(getAdminAppointmentStatusFilterStatuses('pending'), [
    'payment_pending',
    'payment_failed',
    'payment_expired',
    'requested',
  ]);
  assert.deepEqual(getAdminAppointmentStatusFilterStatuses('cancelled'), [
    'cancelled',
    'no_show',
  ]);
  assert.equal(getAdminAppointmentStatusFilterStatuses('all'), null);
  assert.equal(getAdminAppointmentStatusFilterStatuses('cancellation_requests'), null);
});

test('appointment status labels use readable copy', () => {
  assert.equal(getAdminAppointmentStatusLabel('payment_pending'), 'payment pending');
  assert.equal(
    getAdminAppointmentStatusFilterLabel('cancellation_requests'),
    'Cancellation requests'
  );
  assert.equal(getAdminAppointmentStatusFilterLabel('completed'), 'Completed');
});

test('admin appointment lists are ordered by record creation time', () => {
  const createdAtOrders = adminAppointmentsDataSource.match(
    /\.order\('created_at', \{ ascending: false \}\)/g
  );

  assert.equal(createdAtOrders?.length, 2);
  assert.doesNotMatch(
    adminAppointmentsDataSource,
    /applyAppointmentStatusFilter\([\s\S]*?\.order\('starts_at'/
  );
});

test('legacy admin actions are limited to unpaid zero-cost requested appointments', () => {
  assert.equal(
    isAdminLegacyFreeRequestedAppointment({
      status: 'requested',
      finalPriceAmount: 0,
      basePriceAmount: 0,
      hasPayment: false,
    }),
    true
  );
  assert.equal(
    isAdminLegacyFreeRequestedAppointment({
      status: 'requested',
      finalPriceAmount: 500,
      basePriceAmount: 500,
      hasPayment: false,
    }),
    false
  );
  assert.equal(
    isAdminLegacyFreeRequestedAppointment({
      status: 'requested',
      finalPriceAmount: 0,
      basePriceAmount: 0,
      hasPayment: true,
    }),
    false
  );
});

test('admin appointment detail exposes protected legacy resolution actions', () => {
  assert.match(
    adminAppointmentRouteSource,
    /requireAdminUserFromRequest\(request\)/
  );
  assert.match(
    adminAppointmentRouteSource,
    /confirm_legacy_free_appointment/
  );
  assert.match(
    adminAppointmentRouteSource,
    /cancel_legacy_free_appointment/
  );
  assert.match(adminAppointmentDetailSource, /"Confirm appointment"/);
  assert.match(adminAppointmentDetailSource, />\s*Cancel appointment/);
});

test('admin appointment rescheduling is authenticated, audited, and available in the detail UI', () => {
  assert.match(adminAppointmentRouteSource, /reschedule_appointment/);
  assert.match(adminAppointmentRouteSource, /requireAdminUserFromRequest\(request\)/);
  assert.match(
    adminAppointmentsDataSource,
    /actionType: 'appointment_rescheduled_by_admin'/
  );
  assert.match(adminAppointmentsDataSource, /previous_starts_at/);
  assert.match(adminAppointmentsDataSource, /next_starts_at/);
  assert.match(adminAppointmentHookSource, /rescheduleAppointment/);
  assert.match(adminAppointmentDetailSource, />\s*Reschedule\s*</);
  assert.match(adminAppointmentDetailSource, /Required reason/);
  assert.match(adminAppointmentDetailSource, /notifyHealie/);
  assert.match(adminAppointmentDetailSource, /notifyHealer/);
});

test('admin appointment cancellation is protected, audited, and available in the action rail', () => {
  assert.match(adminAppointmentRouteSource, /cancel_appointment/);
  assert.match(adminAppointmentRouteSource, /requireAdminUserFromRequest\(request\)/);
  assert.match(adminAppointmentsDataSource, /cancelAdminAppointment/);
  assert.match(
    adminAppointmentsDataSource,
    /actionType: 'appointment_cancelled_by_admin'/
  );
  assert.match(adminAppointmentHookSource, /cancelAppointment/);
  assert.match(adminAppointmentDetailSource, /Appointment actions/);
  assert.match(adminAppointmentDetailSource, />\s*Cancel appointment\s*</);
  assert.match(adminAppointmentDetailSource, /Requires a reason and confirmation/);
});

test('admin appointment detail supplies and renders healie and healer profile photos', () => {
  assert.match(adminAppointmentsDataSource, /createHealieProfilePhotoSignedUrl/);
  assert.match(adminAppointmentsDataSource, /photo_url: healiePhotoUrl/);
  assert.match(adminAppointmentsDataSource, /photo_url: healerDetail\?\.photoUrl \?\? null/);
  assert.match(adminAppointmentDetailSource, /function AppointmentAvatar/);
  assert.match(adminAppointmentDetailSource, /imageUrl=\{detail\.healie\.photo_url\}/);
  assert.match(adminAppointmentDetailSource, /imageUrl=\{detail\.healer\.photo_url\}/);
  assert.match(adminAppointmentDetailSource, /onError=\{\(\) => setImageFailed\(true\)\}/);
});
