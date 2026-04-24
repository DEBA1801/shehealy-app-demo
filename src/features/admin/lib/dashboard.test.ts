import assert from 'node:assert/strict';
import test from 'node:test';

import { buildAppointmentBookingTrend } from './dashboardAnalytics.ts';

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
