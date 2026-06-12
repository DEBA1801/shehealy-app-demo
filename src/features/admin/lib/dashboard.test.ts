import assert from 'node:assert/strict';
import test from 'node:test';

import {
  buildAppointmentBookingTrend,
  buildPaymentRevenueTrend,
} from './dashboardAnalytics.ts';
import {
  countDashboardHealiesCreatedInRange,
  filterDashboardHealieProfiles,
} from './dashboardHealieMetrics.ts';

test('dashboard healie profile filtering excludes healer and admin accounts', () => {
  const filteredProfiles = filterDashboardHealieProfiles({
    healies: [
      {
        user_id: 'healie-user-id',
        created_at: '2026-04-24T10:00:00.000Z',
      },
      {
        user_id: 'healer-user-id',
        created_at: '2026-04-24T11:00:00.000Z',
      },
      {
        user_id: 'admin-user-id',
        created_at: '2026-04-24T12:00:00.000Z',
      },
    ],
    userDirectory: new Map([
      ['healie-user-id', { email: 'healie@example.com', account_type: 'healie' }],
      ['healer-user-id', { email: 'healer@example.com', account_type: 'healer' }],
      ['admin-user-id', { email: 'admin@example.com', account_type: 'admin' }],
    ]),
    healerUserIds: new Set(['healer-user-id']),
    adminEmails: new Set(['admin@example.com']),
  });

  assert.deepEqual(
    filteredProfiles.map((profile) => profile.user_id),
    ['healie-user-id']
  );
});

test('dashboard healie range counting uses filtered healie profiles only', () => {
  const filteredProfiles = filterDashboardHealieProfiles({
    healies: [
      {
        user_id: 'healie-in-range',
        created_at: '2026-04-24T10:00:00.000Z',
      },
      {
        user_id: 'healie-out-of-range',
        created_at: '2026-04-20T10:00:00.000Z',
      },
      {
        user_id: 'healer-in-range',
        created_at: '2026-04-24T11:00:00.000Z',
      },
    ],
    userDirectory: new Map([
      ['healie-in-range', { email: 'healie@example.com', account_type: 'healie' }],
      ['healie-out-of-range', { email: 'old-healie@example.com', account_type: 'healie' }],
      ['healer-in-range', { email: 'healer@example.com', account_type: 'healer' }],
    ]),
    healerUserIds: new Set(['healer-in-range']),
    adminEmails: new Set(),
  });

  assert.equal(
    countDashboardHealiesCreatedInRange(filteredProfiles, {
      start: new Date('2026-04-24T00:00:00.000Z'),
      end: new Date('2026-04-24T23:59:59.999Z'),
    }),
    1
  );
});

test('dashboard healie profile filtering requires true healie account type', () => {
  const filteredProfiles = filterDashboardHealieProfiles({
    healies: [
      {
        user_id: 'typed-healie',
        created_at: '2026-04-24T10:00:00.000Z',
      },
      {
        user_id: 'legacy-profile-only',
        created_at: '2026-04-24T11:00:00.000Z',
      },
    ],
    userDirectory: new Map([
      ['typed-healie', { email: 'healie@example.com', account_type: 'healie' }],
      ['legacy-profile-only', { email: 'legacy@example.com', account_type: null }],
    ]),
    healerUserIds: new Set(),
    adminEmails: new Set(),
  });

  assert.deepEqual(
    filteredProfiles.map((profile) => profile.user_id),
    ['typed-healie']
  );
});

test('appointment booking trend counts paid bookings by created date, not scheduled date', () => {
  const range = {
    start: new Date('2026-04-24T00:00:00.000Z'),
    end: new Date('2026-04-24T23:59:59.999Z'),
  };

  const trend = buildAppointmentBookingTrend(
    [
      {
        created_at: '2026-04-24T10:04:09.385751+00:00',
        starts_at: '2026-04-30T07:30:00+00:00',
      },
    ],
    range
  );

  assert.equal(
    trend.reduce((total, point) => total + point.consultations, 0),
    1
  );
});

test('payment revenue trend buckets captured revenue by payment timestamp', () => {
  const range = {
    start: new Date('2026-04-24T00:00:00.000Z'),
    end: new Date('2026-04-24T23:59:59.999Z'),
  };

  const trend = buildPaymentRevenueTrend(
    [
      {
        amount_subunits: 120000,
        captured_at: '2026-04-24T10:04:09.385751+00:00',
        created_at: '2026-04-24T09:58:00.000Z',
      },
      {
        amount_subunits: 80000,
        captured_at: '2026-04-24T22:10:00.000Z',
        created_at: '2026-04-24T22:00:00.000Z',
      },
    ],
    range
  );

  assert.equal(
    trend.reduce((total, point) => total + point.revenue, 0),
    2000
  );
  assert.equal(
    trend.reduce((total, point) => total + point.payments, 0),
    2
  );
});
