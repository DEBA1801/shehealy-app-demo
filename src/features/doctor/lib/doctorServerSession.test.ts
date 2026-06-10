import test from 'node:test';
import assert from 'node:assert/strict';

import {
  getDoctorPortalRedirectTarget,
  hasCompletedDoctorProfile,
} from './doctorServerSession.ts';

test('hasCompletedDoctorProfile returns false for null profiles', () => {
  assert.equal(hasCompletedDoctorProfile(null), false);
});

test('doctor routes redirect signed-out users to doctor auth', () => {
  assert.equal(
    getDoctorPortalRedirectTarget({
      nextPath: '/doctor',
      userRole: null,
      profileComplete: false,
    }),
    '/auth?type=healer&next=%2Fdoctor'
  );
});

test('doctor routes redirect wrong-role users to doctor auth', () => {
  assert.equal(
    getDoctorPortalRedirectTarget({
      nextPath: '/doctor/appointments',
      userRole: 'patient',
      profileComplete: true,
    }),
    '/auth?type=healer&next=%2Fdoctor%2Fappointments'
  );
});

test('doctor routes redirect untyped users to doctor auth', () => {
  assert.equal(
    getDoctorPortalRedirectTarget({
      nextPath: '/doctor/appointments',
      userRole: null,
      profileComplete: true,
    }),
    '/auth?type=healer&next=%2Fdoctor%2Fappointments'
  );
});

test('doctor routes redirect incomplete doctors to onboarding', () => {
  assert.equal(
    getDoctorPortalRedirectTarget({
      nextPath: '/doctor/patients',
      userRole: 'doctor',
      profileComplete: false,
    }),
    '/doctor/onboarding'
  );
});

test('doctor routes allow complete doctors through', () => {
  assert.equal(
    getDoctorPortalRedirectTarget({
      nextPath: '/doctor/availability',
      userRole: 'doctor',
      profileComplete: true,
    }),
    null
  );
});
