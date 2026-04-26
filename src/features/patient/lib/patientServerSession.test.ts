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
      userRole: 'patient',
      profileComplete: false,
      accessSuspended: false,
    }),
    '/patient/onboarding?next=%2Fpatient%2Fconsultations'
  );
});

test('patient routes redirect doctor accounts to auth instead of inferring from patient profiles', () => {
  assert.equal(
    getPatientPortalRedirectTarget({
      nextPath: '/patient',
      authenticated: true,
      userRole: 'doctor',
      profileComplete: true,
      accessSuspended: false,
    }),
    '/auth?next=%2Fpatient'
  );
});

test('patient routes redirect suspended patients to auth', () => {
  assert.equal(
    getPatientPortalRedirectTarget({
      nextPath: '/patient',
      authenticated: true,
      userRole: 'patient',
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
      userRole: 'patient',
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
