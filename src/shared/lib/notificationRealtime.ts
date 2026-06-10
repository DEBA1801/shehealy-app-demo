export type NotificationRealtimeRole = 'patient' | 'healie' | 'healer' | 'doctor' | 'admin';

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
      role === 'patient' || role === 'healie'
        ? `healie_user_id=eq.${userId}`
        : `healer_user_id=eq.${userId}`,
  });

  if (role === 'doctor' || role === 'healer') {
    watches.push(
      {
        table: 'healer_consultation_notes',
        filter: `healer_user_id=eq.${userId}`,
      },
      {
        table: 'healer_follow_up_tasks',
        filter: `healer_user_id=eq.${userId}`,
      },
      {
        table: 'healer_healie_care_statuses',
        filter: `healer_user_id=eq.${userId}`,
      }
    );
  }

  return watches;
}
