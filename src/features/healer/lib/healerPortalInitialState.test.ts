import test from 'node:test';
import assert from 'node:assert/strict';

import {
  hasInitialAppointmentsData,
  hasInitialAvailabilityData,
  hasInitialConsultationDetailData,
  hasInitialDashboardData,
  hasInitialNotificationsData,
  hasInitialPatientProfileData,
  hasInitialPatientsData,
} from './healerPortalInitialState.ts';

test('dashboard guard requires both healer and dashboard payloads', () => {
  assert.equal(hasInitialDashboardData({ healer: null, dashboard: null }), false);
  assert.equal(
    hasInitialDashboardData({
      healer: { authenticated: true, profile_complete: true },
      dashboard: { today_consultations_count: 1 },
    }),
    true
  );
});

test('appointments guard accepts a populated response object', () => {
  assert.equal(hasInitialAppointmentsData(null), false);
  assert.equal(hasInitialAppointmentsData({ healer_name: 'Dr. A', appointments: [] }), true);
});

test('patients guard accepts an array even when empty', () => {
  assert.equal(hasInitialPatientsData(null), false);
  assert.equal(hasInitialPatientsData([]), true);
});

test('availability guard accepts slots payload with nullable recurring rule', () => {
  assert.equal(hasInitialAvailabilityData(null), false);
  assert.equal(hasInitialAvailabilityData({ slots: [], recurring_rule: null }), true);
});

test('consultation detail guard accepts a detail payload with appointment context', () => {
  assert.equal(hasInitialConsultationDetailData(null), false);
  assert.equal(
    hasInitialConsultationDetailData({
      appointment: { id: 'appointment-id' },
      prescription_history: [],
    }),
    true
  );
});

test('notifications guard accepts an array even when empty', () => {
  assert.equal(hasInitialNotificationsData(null), false);
  assert.equal(hasInitialNotificationsData([]), true);
});

test('patient profile guard accepts a detail payload with patient and consultations', () => {
  assert.equal(hasInitialPatientProfileData(null), false);
  assert.equal(
    hasInitialPatientProfileData({
      patient: { user_id: 'patient-id' },
      consultations: [],
      prescription_history: [],
    }),
    true
  );
});
