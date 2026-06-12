import test from 'node:test';
import assert from 'node:assert/strict';

import {
  getHealieConsultationProfileRedirectTarget,
  getHealiePortalRedirectTarget,
  hasCompletedHealieProfile,
} from './healieServerSession.ts';

test('hasCompletedHealieProfile returns false for null profiles', () => {
  assert.equal(hasCompletedHealieProfile(null), false);
});

test('patient routes redirect signed-out users to patient auth', () => {
  assert.equal(
    getHealiePortalRedirectTarget({
      nextPath: '/healie',
      authenticated: false,
      profileComplete: false,
      accessSuspended: false,
    }),
    '/auth?next=%2Fhealie'
  );
});

test('patient routes redirect incomplete patients to onboarding', () => {
  assert.equal(
    getHealiePortalRedirectTarget({
      nextPath: '/healie/consultations',
      authenticated: true,
      userRole: 'patient',
      profileComplete: false,
      accessSuspended: false,
    }),
    '/healie/onboarding?next=%2Fhealie%2Fconsultations'
  );
});

test('patient routes redirect doctor accounts to auth instead of inferring from patient profiles', () => {
  assert.equal(
    getHealiePortalRedirectTarget({
      nextPath: '/healie',
      authenticated: true,
      userRole: 'doctor',
      profileComplete: true,
      accessSuspended: false,
    }),
    '/auth?next=%2Fhealie'
  );
});

test('patient routes redirect suspended patients to auth', () => {
  assert.equal(
    getHealiePortalRedirectTarget({
      nextPath: '/healie',
      authenticated: true,
      userRole: 'patient',
      profileComplete: true,
      accessSuspended: true,
    }),
    '/auth?next=%2Fhealie'
  );
});

test('patient routes allow complete active patients through', () => {
  assert.equal(
    getHealiePortalRedirectTarget({
      nextPath: '/healie/healers',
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
    getHealieConsultationProfileRedirectTarget({
      nextPath: '/healie/healers',
      consultationProfileComplete: false,
    }),
    '/healie/profile?next=%2Fhealie%2Fhealers'
  );
});

test('consultation profile routes allow complete consultation profiles through', () => {
  assert.equal(
    getHealieConsultationProfileRedirectTarget({
      nextPath: '/healie/healers',
      consultationProfileComplete: true,
    }),
    null
  );
});
