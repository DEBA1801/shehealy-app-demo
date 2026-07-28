import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

import { canRescheduleAppointment } from './appointmentReschedulingCore.ts';

const migrationSource = readFileSync(
  new URL(
    '../../../supabase/migrations/20260728120000_add_atomic_appointment_rescheduling.sql',
    import.meta.url,
  ),
  'utf8',
);

test('only future requested and confirmed appointments can be rescheduled', () => {
  const now = Date.parse('2026-07-28T10:00:00.000Z');

  assert.equal(
    canRescheduleAppointment(
      { status: 'requested', starts_at: '2026-07-28T11:00:00.000Z' },
      now,
    ),
    true,
  );
  assert.equal(
    canRescheduleAppointment(
      { status: 'confirmed', starts_at: '2026-07-28T11:00:00.000Z' },
      now,
    ),
    true,
  );
  assert.equal(
    canRescheduleAppointment(
      { status: 'completed', starts_at: '2026-07-28T11:00:00.000Z' },
      now,
    ),
    false,
  );
  assert.equal(
    canRescheduleAppointment(
      { status: 'confirmed', starts_at: '2026-07-28T09:00:00.000Z' },
      now,
    ),
    false,
  );
});

test('rescheduling migration performs a locked atomic slot swap', () => {
  assert.match(migrationSource, /pg_advisory_xact_lock/);
  assert.match(migrationSource, /from public\.appointments[\s\S]*for update/);
  assert.match(
    migrationSource,
    /appointment_cancellation_requests[\s\S]*pending_review/,
  );
  assert.match(migrationSource, /status = 'booked'/);
  assert.match(migrationSource, /set status = 'available'/);
  assert.match(migrationSource, /update public\.appointments/);
  assert.match(
    migrationSource,
    /revoke all on function public\.reschedule_appointment_slot[\s\S]*authenticated/,
  );
});
