'use client';

import { getClientAccessToken } from '@/src/shared/lib/clientSession';

export function markNotificationsReadInBackground(
  endpoint: string,
  notificationIds: string[]
): void {
  const uniqueNotificationIds = [...new Set(notificationIds.filter(Boolean))];

  if (uniqueNotificationIds.length === 0) {
    return;
  }

  void getClientAccessToken().then((accessToken) => {
    if (!accessToken) {
      return;
    }

    void fetch(endpoint, {
      method: 'POST',
      keepalive: true,
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ notificationIds: uniqueNotificationIds }),
    }).catch(() => {
      // Read state is non-critical UI metadata; the next notification fetch can retry.
    });
  });
}
