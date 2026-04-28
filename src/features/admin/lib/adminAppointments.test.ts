import assert from 'node:assert/strict';
import test from 'node:test';

import {
  getAdminAppointmentStatusFilterLabel,
  getAdminAppointmentStatusFilterStatuses,
  getAdminAppointmentStatusLabel,
  normalizeAdminAppointmentStatusFilter,
} from './adminAppointments.ts';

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
