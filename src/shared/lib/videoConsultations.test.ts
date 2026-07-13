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
  isTwilioRoomReusable,
  shouldAttemptVideoRoomCreationForAppointment,
  type VideoConsultationAppointment,
} from './videoConsultations.ts';

const baseAppointment: VideoConsultationAppointment = {
  id: '4b2dbf54-a2a4-4de0-93ce-77f27f3f9df6',
  healie_user_id: 'healie-1',
  healer_user_id: 'healer-1',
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

test('isTwilioRoomReusable only accepts active Twilio rooms', () => {
  assert.equal(isTwilioRoomReusable('in-progress'), true);
  assert.equal(isTwilioRoomReusable('completed'), false);
  assert.equal(isTwilioRoomReusable('failed'), false);
  assert.equal(isTwilioRoomReusable(null), false);
});

test('getAppointmentVideoJoinPath returns role-specific portal video paths', () => {
  assert.equal(
    getAppointmentVideoJoinPath({
      appointmentId: 'appointment-1',
      role: 'healie',
    }),
    '/healie/consultations/appointment-1/video'
  );
  assert.equal(
    getAppointmentVideoJoinPath({
      appointmentId: 'appointment-1',
      role: 'healer',
    }),
    '/healer/consultations/appointment-1/video'
  );
});

test('isAppointmentVideoJoinable allows confirmed video appointments', () => {
  assert.equal(
    isAppointmentVideoJoinable({
      appointment: appointment({ status: 'confirmed' }),
      nowMs: Date.parse('2099-05-01T09:30:00.000Z'),
    }).joinable,
    true
  );
});

test('isAppointmentVideoJoinable blocks requested video appointments until confirmed', () => {
  assert.deepEqual(
    isAppointmentVideoJoinable({
      appointment: appointment({ status: 'requested' }),
      nowMs: Date.parse('2099-05-01T09:30:00.000Z'),
    }),
    {
      joinable: false,
      reason: 'appointment_not_ready',
    }
  );
});

test('isAppointmentVideoJoinable expires confirmed video appointments after the end time', () => {
  assert.deepEqual(
    isAppointmentVideoJoinable({
      appointment: appointment({
        status: 'confirmed',
        ends_at: '2099-05-01T10:45:00.000Z',
      }),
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
    { status: 'completed', reason: 'appointment_ended' },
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
      role: 'healie',
      nowMs: Date.parse('2099-05-01T09:30:00.000Z'),
    }),
    {
      available: true,
      can_join: true,
      blocked_reason: null,
      join_path: `/healie/consultations/${baseAppointment.id}/video`,
      room_name: `shehealy-appt-${baseAppointment.id}`,
    }
  );
  assert.deepEqual(
    getVideoAccessStateForAppointment({
      appointment: appointment({ status: 'payment_pending' }),
      role: 'healer',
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
    false
  );
  assert.equal(
    shouldAttemptVideoRoomCreationForAppointment(appointment({ status: 'confirmed' })),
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
      role: 'healie',
    }),
    `/healie/consultations/${baseAppointment.id}`
  );
  assert.equal(
    getConsultationUrlPathForAppointment({
      appointment: appointment({ status: 'confirmed' }),
      role: 'healie',
    }),
    `/healie/consultations/${baseAppointment.id}/video`
  );
  assert.equal(
    getConsultationUrlPathForAppointment({
      appointment: appointment({ status: 'payment_pending' }),
      role: 'healie',
    }),
    `/healie/consultations/${baseAppointment.id}`
  );
  assert.equal(
    getConsultationUrlPathForAppointment({
      appointment: appointment({ mode: 'voice', status: 'confirmed' }),
      role: 'healer',
    }),
    `/healer/consultations/${baseAppointment.id}`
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
