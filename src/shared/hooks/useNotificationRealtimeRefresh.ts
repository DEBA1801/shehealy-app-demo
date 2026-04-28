'use client';

import { useEffect, useRef } from 'react';

import { supabase } from '@/lib/supabase';
import { getClientSession } from '@/src/shared/lib/clientSession';
import {
  buildNotificationRealtimeWatches,
  NOTIFICATION_REALTIME_REFRESH_DEBOUNCE_MS,
  shouldRefreshOnNotificationRealtimeStatus,
  type NotificationRealtimeRole,
} from '@/src/shared/lib/notificationRealtime';

type UseNotificationRealtimeRefreshParams = {
  enabled: boolean;
  role: NotificationRealtimeRole;
  onRefresh: () => void;
  onError?: (message: string) => void;
};

export function useNotificationRealtimeRefresh({
  enabled,
  role,
  onRefresh,
  onError,
}: UseNotificationRealtimeRefreshParams): void {
  const onRefreshRef = useRef(onRefresh);
  const onErrorRef = useRef(onError);

  useEffect(() => {
    onRefreshRef.current = onRefresh;
  }, [onRefresh]);

  useEffect(() => {
    onErrorRef.current = onError;
  }, [onError]);

  useEffect(() => {
    if (!enabled) {
      return;
    }

    let active = true;
    let channel: ReturnType<typeof supabase.channel> | null = null;
    let refreshTimeoutId: number | null = null;

    function scheduleRefresh() {
      if (!active) {
        return;
      }

      if (refreshTimeoutId !== null) {
        window.clearTimeout(refreshTimeoutId);
      }

      refreshTimeoutId = window.setTimeout(() => {
        if (active) {
          onRefreshRef.current();
        }
      }, NOTIFICATION_REALTIME_REFRESH_DEBOUNCE_MS);
    }

    async function subscribeToNotificationChanges() {
      const session = await getClientSession();
      const userId = session?.user.id;

      if (!active || !session?.access_token || !userId) {
        return;
      }

      await supabase.realtime.setAuth(session.access_token);

      if (!active) {
        return;
      }

      const watches = buildNotificationRealtimeWatches(role, userId);
      const channelName = `notification-refresh:${role}:${userId}`;
      let nextChannel = supabase.channel(channelName);

      for (const watch of watches) {
        nextChannel = nextChannel.on(
          'postgres_changes',
          {
            event: '*',
            schema: 'public',
            table: watch.table,
            filter: watch.filter,
          },
          scheduleRefresh
        );
      }

      channel = nextChannel;
      channel.subscribe((status) => {
        if (!active) {
          return;
        }

        if (shouldRefreshOnNotificationRealtimeStatus(status)) {
          scheduleRefresh();
          return;
        }

        if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
          onErrorRef.current?.(
            'Live notification updates are temporarily unavailable. Notifications will refresh when opened.'
          );
        }
      });
    }

    void subscribeToNotificationChanges();

    function refreshWhenVisible() {
      if (document.visibilityState === 'visible') {
        scheduleRefresh();
      }
    }

    window.addEventListener('focus', scheduleRefresh);
    document.addEventListener('visibilitychange', refreshWhenVisible);

    return () => {
      active = false;

      window.removeEventListener('focus', scheduleRefresh);
      document.removeEventListener('visibilitychange', refreshWhenVisible);

      if (refreshTimeoutId !== null) {
        window.clearTimeout(refreshTimeoutId);
      }

      if (channel) {
        void supabase.removeChannel(channel);
      }
    };
  }, [enabled, role]);
}
