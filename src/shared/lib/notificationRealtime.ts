export type NotificationRealtimeRole = 'patient' | 'doctor' | 'admin';

export type NotificationRealtimeWatch = {
  table: string;
  filter: string;
};

export const NOTIFICATION_REALTIME_REFRESH_DEBOUNCE_MS = 350;
export const NOTIFICATION_CAUGHT_UP_MESSAGE = "You're all caught up :)";

export type NotificationRefreshMode = 'reload' | 'queue';

export function shouldRefreshOnNotificationRealtimeStatus(status: string): boolean {
  return status === 'SUBSCRIBED';
}

export function getNotificationRefreshMode({
  isLoading,
}: {
  isLoading: boolean;
}): NotificationRefreshMode {
  return isLoading ? 'queue' : 'reload';
}

export function shouldShowNotificationLoadingState({
  isLoading,
  hasLoadedOnce,
}: {
  isLoading: boolean;
  hasLoadedOnce: boolean;
}): boolean {
  return isLoading && !hasLoadedOnce;
}

export function buildNotificationRealtimeWatches(
  role: NotificationRealtimeRole,
  userId: string
): NotificationRealtimeWatch[] {
  const watches: NotificationRealtimeWatch[] = [
    {
      table: 'user_notifications',
      filter: `recipient_user_id=eq.${userId}`,
    },
  ];

  if (role === 'admin') {
    return watches;
  }

  watches.push({
    table: 'appointments',
    filter:
      role === 'patient'
        ? `patient_user_id=eq.${userId}`
        : `doctor_user_id=eq.${userId}`,
  });

  if (role === 'doctor') {
    watches.push(
      {
        table: 'doctor_consultation_notes',
        filter: `doctor_user_id=eq.${userId}`,
      },
      {
        table: 'doctor_follow_up_tasks',
        filter: `doctor_user_id=eq.${userId}`,
      },
      {
        table: 'doctor_patient_care_statuses',
        filter: `doctor_user_id=eq.${userId}`,
      }
    );
  }

  return watches;
}
