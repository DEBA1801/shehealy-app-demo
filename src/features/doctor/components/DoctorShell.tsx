'use client';

import type { ReactNode, RefObject } from 'react';
import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

import GlobalSignOutButton from '@/src/shared/components/GlobalSignOutButton';
import {
  doctorPrimaryNavItems,
  doctorUtilityNavItems,
  type DoctorNavItem,
} from '@/src/features/doctor/lib/doctorNav';
import type { DoctorNotification } from '@/src/features/doctor/lib/doctorPortal';
import { resolveAuthenticatedDestination } from '@/src/shared/lib/authRouting';
import { getClientSession } from '@/src/shared/lib/clientSession';
import styles from '@/src/features/doctor/components/DoctorShell.module.css';

type NotificationsApiResponse = DoctorNotification[] | { error: string };

const NOTIFICATIONS_BELL_FETCH_LIMIT = 25;
const NOTIFICATIONS_BELL_DISPLAY_LIMIT = 5;

function readStoredNotificationIds(storageKey: string): string[] {
  try {
    const storedValue = window.localStorage.getItem(storageKey);
    const parsedValue = storedValue ? JSON.parse(storedValue) : [];

    return Array.isArray(parsedValue)
      ? parsedValue.filter((entry): entry is string => typeof entry === 'string' && entry.length > 0)
      : [];
  } catch {
    return [];
  }
}

function isActive(pathname: string, href: string): boolean {
  if (href === '/doctor') {
    return pathname === '/doctor';
  }

  if (href === '/doctor/patients') {
    return pathname === href || pathname.startsWith('/doctor/patients/') || pathname.startsWith('/doctor/consultations');
  }

  return pathname === href || pathname.startsWith(`${href}/`);
}

function DoctorNavIcon({ icon }: Pick<DoctorNavItem, 'icon'>) {
  switch (icon) {
    case 'overview':
      return (
        <svg className={styles.navIcon} viewBox="0 0 18 18" fill="none" aria-hidden="true">
          <rect x="2.5" y="2.5" width="5" height="5" rx="1.5" stroke="currentColor" strokeWidth="1.5" />
          <rect x="10.5" y="2.5" width="5" height="8" rx="1.5" stroke="currentColor" strokeWidth="1.5" />
          <rect x="2.5" y="10.5" width="5" height="5" rx="1.5" stroke="currentColor" strokeWidth="1.5" />
          <rect x="10.5" y="13.5" width="5" height="2" rx="1" stroke="currentColor" strokeWidth="1.5" />
        </svg>
      );
    case 'queue':
      return (
        <svg className={styles.navIcon} viewBox="0 0 18 18" fill="none" aria-hidden="true">
          <rect x="3" y="2.5" width="12" height="13" rx="2" stroke="currentColor" strokeWidth="1.5" />
          <path d="M6 6h6M6 9h6M6 12h4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
        </svg>
      );
    case 'appointments':
      return (
        <svg className={styles.navIcon} viewBox="0 0 18 18" fill="none" aria-hidden="true">
          <rect x="2.5" y="3.5" width="13" height="11.5" rx="2.5" stroke="currentColor" strokeWidth="1.5" />
          <path d="M5.25 2v3M12.75 2v3M2.5 7.25h13" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
          <path d="M6 10.5h2.25M10 10.5h2M6 13h5.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
        </svg>
      );
    case 'availability':
      return (
        <svg className={styles.navIcon} viewBox="0 0 18 18" fill="none" aria-hidden="true">
          <rect x="2.5" y="3.5" width="13" height="12" rx="2" stroke="currentColor" strokeWidth="1.5" />
          <path d="M5.5 2v3M12.5 2v3M2.5 7h13M6 10h2M10 10h2M6 13h2" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
        </svg>
      );
    case 'patients':
      return (
        <svg className={styles.navIcon} viewBox="0 0 18 18" fill="none" aria-hidden="true">
          <circle cx="6" cy="6" r="2.25" stroke="currentColor" strokeWidth="1.5" />
          <circle cx="12.5" cy="7.5" r="1.75" stroke="currentColor" strokeWidth="1.5" />
          <path d="M2.5 15c.4-2.2 1.9-3.5 4.2-3.5 2.4 0 3.9 1.3 4.3 3.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
          <path d="M10 15c.2-1.5 1.2-2.5 2.8-2.5 1.5 0 2.5.9 2.7 2.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
        </svg>
      );
    case 'profile':
      return (
        <svg className={styles.navIcon} viewBox="0 0 18 18" fill="none" aria-hidden="true">
          <circle cx="9" cy="5.5" r="2.5" stroke="currentColor" strokeWidth="1.5" />
          <path d="M4 15c.5-2.5 2.3-4 5-4s4.5 1.5 5 4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
          <path d="M13.5 4.5h2M14.5 3.5v2" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
        </svg>
      );
    default:
      return null;
  }
}

function DoctorBrandIcon() {
  return (
    <svg className={styles.brandIcon} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M9 5v5a3 3 0 0 0 6 0V5"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="1.7"
      />
      <path
        d="M12 13v2.5a3.5 3.5 0 1 0 7 0V14"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="1.7"
      />
      <circle cx="19" cy="14" r="1.75" stroke="currentColor" strokeWidth="1.7" />
    </svg>
  );
}

function NavLink({ item, pathname }: { item: DoctorNavItem; pathname: string }) {
  return (
    <Link
      href={item.href}
      className={`${styles.navLink} ${isActive(pathname, item.href) ? styles.navLinkActive : ''}`.trim()}
    >
      <DoctorNavIcon icon={item.icon} />
      <span>{item.label}</span>
    </Link>
  );
}

function formatNotificationTimestamp(dateString: string): string {
  const date = new Date(dateString);

  if (Number.isNaN(date.getTime())) {
    return 'Recently';
  }

  return new Intl.DateTimeFormat('en-IN', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(date);
}

function NotificationBell(params: {
  containerRef: RefObject<HTMLDivElement | null>;
  notificationsOpen: boolean;
  toggleNotifications: () => void;
  unreadCount: number;
  notificationCount: number;
  canClearNotifications: boolean;
  clearAllNotifications: () => void;
  notificationsLoading: boolean;
  notificationsError: string | null;
  notifications: DoctorNotification[];
  closeNotifications: () => void;
  onNotificationClick: (notificationId: string) => void;
}) {
  return (
    <div ref={params.containerRef} className={styles.notificationWrap}>
      <button
        type="button"
        aria-expanded={params.notificationsOpen}
        aria-label="Open doctor notifications"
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
            {params.unreadCount > 9 ? '9+' : params.unreadCount}
          </span>
        ) : null}
      </button>

      {params.notificationsOpen ? (
        <div className={styles.notificationPanel} role="dialog" aria-label="Doctor notifications">
          <div className={styles.notificationPanelHeader}>
            <div>
              <p className={styles.notificationEyebrow}>Notifications</p>
              <p className={styles.notificationTitle}>Workspace alerts</p>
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
            {params.notificationsLoading && params.notifications.length === 0 ? (
              <p className={styles.notificationEmpty}>Loading notifications...</p>
            ) : params.notificationsError ? (
              <p className={styles.notificationEmpty}>{params.notificationsError}</p>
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
                  <p className={styles.notificationItemTitle}>{notification.title}</p>
                  <p className={styles.notificationItemBody}>{notification.message}</p>
                  <p className={styles.notificationItemMeta}>
                    {formatNotificationTimestamp(notification.timestamp)}
                  </p>
                </Link>
              ))
            ) : (
              <p className={styles.notificationEmpty}>
                No unread workspace alerts right now.
              </p>
            )}
          </div>

          <div className={styles.notificationFooter}>
            <Link
              href="/doctor/notifications"
              className={styles.notificationFooterLink}
              onClick={params.closeNotifications}
            >
              See all notifications
            </Link>
          </div>
        </div>
      ) : null}
    </div>
  );
}

export default function DoctorShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [notificationsAccessAllowed, setNotificationsAccessAllowed] = useState(false);
  const [notificationsReloadKey, setNotificationsReloadKey] = useState(0);
  const [notifications, setNotifications] = useState<DoctorNotification[]>([]);
  const [notificationsLoading, setNotificationsLoading] = useState(false);
  const [notificationsError, setNotificationsError] = useState<string | null>(null);
  const [notificationReadStorageKey, setNotificationReadStorageKey] = useState<string | null>(null);
  const [notificationDismissedStorageKey, setNotificationDismissedStorageKey] = useState<string | null>(null);
  const [readNotificationIds, setReadNotificationIds] = useState<string[]>([]);
  const [dismissedNotificationIds, setDismissedNotificationIds] = useState<string[]>([]);
  const hasLoadedNotificationsRef = useRef(false);
  const desktopNotificationWrapRef = useRef<HTMLDivElement | null>(null);
  const mobileNotificationWrapRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setMobileMenuOpen(false);
    setNotificationsOpen(false);
  }, [pathname]);

  const hidden =
    !pathname ||
    pathname.startsWith('/doctor/auth') ||
    pathname.startsWith('/doctor/onboarding') ||
    pathname.startsWith('/admin');

  useEffect(() => {
    if (hidden || !pathname) {
      setNotificationsAccessAllowed(false);
      setNotificationsOpen(false);
      return;
    }

    let active = true;

    async function checkNotificationAccess() {
      const session = await getClientSession();

      if (!active) {
        return;
      }

      if (!session?.access_token) {
        setNotificationsAccessAllowed(false);
        setNotificationsOpen(false);
        return;
      }

      const destination = await resolveAuthenticatedDestination({
        accessToken: session.access_token,
        userRole: session.user.user_metadata?.role,
        nextPath: pathname,
        typeHint: 'doctor',
        trustTypeHint: true,
      });

      if (!active) {
        return;
      }

      const allowed = destination === pathname;
      setNotificationsAccessAllowed(allowed);

      if (!allowed) {
        setNotificationsOpen(false);
      }
    }

    void checkNotificationAccess();

    return () => {
      active = false;
    };
  }, [hidden, pathname]);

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
      if (event.key === 'Escape') {
        setNotificationsOpen(false);
      }
    }

    window.addEventListener('mousedown', handlePointerDown);
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      window.removeEventListener('mousedown', handlePointerDown);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [notificationsOpen]);

  useEffect(() => {
    if (hidden || !notificationsAccessAllowed) {
      return;
    }

    if (!notificationsOpen && hasLoadedNotificationsRef.current) {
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

        const readStorageKey = `doctor-portal-notifications-read:${session.user.id}`;
        const dismissedStorageKey = `doctor-portal-notifications-dismissed:${session.user.id}`;
        const storedReadIds = readStoredNotificationIds(readStorageKey);
        const storedDismissedIds = readStoredNotificationIds(dismissedStorageKey);

        if (!active) {
          return;
        }

        setNotificationReadStorageKey(readStorageKey);
        setNotificationDismissedStorageKey(dismissedStorageKey);
        setReadNotificationIds([...new Set([...storedReadIds, ...storedDismissedIds])]);
        setDismissedNotificationIds(storedDismissedIds);

        const controller = new AbortController();
        requestTimeoutId = window.setTimeout(() => {
          controller.abort();
        }, 10000);

        const response = await fetch(
          `/api/doctor/notifications?limit=${NOTIFICATIONS_BELL_FETCH_LIMIT}`,
          {
            headers: {
              Authorization: `Bearer ${session.access_token}`,
            },
            signal: controller.signal,
          }
        );

        const data = (await response.json()) as NotificationsApiResponse;

        if (!active) {
          return;
        }

        if (!response.ok || 'error' in data) {
          throw new Error('error' in data ? data.error : 'Failed to load doctor notifications.');
        }

        setNotifications(data);
        hasLoadedNotificationsRef.current = true;
      } catch (caughtError) {
        if (!active) {
          return;
        }

        setNotificationsError(
          caughtError instanceof Error && caughtError.name === 'AbortError'
            ? 'Timed out while loading doctor notifications.'
            : caughtError instanceof Error
            ? caughtError.message
            : 'Something went wrong while loading doctor notifications.'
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
  }, [hidden, notificationsAccessAllowed, notificationsOpen, notificationsReloadKey]);

  useEffect(() => {
    if (!notificationReadStorageKey) {
      return;
    }

    const readStorageKey = notificationReadStorageKey;

    function syncReadNotifications() {
      const storedReadIds = readStoredNotificationIds(readStorageKey);
      const storedDismissedIds = notificationDismissedStorageKey
        ? readStoredNotificationIds(notificationDismissedStorageKey)
        : [];

      setReadNotificationIds([...new Set([...storedReadIds, ...storedDismissedIds])]);
    }

    window.addEventListener('focus', syncReadNotifications);
    window.addEventListener('shehealy:notifications-read', syncReadNotifications);

    return () => {
      window.removeEventListener('focus', syncReadNotifications);
      window.removeEventListener('shehealy:notifications-read', syncReadNotifications);
    };
  }, [notificationDismissedStorageKey, notificationReadStorageKey]);

  const unreadNotifications = useMemo(
    () =>
      notifications.filter(
        (notification) =>
          !readNotificationIds.includes(notification.id) &&
          !dismissedNotificationIds.includes(notification.id)
      ),
    [dismissedNotificationIds, notifications, readNotificationIds]
  );

  const displayedUnreadNotifications = useMemo(
    () => unreadNotifications.slice(0, NOTIFICATIONS_BELL_DISPLAY_LIMIT),
    [unreadNotifications]
  );

  const unreadCount = unreadNotifications.length;

  function clearAllNotifications() {
    if (unreadNotifications.length === 0) {
      return;
    }

    const unreadNotificationIds = unreadNotifications.map((notification) => notification.id);
    const nextReadIds = [...new Set([...unreadNotificationIds, ...readNotificationIds])].slice(0, 250);

    if (notificationReadStorageKey) {
      window.localStorage.setItem(notificationReadStorageKey, JSON.stringify(nextReadIds));
    }

    setReadNotificationIds(nextReadIds);
  }

  function dismissNotification(notificationId: string) {
    setReadNotificationIds((current) => {
      if (current.includes(notificationId)) {
        return current;
      }

      const next = [notificationId, ...current].slice(0, 250);

      if (notificationReadStorageKey) {
        window.localStorage.setItem(notificationReadStorageKey, JSON.stringify(next));
      }

      return next;
    });

    setDismissedNotificationIds((current) => {
      if (current.includes(notificationId)) {
        return current;
      }

      const next = [...current, notificationId];

      if (notificationDismissedStorageKey) {
        window.localStorage.setItem(notificationDismissedStorageKey, JSON.stringify(next));
      }

      return next;
    });
  }

  function toggleNotifications() {
    if (!notificationsAccessAllowed) {
      setNotificationsOpen(false);
      return;
    }

    setNotificationsOpen((current) => {
      const next = !current;

      if (
        next &&
        !notificationsLoading
      ) {
        setNotificationsReloadKey((reloadKey) => reloadKey + 1);
      }

      return next;
    });
  }

  if (hidden) {
    return <>{children}</>;
  }

  return (
    <div className={styles.shell}>
      {mobileMenuOpen ? (
        <button
          type="button"
          aria-label="Close doctor navigation"
          className={styles.overlay}
          onClick={() => setMobileMenuOpen(false)}
        />
      ) : null}

      <div className={styles.desktopActions}>
        {notificationsAccessAllowed ? (
          <NotificationBell
            containerRef={desktopNotificationWrapRef}
            notificationsOpen={notificationsOpen}
            toggleNotifications={toggleNotifications}
            unreadCount={unreadCount}
            notificationCount={unreadCount}
            canClearNotifications={unreadCount > 0}
            clearAllNotifications={clearAllNotifications}
            notificationsLoading={notificationsLoading}
            notificationsError={notificationsError}
            notifications={displayedUnreadNotifications}
            closeNotifications={() => setNotificationsOpen(false)}
            onNotificationClick={dismissNotification}
          />
        ) : null}
        <GlobalSignOutButton
          className={styles.floatingSignOutButton}
          redirectTo="/auth?type=doctor"
        />
      </div>

      <aside className={`${styles.sidebar} ${mobileMenuOpen ? styles.sidebarOpen : ''}`.trim()}>
        <div className={styles.brandBlock}>
          <Link className={styles.brand} href="/doctor">
            <span className={styles.brandMark}>
              <DoctorBrandIcon />
            </span>
            <span>SheHealy Doctor</span>
          </Link>
          <p className={styles.caption}>Clinical workspace</p>
        </div>

        <section className={styles.navSection}>
          <p className={styles.navLabel}>Workspace</p>
          <div className={styles.navList}>
            {doctorPrimaryNavItems.map((item) => (
              <NavLink key={item.href} item={item} pathname={pathname} />
            ))}
          </div>
        </section>

        <div className={styles.utilityBlock}>
          <div className={styles.profileCard}>
            <p className={styles.profileName}>Doctor console</p>
            <p className={styles.profileRole}>See today&apos;s appointments, manage availability, and keep follow-ups moving.</p>
          </div>

          <section className={styles.navSection}>
            <div className={styles.navList}>
              {doctorUtilityNavItems.map((item) => (
                <Link key={item.href} href={item.href} className={styles.utilityLink}>
                  <DoctorNavIcon icon={item.icon} />
                  <span>{item.label}</span>
                </Link>
              ))}
            </div>
          </section>

          <div className={styles.mobileOnlySignOut}>
            <GlobalSignOutButton
              className={styles.signOutButton}
              redirectTo="/auth?type=doctor"
            />
          </div>
        </div>
      </aside>

      <div className={styles.content}>
        <div className={styles.mobileBar}>
          <Link className={styles.brand} href="/doctor">
            <span className={styles.brandMark}>
              <DoctorBrandIcon />
            </span>
            <span>SheHealy Doctor</span>
          </Link>
          <div className={styles.mobileBarActions}>
            {notificationsAccessAllowed ? (
              <NotificationBell
                containerRef={mobileNotificationWrapRef}
                notificationsOpen={notificationsOpen}
                toggleNotifications={toggleNotifications}
                unreadCount={unreadCount}
                notificationCount={unreadCount}
                canClearNotifications={unreadCount > 0}
                clearAllNotifications={clearAllNotifications}
                notificationsLoading={notificationsLoading}
                notificationsError={notificationsError}
                notifications={displayedUnreadNotifications}
                closeNotifications={() => setNotificationsOpen(false)}
                onNotificationClick={dismissNotification}
              />
            ) : null}
            <button
              type="button"
              aria-expanded={mobileMenuOpen}
              aria-label={mobileMenuOpen ? 'Close doctor navigation menu' : 'Open doctor navigation menu'}
              className={styles.menuButton}
              onClick={() => setMobileMenuOpen((open) => !open)}
            >
              <span className={styles.menuIcon}>
                <span className={`${styles.menuLine} ${mobileMenuOpen ? styles.menuLineTopOpen : ''}`.trim()} />
                <span className={`${styles.menuLine} ${mobileMenuOpen ? styles.menuLineMiddleOpen : ''}`.trim()} />
                <span className={`${styles.menuLine} ${mobileMenuOpen ? styles.menuLineBottomOpen : ''}`.trim()} />
              </span>
            </button>
          </div>
        </div>

        <div className={styles.contentInner}>{children}</div>
      </div>
    </div>
  );
}
