import { supabaseServer } from '@/lib/supabase-server';
import { withTimeout } from '@/lib/withTimeout';

export type UserNotificationRecipientRole = 'healie' | 'healer' | 'admin';

export type UserNotificationDraft = {
  id: string;
  kind: string;
  title: string;
  message: string;
  timestamp: string;
  href: string;
};

export type PersistedUserNotification = UserNotificationDraft & {
  created_at: string;
  read_at: string | null;
  is_read: boolean;
};

type UserNotificationRow = {
  notification_key: string;
  kind: string;
  title: string;
  message: string;
  href: string;
  event_timestamp: string;
  created_at: string;
  read_at: string | null;
};

function mapNotificationRow(row: UserNotificationRow): PersistedUserNotification {
  return {
    id: row.notification_key,
    kind: row.kind,
    title: row.title,
    message: row.message,
    timestamp: row.event_timestamp,
    href: row.href,
    created_at: row.created_at,
    read_at: row.read_at,
    is_read: Boolean(row.read_at),
  };
}

export async function syncUserNotificationDrafts(params: {
  recipientUserId: string;
  recipientRole: UserNotificationRecipientRole;
  notifications: UserNotificationDraft[];
}): Promise<void> {
  if (params.notifications.length === 0) {
    return;
  }

  const rows = params.notifications.map((notification) => ({
    recipient_user_id: params.recipientUserId,
    recipient_role: params.recipientRole,
    notification_key: notification.id,
    kind: notification.kind,
    title: notification.title,
    message: notification.message,
    href: notification.href,
    event_timestamp: notification.timestamp,
  }));

  const { error } = await withTimeout(
    (async () =>
      supabaseServer.from('user_notifications').upsert(rows, {
        onConflict: 'recipient_user_id,notification_key',
      }))(),
    8000
  );

  if (error) {
    throw new Error(error.message || 'Failed to sync notifications.');
  }
}

export async function listPersistedUserNotifications(params: {
  recipientUserId: string;
  recipientRole: UserNotificationRecipientRole;
  notificationsToSync?: UserNotificationDraft[];
  limit: number;
  offset: number;
  unreadOnly?: boolean;
}): Promise<PersistedUserNotification[]> {
  await syncUserNotificationDrafts({
    recipientUserId: params.recipientUserId,
    recipientRole: params.recipientRole,
    notifications: params.notificationsToSync ?? [],
  });

  let query = supabaseServer
    .from('user_notifications')
    .select('notification_key, kind, title, message, href, event_timestamp, created_at, read_at')
    .eq('recipient_user_id', params.recipientUserId)
    .eq('recipient_role', params.recipientRole)
    .order('created_at', { ascending: false })
    .order('id', { ascending: false })
    .range(params.offset, params.offset + params.limit - 1);

  if (params.unreadOnly) {
    query = query.is('read_at', null);
  }

  const { data, error } = await withTimeout(
    (async () => query.returns<UserNotificationRow[]>())(),
    8000
  );

  if (error) {
    throw new Error(error.message || 'Failed to load notifications.');
  }

  return (data ?? []).map(mapNotificationRow);
}

export async function markUserNotificationsRead(params: {
  recipientUserId: string;
  recipientRole: UserNotificationRecipientRole;
  notificationIds: string[];
}): Promise<void> {
  const notificationIds = [...new Set(params.notificationIds.filter(Boolean))];

  if (notificationIds.length === 0) {
    return;
  }

  const { error } = await withTimeout(
    (async () =>
      supabaseServer
        .from('user_notifications')
        .update({ read_at: new Date().toISOString() })
        .eq('recipient_user_id', params.recipientUserId)
        .eq('recipient_role', params.recipientRole)
        .in('notification_key', notificationIds))(),
    8000
  );

  if (error) {
    throw new Error(error.message || 'Failed to mark notifications as read.');
  }
}
