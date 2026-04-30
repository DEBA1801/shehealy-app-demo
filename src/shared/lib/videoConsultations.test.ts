import assert from 'node:assert/strict';
import test from 'node:test';

import {
  assertTwilioVideoConfiguration,
  buildAppointmentVideoRoomName,
  getAppointmentVideoJoinPath,
  getConsultationUrlPathForAppointment,
  getVideoAccessStateForAppointment,
  getVideoTokenTtlSeconds,
  isAppointmentVideoJoinable,
  shouldAttemptVideoRoomCreationForAppointment,
  type VideoConsultationAppointment,
} from './videoConsultations.ts';

const baseAppointment: VideoConsultationAppointment = {
  id: '4b2dbf54-a2a4-4de0-93ce-77f27f3f9df6',
  patient_user_id: 'patient-1',
  doctor_user_id: 'doctor-1',
  mode: 'video',
  status: 'confirmed',
  starts_at: '2099-05-01T10:00:00.000Z',
  ends_at: '2099-05-01T10:45:00.000Z',
};

function appointment(
  override: Partial<VideoConsultationAppointment>
): VideoConsultationAppointment {
  return {
    ...baseAppointment,
    ...override,
  };
}

test('buildAppointmentVideoRoomName creates a deterministic appointment-owned room name', () => {
  assert.equal(
    buildAppointmentVideoRoomName(baseAppointment.id),
    `shehealy-appt-${baseAppointment.id}`
  );
});

test('getAppointmentVideoJoinPath returns role-specific portal video paths', () => {
  assert.equal(
    getAppointmentVideoJoinPath({
      appointmentId: 'appointment-1',
      role: 'patient',
    }),
    '/patient/consultations/appointment-1/video'
  );
  assert.equal(
    getAppointmentVideoJoinPath({
      appointmentId: 'appointment-1',
      role: 'doctor',
    }),
    '/doctor/consultations/appointment-1/video'
  );
});

test('isAppointmentVideoJoinable allows requested and confirmed video appointments', () => {
  assert.equal(
    isAppointmentVideoJoinable({
      appointment: appointment({ status: 'requested' }),
      nowMs: Date.parse('2099-05-01T09:30:00.000Z'),
    }).joinable,
    true
  );
  assert.equal(
    isAppointmentVideoJoinable({
      appointment: appointment({ status: 'confirmed' }),
      nowMs: Date.parse('2099-05-01T09:30:00.000Z'),
    }).joinable,
    true
  );
});

test('isAppointmentVideoJoinable expires requested and confirmed video appointments after the end time', () => {
  for (const status of ['requested', 'confirmed'] as const) {
    assert.deepEqual(
      isAppointmentVideoJoinable({
        appointment: appointment({
          status,
          ends_at: '2099-05-01T10:45:00.000Z',
        }),
        nowMs: Date.parse('2099-05-01T10:45:01.000Z'),
      }),
      {
        joinable: false,
        reason: 'appointment_ended',
      }
    );
  }
});

test('isAppointmentVideoJoinable expires completed video appointments after the end time', () => {
  const completedAppointment = appointment({
    status: 'completed',
    ends_at: '2099-05-01T10:45:00.000Z',
  });

  assert.deepEqual(
    isAppointmentVideoJoinable({
      appointment: completedAppointment,
      nowMs: Date.parse('2099-05-01T10:45:01.000Z'),
    }),
    {
      joinable: false,
      reason: 'appointment_ended',
    }
  );
});

test('isAppointmentVideoJoinable blocks non-video and inactive appointment states', () => {
  const cases: Array<{
    mode?: VideoConsultationAppointment['mode'];
    status: VideoConsultationAppointment['status'];
    reason: string;
  }> = [
    { mode: 'voice', status: 'confirmed', reason: 'not_video_appointment' },
    { status: 'payment_pending', reason: 'payment_pending' },
    { status: 'payment_failed', reason: 'payment_failed' },
    { status: 'payment_expired', reason: 'payment_expired' },
    { status: 'cancelled', reason: 'appointment_cancelled' },
    { status: 'no_show', reason: 'appointment_missed' },
  ];

  for (const entry of cases) {
    assert.deepEqual(
      isAppointmentVideoJoinable({
        appointment: appointment({
          mode: entry.mode ?? 'video',
          status: entry.status,
        }),
        nowMs: Date.parse('2099-05-01T09:30:00.000Z'),
      }),
      {
        joinable: false,
        reason: entry.reason,
      }
    );
  }
});

test('getVideoAccessStateForAppointment returns join path only when joinable', () => {
  assert.deepEqual(
    getVideoAccessStateForAppointment({
      appointment: appointment({ status: 'confirmed' }),
      role: 'patient',
      nowMs: Date.parse('2099-05-01T09:30:00.000Z'),
    }),
    {
      available: true,
      can_join: true,
      blocked_reason: null,
      join_path: `/patient/consultations/${baseAppointment.id}/video`,
      room_name: `shehealy-appt-${baseAppointment.id}`,
    }
  );
  assert.deepEqual(
    getVideoAccessStateForAppointment({
      appointment: appointment({ status: 'payment_pending' }),
      role: 'doctor',
      nowMs: Date.parse('2099-05-01T09:30:00.000Z'),
    }),
    {
      available: false,
      can_join: false,
      blocked_reason: 'payment_pending',
      join_path: null,
      room_name: null,
    }
  );
});

test('getVideoTokenTtlSeconds expires tokens at the appointment end time with caps', () => {
  assert.equal(
    getVideoTokenTtlSeconds({
      appointment: appointment({
        starts_at: '2099-05-01T10:00:00.000Z',
        ends_at: '2099-05-01T10:45:00.000Z',
      }),
      nowMs: Date.parse('2099-05-01T10:30:00.000Z'),
    }),
    900
  );
  assert.equal(
    getVideoTokenTtlSeconds({
      appointment: appointment({
        starts_at: '2099-05-01T10:00:00.000Z',
        ends_at: '2099-05-01T10:45:00.000Z',
      }),
      nowMs: Date.parse('2099-05-01T11:30:00.000Z'),
    }),
    1
  );
  assert.equal(
    getVideoTokenTtlSeconds({
      appointment: appointment({
        starts_at: '2099-05-01T10:00:00.000Z',
        ends_at: '2099-05-03T10:00:00.000Z',
      }),
      nowMs: Date.parse('2099-05-01T10:00:00.000Z'),
    }),
    86400
  );
});

test('shouldAttemptVideoRoomCreationForAppointment follows video eligibility', () => {
  assert.equal(
    shouldAttemptVideoRoomCreationForAppointment(appointment({ status: 'requested' })),
    true
  );
  assert.equal(
    shouldAttemptVideoRoomCreationForAppointment(
      appointment({ status: 'payment_pending' })
    ),
    false
  );
  assert.equal(
    shouldAttemptVideoRoomCreationForAppointment(
      appointment({ mode: 'voice', status: 'confirmed' })
    ),
    false
  );
});

test('getConsultationUrlPathForAppointment chooses video paths only for eligible video appointments', () => {
  assert.equal(
    getConsultationUrlPathForAppointment({
      appointment: appointment({ status: 'requested' }),
      role: 'patient',
    }),
    `/patient/consultations/${baseAppointment.id}/video`
  );
  assert.equal(
    getConsultationUrlPathForAppointment({
      appointment: appointment({ status: 'payment_pending' }),
      role: 'patient',
    }),
    `/patient/consultations/${baseAppointment.id}`
  );
  assert.equal(
    getConsultationUrlPathForAppointment({
      appointment: appointment({ mode: 'voice', status: 'confirmed' }),
      role: 'doctor',
    }),
    `/doctor/consultations/${baseAppointment.id}`
  );
});

test('assertTwilioVideoConfiguration reports missing server credentials', () => {
  assert.throws(
    () =>
      assertTwilioVideoConfiguration({
        TWILIO_ACCOUNT_SID: 'AC123',
        TWILIO_API_KEY_SID: '',
        TWILIO_API_KEY_SECRET: 'secret',
      }),
    /Missing env var: TWILIO_API_KEY_SID/
  );
});
