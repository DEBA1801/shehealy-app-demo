import test from 'node:test';
import assert from 'node:assert/strict';

import {
  getHealerPortalRedirectTarget,
  hasCompletedHealerProfile,
} from './healerServerSession.ts';

test('hasCompletedHealerProfile returns false for null profiles', () => {
  assert.equal(hasCompletedHealerProfile(null), false);
});

test('healer routes redirect signed-out users to healer auth', () => {
  assert.equal(
    getHealerPortalRedirectTarget({
      nextPath: '/healer',
      userRole: null,
      profileComplete: false,
    }),
    '/auth?type=healer&next=%2Fhealer'
  );
});

test('healer routes redirect wrong-role users to healer auth', () => {
  assert.equal(
    getHealerPortalRedirectTarget({
      nextPath: '/healer/appointments',
      userRole: 'patient',
      profileComplete: true,
    }),
    '/auth?type=healer&next=%2Fhealer%2Fappointments'
  );
});

test('healer routes redirect untyped users without healer profiles to healer auth', () => {
  assert.equal(
    getHealerPortalRedirectTarget({
      nextPath: '/healer/appointments',
      userRole: null,
      profileComplete: false,
    }),
    '/auth?type=healer&next=%2Fhealer%2Fappointments'
  );
});

test('healer routes redirect incomplete healers to onboarding', () => {
  assert.equal(
    getHealerPortalRedirectTarget({
      nextPath: '/healer/patients',
      userRole: 'healer',
      profileComplete: false,
    }),
    '/healer/onboarding'
  );
});

test('healer routes accept legacy doctor metadata during the rename', () => {
  assert.equal(
    getHealerPortalRedirectTarget({
      nextPath: '/healer',
      userRole: 'doctor',
      profileComplete: true,
    }),
    null
  );
});

test('healer routes send legacy doctor metadata with incomplete profiles to onboarding', () => {
  assert.equal(
    getHealerPortalRedirectTarget({
      nextPath: '/healer/profile',
      userRole: 'doctor',
      profileComplete: false,
    }),
    '/healer/onboarding'
  );
});

test('healer routes allow missing metadata when a healer profile exists', () => {
  assert.equal(
    getHealerPortalRedirectTarget({
      nextPath: '/healer',
      userRole: null,
      profileComplete: true,
    }),
    null
  );
});

test('healer routes allow complete healers through', () => {
  assert.equal(
    getHealerPortalRedirectTarget({
      nextPath: '/healer/availability',
      userRole: 'healer',
      profileComplete: true,
    }),
    null
  );
});
