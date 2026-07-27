"use client";

import Image from "next/image";
import type { RefObject } from "react";
import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChevronLeft } from "lucide-react";

import GlobalSignOutButton from "@/src/shared/components/GlobalSignOutButton";
import styles from "@/src/features/healie/components/HealiePortalHeader.module.css";
import type { HealieNotification } from "@/src/features/healie/lib/healiePortal";
import { getClientSession } from "@/src/shared/lib/clientSession";
import {
  NOTIFICATION_CAUGHT_UP_MESSAGE,
  shouldShowNotificationLoadingState,
} from "@/src/shared/lib/notificationRealtime";

type NavItem = {
  href: string;
  label: string;
  isActive: (pathname: string) => boolean;
};

const NAV_ITEMS: NavItem[] = [
  {
    href: "/healie",
    label: "Dashboard",
    isActive: (pathname) => pathname === "/healie",
  },
  {
    href: "/healie/consultations",
    label: "Consultations",
    isActive: (pathname) => pathname.startsWith("/healie/consultations"),
  },
  {
    href: "/healie/activity",
    label: "Activity",
    isActive: (pathname) => pathname.startsWith("/healie/activity"),
  },
  {
    href: "/healie/healers",
    label: "Healers",
    isActive: (pathname) => pathname.startsWith("/healie/healers"),
  },
  {
    href: "/healie/profile",
    label: "Profile",
    isActive: (pathname) => pathname.startsWith("/healie/profile"),
  },
];

const CHECK_IN_ITEMS: NavItem[] = [
  {
    href: "/eiva-session",
    label: "Start check-in",
    isActive: (pathname) => pathname.startsWith("/eiva-session"),
  },
  {
    href: "/healie/reports",
    label: "Reports",
    isActive: (pathname) =>
      pathname.startsWith("/healie/reports") ||
      pathname.startsWith("/healie/report"),
  },
  {
    href: "/healie/chats",
    label: "Chats",
    isActive: (pathname) =>
      pathname.startsWith("/healie/chats") || pathname.startsWith("/chat"),
  },
];

function isCheckInRoute(pathname: string): boolean {
  return CHECK_IN_ITEMS.some((item) => item.isActive(pathname));
}

type NotificationsApiResponse = HealieNotification[] | { error: string };

function formatNotificationTimestamp(dateString: string): string {
  const date = new Date(dateString);

  if (Number.isNaN(date.getTime())) {
    return "Recently";
  }

  return new Intl.DateTimeFormat("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}

function renderNotificationBell(params: {
  containerRef: RefObject<HTMLDivElement | null>;
  notificationsOpen: boolean;
  toggleNotifications: () => void;
  unreadCount: number;
  notificationCount: number;
  canClearNotifications: boolean;
  clearAllNotifications: () => void;
  notificationsLoading: boolean;
  hasLoadedNotificationsOnce: boolean;
  notificationsError: string | null;
  notifications: HealieNotification[];
  closeNotifications: () => void;
  onNotificationClick: (notificationId: string) => void;
}) {
  return (
    <div ref={params.containerRef} className={styles.notificationWrap}>
      <button
        type="button"
        aria-expanded={params.notificationsOpen}
        aria-label="Open Healie notifications"
        className={styles.notificationButton}
        onClick={params.toggleNotifications}
      >
        <span className={styles.notificationIcon} aria-hidden="true">
          <svg viewBox="0 0 24 24" focusable="false">
            <path
              d="M12 3a4 4 0 0 0-4 4v1.1c0 .72-.2 1.42-.57 2.04L6.2 12.2A4 4 0 0 0 5.6 14v1h12.8v-1a4 4 0 0 0-.6-1.8l-1.23-2.06A4 4 0 0 1 16 8.1V7a4 4 0 0 0-4-4Z"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <path
              d="M9.5 18a2.5 2.5 0 0 0 5 0"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </span>
        {params.unreadCount > 0 ? (
          <span className={styles.notificationBadge}>
            {params.unreadCount > 9 ? "9+" : params.unreadCount}
          </span>
        ) : null}
      </button>

      {params.notificationsOpen ? (
        <div className={styles.notificationPanel} role="dialog" aria-label="Healie notifications">
          <div className={styles.notificationPanelHeader}>
            <div>
              <p className={styles.notificationEyebrow}>Notifications</p>
              <p className={styles.notificationTitle}>Healer updates</p>
            </div>
            <div className={styles.notificationPanelActions}>
              {params.notificationCount > 0 ? (
                <span className={styles.notificationCount}>
                  {params.unreadCount > 0
                    ? `${params.unreadCount} new`
                    : `${params.notificationCount} total`}
                </span>
              ) : null}
              {params.canClearNotifications ? (
                <button
                  type="button"
                  className={styles.notificationClearButton}
                  onClick={params.clearAllNotifications}
                >
                  Clear all
                </button>
              ) : null}
            </div>
          </div>

          <div className={styles.notificationList}>
            {shouldShowNotificationLoadingState({
              isLoading: params.notificationsLoading,
              hasLoadedOnce: params.hasLoadedNotificationsOnce,
            }) ? (
              <p className={styles.notificationEmpty}>
                Loading notifications...
              </p>
            ) : params.notificationsError ? (
              <p className={styles.notificationEmpty}>
                {params.notificationsError}
              </p>
            ) : params.notifications.length > 0 ? (
              params.notifications.map((notification) => (
                <Link
                  key={notification.id}
                  className={styles.notificationItem}
                  href={notification.href}
                  onClick={() => {
                    params.onNotificationClick(notification.id);
                    params.closeNotifications();
                  }}
                >
                  <p className={styles.notificationItemTitle}>
                    {notification.title}
                  </p>
                  <p className={styles.notificationItemBody}>
                    {notification.message}
                  </p>
                  <p className={styles.notificationItemMeta}>
                    {formatNotificationTimestamp(notification.created_at)}
                  </p>
                </Link>
              ))
            ) : (
              <p className={styles.notificationEmpty}>
                {NOTIFICATION_CAUGHT_UP_MESSAGE}
              </p>
            )}
          </div>
        </div>
      ) : null}
    </div>
  );
}

export default function HealiePortalHeader() {
  const pathname = usePathname();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [checkInMenuOpen, setCheckInMenuOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [notificationsReloadKey, setNotificationsReloadKey] = useState(0);
  const [notifications, setNotifications] = useState<HealieNotification[]>([]);
  const [notificationsLoading, setNotificationsLoading] = useState(false);
  const [notificationsError, setNotificationsError] = useState<string | null>(
    null,
  );
  const hasLoadedNotificationsOnceRef = useRef(false);
  const [notificationsSeenAt, setNotificationsSeenAt] = useState<string | null>(
    null,
  );
  const [notificationSeenStorageKey, setNotificationSeenStorageKey] = useState<
    string | null
  >(null);
  const [notificationClearedStorageKey, setNotificationClearedStorageKey] =
    useState<string | null>(null);
  const [notificationDismissedStorageKey, setNotificationDismissedStorageKey] =
    useState<string | null>(null);
  const [notificationsClearedAt, setNotificationsClearedAt] = useState<
    string | null
  >(null);
  const [dismissedNotificationIds, setDismissedNotificationIds] = useState<
    string[]
  >([]);
  const checkInMenuRef = useRef<HTMLDivElement | null>(null);
  const desktopNotificationWrapRef = useRef<HTMLDivElement | null>(null);
  const mobileNotificationWrapRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setMobileMenuOpen(false);
    setCheckInMenuOpen(false);
    setNotificationsOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!checkInMenuOpen) {
      return;
    }

    function handlePointerDown(event: MouseEvent) {
      if (!checkInMenuRef.current?.contains(event.target as Node)) {
        setCheckInMenuOpen(false);
      }
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setCheckInMenuOpen(false);
      }
    }

    window.addEventListener("mousedown", handlePointerDown);
    window.addEventListener("keydown", handleKeyDown);

    return () => {
      window.removeEventListener("mousedown", handlePointerDown);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [checkInMenuOpen]);

  useEffect(() => {
    if (!notificationsOpen) {
      return;
    }

    function handlePointerDown(event: MouseEvent) {
      const target = event.target as Node;
      const clickedInsideNotification =
        desktopNotificationWrapRef.current?.contains(target) ||
        mobileNotificationWrapRef.current?.contains(target);

      if (!clickedInsideNotification) {
        setNotificationsOpen(false);
      }
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setNotificationsOpen(false);
      }
    }

    window.addEventListener("mousedown", handlePointerDown);
    window.addEventListener("keydown", handleKeyDown);

    return () => {
      window.removeEventListener("mousedown", handlePointerDown);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [notificationsOpen]);

  useEffect(() => {
    // Skip notification fetch on pages where the header won't render
    if (
      !pathname ||
      pathname.startsWith("/healie/auth") ||
      pathname.startsWith("/healie/onboarding")
    ) {
      return;
    }

    let active = true;

    async function loadNotifications() {
      setNotificationsLoading(true);
      setNotificationsError(null);
      let requestTimeoutId: number | null = null;

      try {
        const session = await getClientSession();

        if (!session?.access_token) {
          return;
        }

        const seenStorageKey = `healie-portal-notifications-seen-created-at-v2:${session.user.id}`;
        const clearedStorageKey = `healie-portal-notifications-cleared-created-at-v2:${session.user.id}`;
        const dismissedStorageKey = `healie-portal-notifications-dismissed:${session.user.id}`;
        const storedSeenAt = window.localStorage.getItem(seenStorageKey);
        const storedClearedAt = window.localStorage.getItem(clearedStorageKey);
        const storedDismissedIds =
          window.localStorage.getItem(dismissedStorageKey);

        if (!active) {
          return;
        }

        setNotificationSeenStorageKey(seenStorageKey);
        setNotificationClearedStorageKey(clearedStorageKey);
        setNotificationDismissedStorageKey(dismissedStorageKey);
        setNotificationsSeenAt(storedSeenAt);
        setNotificationsClearedAt(storedClearedAt);
        setDismissedNotificationIds(
          storedDismissedIds
            ? (JSON.parse(storedDismissedIds) as string[]).filter(Boolean)
            : [],
        );

        const controller = new AbortController();
        requestTimeoutId = window.setTimeout(() => {
          controller.abort();
        }, 10000);

        const response = await fetch("/api/healie/notifications", {
          headers: {
            Authorization: `Bearer ${session.access_token}`,
          },
          signal: controller.signal,
        });

        const data = (await response.json()) as NotificationsApiResponse;

        if (!active) {
          return;
        }

        if (!response.ok || "error" in data) {
          throw new Error(
            "error" in data ? data.error : "Failed to load your notifications.",
          );
        }

        setNotifications(data);
        hasLoadedNotificationsOnceRef.current = true;
      } catch (caughtError) {
        if (!active) {
          return;
        }

        setNotificationsError(
          caughtError instanceof Error && caughtError.name === "AbortError"
            ? "Timed out while loading notifications."
            : caughtError instanceof Error
              ? caughtError.message
              : "Something went wrong while loading notifications.",
        );
      } finally {
        if (requestTimeoutId !== null) {
          window.clearTimeout(requestTimeoutId);
        }

        if (active) {
          setNotificationsLoading(false);
        }
      }
    }

    void loadNotifications();

    return () => {
      active = false;
    };
  }, [notificationsReloadKey, pathname]);

  const visibleNotifications = useMemo(() => {
    const baseNotifications = notifications.filter(
      (notification) => !dismissedNotificationIds.includes(notification.id),
    );

    let filtered = baseNotifications;
    if (notificationsClearedAt) {
      const clearedAt = new Date(notificationsClearedAt).getTime();
      if (!Number.isNaN(clearedAt)) {
        filtered = baseNotifications.filter((notification) => {
          const notificationTime = new Date(notification.created_at).getTime();
          return !Number.isNaN(notificationTime) && notificationTime > clearedAt;
        });
      }
    }

    return [...filtered].sort(
      (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
    );
  }, [dismissedNotificationIds, notifications, notificationsClearedAt]);

  const unreadCount = useMemo(() => {
    if (!notificationsSeenAt) {
      return visibleNotifications.length;
    }

    const seenAt = new Date(notificationsSeenAt).getTime();

    if (Number.isNaN(seenAt)) {
      return visibleNotifications.length;
    }

    return visibleNotifications.filter((notification) => {
      const notificationTime = new Date(notification.created_at).getTime();
      return !Number.isNaN(notificationTime) && notificationTime > seenAt;
    }).length;
  }, [visibleNotifications, notificationsSeenAt]);

  useEffect(() => {
    if (!notificationsOpen) {
      return;
    }

    markNotificationsSeen();
  }, [notificationSeenStorageKey, notificationsOpen, visibleNotifications]);

  const notificationCount = visibleNotifications.length;

  function markNotificationsSeen() {
    const latestTimestamp = visibleNotifications[0]?.created_at;

    if (!latestTimestamp || !notificationSeenStorageKey) {
      return;
    }

    window.localStorage.setItem(notificationSeenStorageKey, latestTimestamp);
    setNotificationsSeenAt(latestTimestamp);
  }

  function clearAllNotifications() {
    const latestTimestamp = visibleNotifications[0]?.created_at;

    if (!latestTimestamp) {
      return;
    }

    if (notificationClearedStorageKey) {
      window.localStorage.setItem(
        notificationClearedStorageKey,
        latestTimestamp,
      );
    }

    if (notificationSeenStorageKey) {
      window.localStorage.setItem(notificationSeenStorageKey, latestTimestamp);
    }

    setNotificationsClearedAt(latestTimestamp);
    setNotificationsSeenAt(latestTimestamp);
  }

  function dismissNotification(notificationId: string) {
    setDismissedNotificationIds((current) => {
      if (current.includes(notificationId)) {
        return current;
      }

      const next = [...current, notificationId];

      if (notificationDismissedStorageKey) {
        window.localStorage.setItem(
          notificationDismissedStorageKey,
          JSON.stringify(next),
        );
      }

      return next;
    });
  }

  function toggleNotifications() {
    setNotificationsOpen((current) => {
      const next = !current;

      if (next) {
        setNotificationsReloadKey((reloadKey) => reloadKey + 1);
      }

      return next;
    });
  }

  const mobileNotificationBell = renderNotificationBell({
    containerRef: mobileNotificationWrapRef,
    notificationsOpen,
    toggleNotifications,
    unreadCount,
    notificationCount,
    canClearNotifications: visibleNotifications.length > 0,
    clearAllNotifications,
    notificationsLoading,
    hasLoadedNotificationsOnce: hasLoadedNotificationsOnceRef.current,
    notificationsError,
    notifications: visibleNotifications,
    closeNotifications: () => setNotificationsOpen(false),
    onNotificationClick: dismissNotification,
  });

  const desktopNotificationBell = renderNotificationBell({
    containerRef: desktopNotificationWrapRef,
    notificationsOpen,
    toggleNotifications,
    unreadCount,
    notificationCount,
    canClearNotifications: visibleNotifications.length > 0,
    clearAllNotifications,
    notificationsLoading,
    hasLoadedNotificationsOnce: hasLoadedNotificationsOnceRef.current,
    notificationsError,
    notifications: visibleNotifications,
    closeNotifications: () => setNotificationsOpen(false),
    onNotificationClick: dismissNotification,
  });

  if (
    !pathname ||
    pathname.startsWith("/healie/auth") ||
    pathname.startsWith("/healie/onboarding")
  ) {
    return null;
  }

  const checkInActive = isCheckInRoute(pathname);
  const showPortalBackLink =
    pathname.startsWith("/eiva-session") || pathname.startsWith("/chat");

  return (
    <header className={styles.shell}>
      <div className={styles.inner}>
        <div className={styles.topRow}>
          <div className={styles.brandBlock}>
            <Link className={styles.brand} scroll href="/healie">
              <Image
                src="/images/Logo/Shehealy-Logo.png"
                alt="SheHealy"
                width={1000}
                height={300}
                className={styles.brandLogo}
              />
              <span className={styles.brandLabel}>Healie portal</span>
            </Link>
          </div>
          <div className={styles.topActions}>
            {showPortalBackLink ? (
              <Link
                className={styles.backLinkIconOnly}
                scroll
                href="/healie"
                aria-label="Back to Portal"
              >
                <ChevronLeft className={styles.backLinkIcon} aria-hidden="true" />
              </Link>
            ) : null}
            <div className={styles.mobileNotificationOnly}>
              {mobileNotificationBell}
            </div>
            <button
              type="button"
              aria-expanded={mobileMenuOpen}
              aria-label={
                mobileMenuOpen
                  ? "Close Healie navigation menu"
                  : "Open Healie navigation menu"
              }
              className={styles.menuButton}
              onClick={() =>
                setMobileMenuOpen((open) => {
                  const next = !open;

                  if (!next) {
                    setCheckInMenuOpen(false);
                  }

                  return next;
                })
              }
            >
              <span className={styles.menuIcon}>
                <span
                  className={`${styles.menuLine} ${mobileMenuOpen ? styles.menuLineTopOpen : ""}`.trim()}
                />
                <span
                  className={`${styles.menuLine} ${mobileMenuOpen ? styles.menuLineMiddleOpen : ""}`.trim()}
                />
                <span
                  className={`${styles.menuLine} ${mobileMenuOpen ? styles.menuLineBottomOpen : ""}`.trim()}
                />
              </span>
            </button>
          </div>
        </div>

        <nav
          className={`${styles.nav} ${mobileMenuOpen ? styles.navOpen : ""}`.trim()}
          aria-label="Healie portal sections"
        >
          {NAV_ITEMS.map((item) => (
            <div key={item.href} className={styles.navGroup}>
              <Link
                className={`${styles.navLink} ${
                  item.isActive(pathname) ? styles.navLinkActive : ""
                }`.trim()}
                scroll
                href={item.href}
              >
                {item.label}
              </Link>
            </div>
          ))}

          <div ref={checkInMenuRef} className={styles.navDropdownGroup}>
            <button
              type="button"
              className={`${styles.navDropdownTrigger} ${
                checkInActive ? styles.navLinkActive : ""
              }`.trim()}
              aria-expanded={checkInMenuOpen}
              aria-controls="healie-check-in-menu"
              onClick={() => setCheckInMenuOpen((open) => !open)}
            >
              <span>Check-in</span>
              <span
                aria-hidden="true"
                className={`${styles.navDropdownChevron} ${
                  checkInMenuOpen ? styles.navDropdownChevronOpen : ""
                }`.trim()}
              >
                <svg viewBox="0 0 12 12" focusable="false">
                  <path
                    d="M2.25 4.5 6 8.25 9.75 4.5"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </span>
            </button>

            {checkInMenuOpen ? (
              <div
                id="healie-check-in-menu"
                className={styles.navDropdownPanel}
              >
                {CHECK_IN_ITEMS.map((item) => (
                  <Link
                    key={item.href}
                    className={`${styles.navDropdownItem} ${
                      item.isActive(pathname)
                        ? styles.navDropdownItemActive
                        : ""
                    }`.trim()}
                    scroll
                    href={item.href}
                    onClick={() => setCheckInMenuOpen(false)}
                  >
                    {item.label}
                  </Link>
                ))}
              </div>
            ) : null}
          </div>
        </nav>

        <div
          className={`${styles.meta} ${mobileMenuOpen ? styles.metaOpen : ""}`.trim()}
        >
          <div className={styles.mobileOnlySignOut}>
            <GlobalSignOutButton
              className={styles.accountButton}
              redirectTo="/auth"
            />
          </div>
        </div>
      </div>

      <div className={styles.desktopActions}>
        <div className={styles.desktopNotificationOnly}>
          {desktopNotificationBell}
        </div>
        <GlobalSignOutButton
          className={styles.floatingSignOutButton}
          redirectTo="/auth"
        />
      </div>
    </header>
  );
}
