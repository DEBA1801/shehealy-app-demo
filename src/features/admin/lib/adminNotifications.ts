import {
  listPersistedUserNotifications,
  type PersistedUserNotification,
} from '@/src/shared/lib/userNotifications';

export type AdminNotification = PersistedUserNotification & {
  kind: string;
};

export async function getAdminNotifications(params: {
  adminUserId: string;
  limit?: number;
  offset?: number;
  unreadOnly?: boolean;
}): Promise<AdminNotification[]> {
  const notifications = await listPersistedUserNotifications({
    recipientUserId: params.adminUserId,
    recipientRole: 'admin',
    notificationsToSync: [],
    limit: Math.max(params.limit ?? 5, 1),
    offset: Math.max(params.offset ?? 0, 0),
    unreadOnly: params.unreadOnly,
  });

  return notifications as AdminNotification[];
}
