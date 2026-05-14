import assert from 'node:assert/strict';
import test from 'node:test';

import {
  NOTIFICATION_CAUGHT_UP_MESSAGE,
  buildNotificationRealtimeWatches,
  getNotificationRefreshMode,
  shouldShowNotificationLoadingState,
  shouldRefreshOnNotificationRealtimeStatus,
} from './notificationRealtime.ts';

const USER_ID = '11111111-1111-4111-8111-111111111111';

test('patient notification realtime watches persisted notifications and appointments', () => {
  assert.deepEqual(buildNotificationRealtimeWatches('patient', USER_ID), [
    {
      table: 'user_notifications',
      filter: `recipient_user_id=eq.${USER_ID}`,
    },
    {
      table: 'appointments',
      filter: `patient_user_id=eq.${USER_ID}`,
    },
  ]);
});

test('doctor notification realtime watches persisted notifications and workflow sources', () => {
  assert.deepEqual(buildNotificationRealtimeWatches('doctor', USER_ID), [
    {
      table: 'user_notifications',
      filter: `recipient_user_id=eq.${USER_ID}`,
    },
    {
      table: 'appointments',
      filter: `doctor_user_id=eq.${USER_ID}`,
    },
    {
      table: 'doctor_consultation_notes',
      filter: `doctor_user_id=eq.${USER_ID}`,
    },
    {
      table: 'doctor_follow_up_tasks',
      filter: `doctor_user_id=eq.${USER_ID}`,
    },
    {
      table: 'doctor_patient_care_statuses',
      filter: `doctor_user_id=eq.${USER_ID}`,
    },
  ]);
});

test('admin notification realtime watches persisted notifications only', () => {
  assert.deepEqual(buildNotificationRealtimeWatches('admin', USER_ID), [
    {
      table: 'user_notifications',
      filter: `recipient_user_id=eq.${USER_ID}`,
    },
  ]);
});

test('notification realtime refreshes after subscription is ready', () => {
  assert.equal(shouldRefreshOnNotificationRealtimeStatus('SUBSCRIBED'), true);
  assert.equal(shouldRefreshOnNotificationRealtimeStatus('CHANNEL_ERROR'), false);
  assert.equal(shouldRefreshOnNotificationRealtimeStatus('TIMED_OUT'), false);
});

test('notification refresh requests queue while a load is already in progress', () => {
  assert.equal(getNotificationRefreshMode({ isLoading: true }), 'queue');
  assert.equal(getNotificationRefreshMode({ isLoading: false }), 'reload');
});

test('notification loading placeholder only shows before the first successful load', () => {
  assert.equal(
    shouldShowNotificationLoadingState({
      isLoading: true,
      hasLoadedOnce: true,
    }),
    false
  );

  assert.equal(
    shouldShowNotificationLoadingState({
      isLoading: true,
      hasLoadedOnce: false,
    }),
    true
  );
});

test('notification caught-up message stays consistent across empty states', () => {
  assert.equal(NOTIFICATION_CAUGHT_UP_MESSAGE, "You're all caught up :)");
});
