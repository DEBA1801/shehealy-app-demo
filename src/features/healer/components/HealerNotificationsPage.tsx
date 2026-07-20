"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  type KeyboardEvent,
  useCallback,
  useEffect,
  useMemo,
  useState,
} from "react";

import type { HealerNotification } from "../lib/healerPortal.ts";
import { hasInitialNotificationsData } from "../lib/healerPortalInitialState.ts";
import styles from "@/src/shared/components/NotificationsIndexPage.module.css";
import { clientAuthedFetchJson } from "@/src/shared/lib/clientSession";
import { markNotificationsReadInBackground } from "@/src/shared/lib/clientNotifications";
import { NOTIFICATION_CAUGHT_UP_MESSAGE } from "@/src/shared/lib/notificationRealtime";

const NOTIFICATIONS_PAGE_SIZE = 5;
const NOTIFICATIONS_REQUEST_LIMIT = NOTIFICATIONS_PAGE_SIZE + 1;

type HealerNotificationsPageProps = {
  initialNotifications?: HealerNotification[] | null;
  initialHasMoreNotifications?: boolean;
};

function formatNotificationTimestamp(timestamp: string): string {
  const date = new Date(timestamp);

  if (Number.isNaN(date.getTime())) {
    return "Recently";
  }

  return new Intl.DateTimeFormat("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}

function NotificationsLoadingState() {
  return (
    <div className={styles.tableWrap}>
      <table
        className={styles.notificationTable}
        aria-label="Loading notifications"
      >
        <thead>
          <tr>
            <th scope="col">Notification</th>
            <th scope="col">Time</th>
          </tr>
        </thead>
        <tbody>
          {Array.from({ length: NOTIFICATIONS_PAGE_SIZE }, (_, index) => (
            <tr key={index}>
              <td>
                <div
                  className={`${styles.loadingLine} ${styles.loadingLineWide}`}
                />
                <div
                  className={`${styles.loadingLine} ${styles.loadingLineMedium}`}
                />
              </td>
              <td>
                <div
                  className={`${styles.loadingLine} ${styles.loadingLineShort}`}
                />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function mergeNotifications(
  current: HealerNotification[],
  incoming: HealerNotification[],
): HealerNotification[] {
  const seenIds = new Set(current.map((notification) => notification.id));
  const next = [...current];

  for (const notification of incoming) {
    if (seenIds.has(notification.id)) {
      continue;
    }

    seenIds.add(notification.id);
    next.push(notification);
  }

  return next;
}

export default function HealerNotificationsPage({
  initialNotifications = null,
  initialHasMoreNotifications = false,
}: HealerNotificationsPageProps) {
  const router = useRouter();
  const [notifications, setNotifications] = useState<HealerNotification[]>(
    initialNotifications ?? [],
  );
  const [initialLoading, setInitialLoading] = useState(
    !hasInitialNotificationsData(initialNotifications),
  );
  const [loadingMore, setLoadingMore] = useState(false);
  const [hasMoreNotifications, setHasMoreNotifications] = useState(
    initialHasMoreNotifications,
  );
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  function queueNotificationRead(notificationId: string) {
    const backgroundWindow = window as Window & {
      requestIdleCallback?: (
        callback: () => void,
        options?: { timeout: number },
      ) => number;
    };

    if (typeof backgroundWindow.requestIdleCallback === "function") {
      backgroundWindow.requestIdleCallback(
        () =>
          markNotificationsReadInBackground("/api/healer/notifications/read", [
            notificationId,
          ]),
        {
          timeout: 3000,
        },
      );
      return;
    }

    window.setTimeout(
      () =>
        markNotificationsReadInBackground("/api/healer/notifications/read", [
          notificationId,
        ]),
      500,
    );
  }

  function openNotification(notification: HealerNotification) {
    router.push(notification.href);
    queueNotificationRead(notification.id);
  }

  function renderUnreadIndicator(notification: HealerNotification) {
    if (notification.is_read) {
      return <span className={styles.readDotSpacer} aria-hidden="true" />;
    }

    return (
      <span className={styles.unreadDotWrap}>
        <span className={styles.unreadDot} aria-hidden="true" />
        <span className={styles.srOnly}>Unread notification</span>
      </span>
    );
  }

  function handleNotificationRowKeyDown(
    event: KeyboardEvent<HTMLTableRowElement>,
    notification: HealerNotification,
  ) {
    if (event.key !== "Enter" && event.key !== " ") {
      return;
    }

    event.preventDefault();
    openNotification(notification);
  }

  const loadNotifications = useCallback(
    async (params: { offset: number; replace: boolean }) => {
      if (params.replace) {
        setInitialLoading(true);
      } else {
        setLoadingMore(true);
      }

      setError(null);

      try {
        const data = await clientAuthedFetchJson<HealerNotification[]>(
          `/api/healer/notifications?limit=${NOTIFICATIONS_REQUEST_LIMIT}&offset=${params.offset}`,
          {
            onMissingSession: () => {
              router.replace(
                `/auth?next=${encodeURIComponent("/healer/notifications")}&type=healer`,
              );
            },
            defaultErrorMessage: "Failed to load healer notifications.",
          },
        );

        const nextPage = data.slice(0, NOTIFICATIONS_PAGE_SIZE);

        setHasMoreNotifications(data.length > NOTIFICATIONS_PAGE_SIZE);
        setNotifications((current) =>
          params.replace ? nextPage : mergeNotifications(current, nextPage),
        );
      } catch (caughtError) {
        setError(
          caughtError instanceof Error
            ? caughtError.message
            : "Something went wrong while loading healer notifications.",
        );
      } finally {
        setInitialLoading(false);
        setLoadingMore(false);
      }
    },
    [router],
  );

  useEffect(() => {
    if (reloadKey === 0 && hasInitialNotificationsData(initialNotifications)) {
      return;
    }

    void loadNotifications({ offset: 0, replace: true });
  }, [initialNotifications, loadNotifications, reloadKey]);

  const sortedNotifications = useMemo(() => {
    return [...notifications].sort(
      (a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
    );
  }, [notifications]);

  return (
    <div className={styles.shell}>
      <div className={styles.layout}>
        <section className={styles.hero}>
          <div className={styles.heroCopy}>
            <p className={styles.eyebrow}>Notifications</p>
            <h1 className={styles.title}>
              Workspace alerts in one dedicated feed
            </h1>
            <p className={styles.body}>
              Revisit consultation requests, follow-up reminders, documentation
              gaps, and healie attention signals.
            </p>
          </div>

          <div className={styles.heroActions}>
            <Link className={styles.secondaryAction} href="/healer">
              Back to overview
            </Link>
            <button
              type="button"
              className={styles.inlineButton}
              onClick={() => setReloadKey((current) => current + 1)}
              disabled={initialLoading || loadingMore}
            >
              Refresh list
            </button>
          </div>
        </section>

        <section className={styles.panel}>
          <div className={styles.panelHeader}>
            <div>
              <h2 className={styles.sectionTitle}>Recent notifications</h2>
              <p className={styles.sectionBody}>Newest updates appear first</p>
            </div>
          </div>

          {initialLoading ? (
            <NotificationsLoadingState />
          ) : error && notifications.length === 0 ? (
            <div className={`${styles.emptyCard} ${styles.errorCard}`.trim()}>
              <p className={styles.errorTitle}>
                We couldn&apos;t load your notifications
              </p>
              <p className={styles.errorBody}>{error}</p>
              <div className={styles.emptyActions}>
                <button
                  type="button"
                  className={styles.inlineButton}
                  onClick={() => setReloadKey((current) => current + 1)}
                  disabled={loadingMore}
                >
                  Try again
                </button>
              </div>
            </div>
          ) : notifications.length > 0 ? (
            <div className={styles.notificationList}>
              <div className={styles.tableWrap}>
                <table
                  className={styles.notificationTable}
                  aria-label="Healer notifications"
                >
                  <thead>
                    <tr>
                      <th scope="col">Notification</th>
                      <th scope="col">Time</th>
                    </tr>
                  </thead>
                  <tbody>
                    {sortedNotifications.map((notification) => (
                      <tr
                        key={notification.id}
                        aria-label={`Open notification: ${notification.title}`}
                        role="link"
                        tabIndex={0}
                        onClick={() => openNotification(notification)}
                        onKeyDown={(event) =>
                          handleNotificationRowKeyDown(event, notification)
                        }
                      >
                        <td className={styles.updateCell}>
                          <div className={styles.notificationContent}>
                            {renderUnreadIndicator(notification)}
                            <div className={styles.notificationCopy}>
                              <p className={styles.notificationTitle}>
                                {notification.title}
                              </p>
                              <p className={styles.notificationMessage}>
                                {notification.message}
                              </p>
                            </div>
                          </div>
                        </td>
                        <td className={styles.timeCell}>
                          <time
                            className={styles.notificationTimestamp}
                            dateTime={notification.timestamp}
                          >
                            {formatNotificationTimestamp(
                              notification.timestamp,
                            )}
                          </time>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {error ? <p className={styles.inlineError}>{error}</p> : null}
              <div className={styles.loadMoreRow}>
                {hasMoreNotifications ? (
                  <button
                    type="button"
                    className={styles.loadMoreButton}
                    onClick={() =>
                      void loadNotifications({
                        offset: notifications.length,
                        replace: false,
                      })
                    }
                    disabled={loadingMore}
                  >
                    {loadingMore ? "Loading..." : "Load 5 more"}
                  </button>
                ) : (
                  <p className={styles.endOfList}>
                    {NOTIFICATION_CAUGHT_UP_MESSAGE}
                  </p>
                )}
              </div>
            </div>
          ) : (
            <div className={styles.emptyCard}>
              <p className={styles.emptyTitle}>No workspace alerts yet</p>
              <p className={styles.emptyBody}>
                Consultation requests, follow-up reminders, and healie
                attention signals will start collecting here as activity comes
                in.
              </p>
              <div className={styles.emptyActions}>
                <Link
                  className={styles.secondaryAction}
                  href="/healer/appointments"
                >
                  Review appointments
                </Link>
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
