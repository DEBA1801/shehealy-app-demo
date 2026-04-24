import test from 'node:test';
import assert from 'node:assert/strict';

import {
  getPatientConsultationProfileRedirectTarget,
  getPatientPortalRedirectTarget,
  hasCompletedPatientProfile,
} from './patientServerSession.ts';

test('hasCompletedPatientProfile returns false for null profiles', () => {
  assert.equal(hasCompletedPatientProfile(null), false);
});

test('patient routes redirect signed-out users to patient auth', () => {
  assert.equal(
    getPatientPortalRedirectTarget({
      nextPath: '/patient',
      authenticated: false,
      profileComplete: false,
      accessSuspended: false,
    }),
    '/auth?next=%2Fpatient'
  );
});

test('patient routes redirect incomplete patients to onboarding', () => {
  assert.equal(
    getPatientPortalRedirectTarget({
      nextPath: '/patient/consultations',
      authenticated: true,
      profileComplete: false,
      accessSuspended: false,
    }),
    '/patient/onboarding?next=%2Fpatient%2Fconsultations'
  );
});

test('patient routes redirect suspended patients to auth', () => {
  assert.equal(
    getPatientPortalRedirectTarget({
      nextPath: '/patient',
      authenticated: true,
      profileComplete: true,
      accessSuspended: true,
    }),
    '/auth?next=%2Fpatient'
  );
});

test('patient routes allow complete active patients through', () => {
  assert.equal(
    getPatientPortalRedirectTarget({
      nextPath: '/patient/doctors',
      authenticated: true,
      profileComplete: true,
      accessSuspended: false,
    }),
    null
  );
});

test('consultation profile routes redirect incomplete consultation profiles to profile page', () => {
  assert.equal(
    getPatientConsultationProfileRedirectTarget({
      nextPath: '/patient/doctors',
      consultationProfileComplete: false,
    }),
    '/patient/profile?next=%2Fpatient%2Fdoctors'
  );
});

test('consultation profile routes allow complete consultation profiles through', () => {
  assert.equal(
    getPatientConsultationProfileRedirectTarget({
      nextPath: '/patient/doctors',
      consultationProfileComplete: true,
    }),
    null
  );
});
