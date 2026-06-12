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

test('healie routes redirect signed-out users to healie auth', () => {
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

test('healie routes redirect incomplete healies to onboarding', () => {
  assert.equal(
    getHealiePortalRedirectTarget({
      nextPath: '/healie/consultations',
      authenticated: true,
      userRole: 'healie',
      profileComplete: false,
      accessSuspended: false,
    }),
    '/healie/onboarding?next=%2Fhealie%2Fconsultations'
  );
});

test('healie routes redirect healer accounts to auth instead of inferring from healie profiles', () => {
  assert.equal(
    getHealiePortalRedirectTarget({
      nextPath: '/healie',
      authenticated: true,
      userRole: 'healer',
      profileComplete: true,
      accessSuspended: false,
    }),
    '/auth?next=%2Fhealie'
  );
});

test('healie routes redirect suspended healies to auth', () => {
  assert.equal(
    getHealiePortalRedirectTarget({
      nextPath: '/healie',
      authenticated: true,
      userRole: 'healie',
      profileComplete: true,
      accessSuspended: true,
    }),
    '/auth?next=%2Fhealie'
  );
});

test('healie routes allow complete active healies through', () => {
  assert.equal(
    getHealiePortalRedirectTarget({
      nextPath: '/healie/healers',
      authenticated: true,
      userRole: 'healie',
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
