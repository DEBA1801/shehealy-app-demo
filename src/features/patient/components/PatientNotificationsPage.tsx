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

import type { PatientNotification } from "@/src/features/patient/lib/patientPortal";
import styles from "@/src/shared/components/NotificationsIndexPage.module.css";
import {
  clientAuthedFetchJson,
  getClientSession,
} from "@/src/shared/lib/clientSession";

const NOTIFICATIONS_PAGE_SIZE = 5;
const NOTIFICATIONS_REQUEST_LIMIT = NOTIFICATIONS_PAGE_SIZE + 1;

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
  current: PatientNotification[],
  incoming: PatientNotification[],
): PatientNotification[] {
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

function readStoredNotificationIds(storageKey: string): string[] {
  try {
    const storedValue = window.localStorage.getItem(storageKey);
    const parsedValue = storedValue ? JSON.parse(storedValue) : [];

    return Array.isArray(parsedValue)
      ? parsedValue.filter(
          (entry): entry is string =>
            typeof entry === "string" && entry.length > 0,
        )
      : [];
  } catch {
    return [];
  }
}

export default function PatientNotificationsPage() {
  const router = useRouter();
  const [notifications, setNotifications] = useState<PatientNotification[]>([]);
  const [readNotificationIds, setReadNotificationIds] = useState<string[]>([]);
  const [readNotificationStorageKey, setReadNotificationStorageKey] = useState<
    string | null
  >(null);
  const [initialLoading, setInitialLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [hasMoreNotifications, setHasMoreNotifications] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  const readNotificationIdSet = useMemo(
    () => new Set(readNotificationIds),
    [readNotificationIds],
  );

  function persistNotificationRead(notificationId: string) {
    if (!readNotificationStorageKey) {
      return;
    }

    const storedReadIds = readStoredNotificationIds(readNotificationStorageKey);

    if (storedReadIds.includes(notificationId)) {
      return;
    }

    const next = [notificationId, ...storedReadIds].slice(0, 250);
    window.localStorage.setItem(
      readNotificationStorageKey,
      JSON.stringify(next),
    );
    window.dispatchEvent(new CustomEvent("shehealy:notifications-read"));
  }

  function queueNotificationRead(notificationId: string) {
    const backgroundWindow = window as Window & {
      requestIdleCallback?: (
        callback: () => void,
        options?: { timeout: number },
      ) => number;
    };

    if (typeof backgroundWindow.requestIdleCallback === "function") {
      backgroundWindow.requestIdleCallback(
        () => persistNotificationRead(notificationId),
        {
          timeout: 3000,
        },
      );
      return;
    }

    window.setTimeout(() => persistNotificationRead(notificationId), 500);
  }

  function openNotification(notification: PatientNotification) {
    router.push(notification.href);
    queueNotificationRead(notification.id);
  }

  function isNotificationUnread(notificationId: string): boolean {
    return !readNotificationIdSet.has(notificationId);
  }

  function renderUnreadIndicator(notificationId: string) {
    if (!isNotificationUnread(notificationId)) {
      return <span className={styles.readDotSpacer} aria-hidden="true" />;
    }

    return (
      <span className={styles.unreadDotWrap}>
        <span className={styles.unreadDot} aria-hidden="true" />
        <span className={styles.srOnly}>Unread notification</span>
      </span>
    );
  }

  useEffect(() => {
    let active = true;

    async function hydrateReadState() {
      const session = await getClientSession();

      if (!active || !session?.user.id) {
        return;
      }

      const storageKey = `patient-portal-notifications-read:${session.user.id}`;
      const dismissedStorageKey = `patient-portal-notifications-dismissed:${session.user.id}`;
      const storedReadIds = readStoredNotificationIds(storageKey);
      const storedDismissedIds = readStoredNotificationIds(dismissedStorageKey);
      const mergedReadIds = [
        ...new Set([...storedReadIds, ...storedDismissedIds]),
      ];

      setReadNotificationStorageKey(storageKey);
      setReadNotificationIds(mergedReadIds);
    }

    void hydrateReadState();

    return () => {
      active = false;
    };
  }, []);

  function handleNotificationRowKeyDown(
    event: KeyboardEvent<HTMLTableRowElement>,
    notification: PatientNotification,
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
        const data = await clientAuthedFetchJson<PatientNotification[]>(
          `/api/patient/notifications?limit=${NOTIFICATIONS_REQUEST_LIMIT}&offset=${params.offset}`,
          {
            onMissingSession: () => {
              router.replace(
                `/auth?next=${encodeURIComponent("/patient/notifications")}`,
              );
            },
            defaultErrorMessage: "Failed to load your notifications.",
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
            : "Something went wrong while loading your notifications.",
        );
      } finally {
        setInitialLoading(false);
        setLoadingMore(false);
      }
    },
    [router],
  );

  useEffect(() => {
    void loadNotifications({ offset: 0, replace: true });
  }, [loadNotifications, reloadKey]);

  return (
    <div className={styles.shell}>
      <div className={styles.layout}>
        <section className={styles.hero}>
          <div className={styles.heroCopy}>
            <p className={styles.eyebrow}>Notifications</p>
            <h1 className={styles.title}>
              Your care updates, all in one place
            </h1>
            <p className={styles.body}>
              Read all your notifications in one place. Whenever your doctor
              shares a note, updates your consultation status, or has any
              important updates regarding your care, you will find them here.
            </p>
          </div>

          <div className={styles.heroActions}>
            <Link className={styles.secondaryAction} href="/patient">
              Back to dashboard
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
                  aria-label="Patient notifications"
                >
                  <thead>
                    <tr>
                      <th scope="col">Notification</th>
                      <th scope="col">Time</th>
                    </tr>
                  </thead>
                  <tbody>
                    {notifications.map((notification) => (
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
                            {renderUnreadIndicator(notification.id)}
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
                    You&apos;re caught up on loaded updates.
                  </p>
                )}
              </div>
            </div>
          ) : (
            <div className={styles.emptyCard}>
              <p className={styles.emptyTitle}>No notifications yet</p>
              <p className={styles.emptyBody}>
                Once a doctor shares a note or your consultation status changes,
                you&apos;ll see it collected here.
              </p>
              <div className={styles.emptyActions}>
                <Link
                  className={styles.secondaryAction}
                  href="/patient/doctors"
                >
                  Browse doctors
                </Link>
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
