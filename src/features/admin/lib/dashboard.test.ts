import assert from 'node:assert/strict';
import test from 'node:test';

import { buildAppointmentBookingTrend } from './dashboardAnalytics.ts';
import {
  countDashboardPatientsCreatedInRange,
  filterDashboardPatientProfiles,
} from './dashboardPatientMetrics.ts';

test('dashboard patient profile filtering excludes doctor and admin accounts', () => {
  const filteredProfiles = filterDashboardPatientProfiles({
    patients: [
      {
        user_id: 'patient-user-id',
        created_at: '2026-04-24T10:00:00.000Z',
      },
      {
        user_id: 'doctor-user-id',
        created_at: '2026-04-24T11:00:00.000Z',
      },
      {
        user_id: 'admin-user-id',
        created_at: '2026-04-24T12:00:00.000Z',
      },
    ],
    userDirectory: new Map([
      ['patient-user-id', { email: 'patient@example.com' }],
      ['doctor-user-id', { email: 'doctor@example.com' }],
      ['admin-user-id', { email: 'admin@example.com' }],
    ]),
    doctorUserIds: new Set(['doctor-user-id']),
    adminEmails: new Set(['admin@example.com']),
  });

  assert.deepEqual(
    filteredProfiles.map((profile) => profile.user_id),
    ['patient-user-id']
  );
});

test('dashboard patient range counting uses filtered patient profiles only', () => {
  const filteredProfiles = filterDashboardPatientProfiles({
    patients: [
      {
        user_id: 'patient-in-range',
        created_at: '2026-04-24T10:00:00.000Z',
      },
      {
        user_id: 'patient-out-of-range',
        created_at: '2026-04-20T10:00:00.000Z',
      },
      {
        user_id: 'doctor-in-range',
        created_at: '2026-04-24T11:00:00.000Z',
      },
    ],
    userDirectory: new Map([
      ['patient-in-range', { email: 'patient@example.com' }],
      ['patient-out-of-range', { email: 'old-patient@example.com' }],
      ['doctor-in-range', { email: 'doctor@example.com' }],
    ]),
    doctorUserIds: new Set(['doctor-in-range']),
    adminEmails: new Set(),
  });

  assert.equal(
    countDashboardPatientsCreatedInRange(filteredProfiles, {
      start: new Date('2026-04-24T00:00:00.000Z'),
      end: new Date('2026-04-24T23:59:59.999Z'),
    }),
    1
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
