'use client';

import Image from 'next/image';
import type { ReactNode, RefObject } from 'react';
import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

import GlobalSignOutButton from '@/src/shared/components/GlobalSignOutButton';
import type { HealieNotification } from '@/src/features/healie/lib/healiePortal';
import PhotoInitialsAvatar from '@/src/shared/components/PhotoInitialsAvatar';
import {
  healieCheckInNavItems,
  healiePrimaryNavItems,
  type HealieNavItem,
} from '@/src/features/healie/lib/healieNav';
import { resolveAuthenticatedDestination } from '@/src/shared/lib/authRouting';
import { getClientSession } from '@/src/shared/lib/clientSession';
import { markNotificationsReadInBackground } from '@/src/shared/lib/clientNotifications';
import { useNotificationRealtimeRefresh } from '@/src/shared/hooks/useNotificationRealtimeRefresh';
import {
  NOTIFICATION_CAUGHT_UP_MESSAGE,
  getNotificationRefreshMode,
  shouldShowNotificationLoadingState,
} from '@/src/shared/lib/notificationRealtime';
import { PublicSiteHeader } from '@/src/features/public/homepage/PublicSiteHeader';
import styles from '@/src/features/healie/components/HealieShell.module.css';

type NotificationsApiResponse = HealieNotification[] | { error: string };

const NOTIFICATIONS_BELL_FETCH_LIMIT = 25;
const NOTIFICATIONS_BELL_DISPLAY_LIMIT = 5;

function isActive(pathname: string, href: string): boolean {
  if (href === '/healie') {
    return pathname === '/healie';
  }

  if (href === '/healie/reports') {
    return pathname.startsWith('/healie/reports') || pathname.startsWith('/healie/report');
  }

  if (href === '/healie/chats') {
    return pathname.startsWith('/healie/chats') || pathname.startsWith('/chat');
  }

  return pathname === href || pathname.startsWith(`${href}/`);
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

function HealieNavIcon({ icon }: { icon: HealieNavItem['icon'] | 'menu' }) {
  switch (icon) {
    case 'dashboard':
      return (
        <svg className={styles.navIcon} viewBox="0 0 18 18" fill="none" aria-hidden="true">
          <rect x="2.5" y="2.5" width="5" height="5" rx="1.5" stroke="currentColor" strokeWidth="1.5" />
          <rect x="10.5" y="2.5" width="5" height="8" rx="1.5" stroke="currentColor" strokeWidth="1.5" />
          <rect x="2.5" y="10.5" width="5" height="5" rx="1.5" stroke="currentColor" strokeWidth="1.5" />
          <rect x="10.5" y="13.5" width="5" height="2" rx="1" stroke="currentColor" strokeWidth="1.5" />
        </svg>
      );
    case 'consultations':
      return (
        <svg className={styles.navIcon} viewBox="0 0 18 18" fill="none" aria-hidden="true">
          <rect x="2.5" y="3.5" width="13" height="12" rx="2" stroke="currentColor" strokeWidth="1.5" />
          <path d="M5.5 2v3M12.5 2v3M2.5 7h13" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
        </svg>
      );
    case 'activity':
      return (
        <svg className={styles.navIcon} viewBox="0 0 18 18" fill="none" aria-hidden="true">
          <path d="M3 9h2.2l1.5-3 2.6 6 1.8-4H15" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M2.5 3.5h13v11h-13z" stroke="currentColor" strokeWidth="1.5" rx="2" />
        </svg>
      );
    case 'healers':
      return (
        <svg className={styles.navIcon} viewBox="0 0 18 18" fill="none" aria-hidden="true">
          <circle cx="9" cy="5.5" r="2.5" stroke="currentColor" strokeWidth="1.5" />
          <path d="M4 15c.5-2.5 2.3-4 5-4s4.5 1.5 5 4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
          <path d="M13.5 4.5h2M14.5 3.5v2" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
        </svg>
      );
    case 'profile':
      return (
        <svg className={styles.navIcon} viewBox="0 0 18 18" fill="none" aria-hidden="true">
          <circle cx="9" cy="5.5" r="2.5" stroke="currentColor" strokeWidth="1.5" />
          <path d="M4 15c.5-2.5 2.3-4 5-4s4.5 1.5 5 4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
        </svg>
      );
    case 'checkin':
      return (
        <svg className={styles.navIcon} viewBox="0 0 18 18" fill="none" aria-hidden="true">
          <path d="M3.5 9h11M9 3.5v11" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
          <circle cx="9" cy="9" r="6.5" stroke="currentColor" strokeWidth="1.5" />
        </svg>
      );
    case 'reports':
      return (
        <svg className={styles.navIcon} viewBox="0 0 18 18" fill="none" aria-hidden="true">
          <rect x="3" y="2.5" width="12" height="13" rx="2" stroke="currentColor" strokeWidth="1.5" />
          <path d="M6 6h6M6 9h6M6 12h4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
        </svg>
      );
    case 'chats':
      return (
        <svg className={styles.navIcon} viewBox="0 0 18 18" fill="none" aria-hidden="true">
          <path d="M4 4.5h10a1.5 1.5 0 0 1 1.5 1.5v5A1.5 1.5 0 0 1 14 12.5H8l-3.5 2v-2H4A1.5 1.5 0 0 1 2.5 11V6A1.5 1.5 0 0 1 4 4.5Z" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />
          <path d="M6 8h6M6 10.5h3.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
        </svg>
      );
    case 'menu':
      return (
        <svg className={styles.navIcon} viewBox="0 0 18 18" fill="none" aria-hidden="true">
          <circle cx="3" cy="9" r="1.5" fill="currentColor" />
          <circle cx="9" cy="9" r="1.5" fill="currentColor" />
          <circle cx="15" cy="9" r="1.5" fill="currentColor" />
        </svg>
      );
    default:
      return null;
  }
}



function NavLink({ item, pathname }: { item: HealieNavItem; pathname: string }) {
  return (
    <Link
      href={item.href}
      className={`${styles.navLink} ${isActive(pathname, item.href) ? styles.navLinkActive : ''}`.trim()}
    >
      <HealieNavIcon icon={item.icon} />
      <span>{item.label}</span>
    </Link>
  );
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
            {params.unreadCount > 9 ? '9+' : params.unreadCount}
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
                  {params.unreadCount > 0 ? `${params.unreadCount} new` : `${params.notificationCount} total`}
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

          <div className={styles.notificationFooter}>
            <Link
              href="/healie/notifications"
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

export default function HealieShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [notificationsAccessAllowed, setNotificationsAccessAllowed] = useState(false);
  const [notificationsReloadKey, setNotificationsReloadKey] = useState(0);
  const [notifications, setNotifications] = useState<HealieNotification[]>([]);
  const [notificationsLoading, setNotificationsLoading] = useState(false);
  const [notificationsError, setNotificationsError] = useState<string | null>(null);
  const hasLoadedNotificationsRef = useRef(false);
  const hasLoadedNotificationsOnceRef = useRef(false);
  const notificationsLoadingRef = useRef(false);
  const pendingNotificationsRefreshRef = useRef(false);
  const desktopNotificationWrapRef = useRef<HTMLDivElement | null>(null);
  const mobileNotificationWrapRef = useRef<HTMLDivElement | null>(null);

  const [sessionChecked, setSessionChecked] = useState(false);
  const [hasSession, setHasSession] = useState(false);
  const [userName, setUserName] = useState<string | null>(null);
  const [userPhoto, setUserPhoto] = useState<string | null>(null);

  const userInitials = useMemo(() => {
    if (!userName) return 'U';
    const parts = userName.trim().split(/\s+/);
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  }, [userName]);

  useEffect(() => {
    let active = true;
    async function checkSession() {
      const session = await getClientSession();
      if (active) {
        setHasSession(Boolean(session?.access_token));
        setUserName(session?.user?.user_metadata?.full_name ?? session?.user?.email ?? null);
        setUserPhoto(session?.user?.user_metadata?.photo_url ?? null);
        setSessionChecked(true);
      }
    }
    void checkSession();
    return () => {
      active = false;
    };
  }, [pathname]);

  useEffect(() => {
    setMobileMenuOpen(false);
    setNotificationsOpen(false);
  }, [pathname]);

  const hidden =
    !pathname ||
    pathname.startsWith('/healie/auth') ||
    pathname.startsWith('/healie/onboarding') ||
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
        userEmail: session.user.email,
        nextPath: pathname,
        typeHint: 'healie',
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
    notificationsLoadingRef.current = notificationsLoading;
  }, [notificationsLoading]);

  function requestNotificationsRefresh() {
    if (getNotificationRefreshMode({ isLoading: notificationsLoadingRef.current }) === 'queue') {
      pendingNotificationsRefreshRef.current = true;
      return;
    }

    hasLoadedNotificationsRef.current = false;
    setNotificationsReloadKey((reloadKey) => reloadKey + 1);
  }

  useEffect(() => {
    if (notificationsLoading || !pendingNotificationsRefreshRef.current) {
      return;
    }

    pendingNotificationsRefreshRef.current = false;
    hasLoadedNotificationsRef.current = false;
    setNotificationsReloadKey((reloadKey) => reloadKey + 1);
  }, [notificationsLoading]);

  useEffect(() => {
    if (hidden || !notificationsAccessAllowed) {
      return;
    }

    if (!notificationsOpen && hasLoadedNotificationsRef.current) {
      return;
    }

    let active = true;

    async function loadNotifications() {
      notificationsLoadingRef.current = true;
      setNotificationsLoading(true);
      setNotificationsError(null);
      let requestTimeoutId: number | null = null;

      try {
        const session = await getClientSession();

        if (!session?.access_token) {
          return;
        }

        if (!active) {
          return;
        }

        const controller = new AbortController();
        requestTimeoutId = window.setTimeout(() => {
          controller.abort();
        }, 10000);

        const response = await fetch(
          `/api/healie/notifications?limit=${NOTIFICATIONS_BELL_FETCH_LIMIT}&unread=1`,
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
          throw new Error('error' in data ? data.error : 'Failed to load your notifications.');
        }

        setNotifications(data);
        hasLoadedNotificationsRef.current = true;
        hasLoadedNotificationsOnceRef.current = true;
      } catch (caughtError) {
        if (!active) {
          return;
        }

        setNotificationsError(
          caughtError instanceof Error && caughtError.name === 'AbortError'
            ? 'Timed out while loading notifications.'
            : caughtError instanceof Error
            ? caughtError.message
            : 'Something went wrong while loading notifications.'
        );
      } finally {
        if (requestTimeoutId !== null) {
          window.clearTimeout(requestTimeoutId);
        }

        if (active) {
          notificationsLoadingRef.current = false;
          setNotificationsLoading(false);
        }
      }
    }

    void loadNotifications();

    return () => {
      active = false;
    };
  }, [hidden, notificationsAccessAllowed, notificationsOpen, notificationsReloadKey]);

  useNotificationRealtimeRefresh({
    enabled: !hidden && notificationsAccessAllowed,
    role: 'healie',
    onRefresh: requestNotificationsRefresh,
  });

  const unreadNotifications = useMemo(
    () =>
      [...notifications]
        .filter((notification) => !notification.is_read)
        .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()),
    [notifications]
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
    markNotificationsReadInBackground('/api/healie/notifications/read', unreadNotificationIds);
    setNotifications((current) =>
      current.map((notification) =>
        unreadNotificationIds.includes(notification.id)
          ? { ...notification, is_read: true, read_at: new Date().toISOString() }
          : notification
      )
    );
  }

  function dismissNotification(notificationId: string) {
    markNotificationsReadInBackground('/api/healie/notifications/read', [notificationId]);
    setNotifications((current) =>
      current.map((notification) =>
        notification.id === notificationId
          ? { ...notification, is_read: true, read_at: new Date().toISOString() }
          : notification
      )
    );
  }

  function toggleNotifications() {
    if (!notificationsAccessAllowed) {
      setNotificationsOpen(false);
      return;
    }

    const nextNotificationsOpen = !notificationsOpen;
    setNotificationsOpen(nextNotificationsOpen);

    if (nextNotificationsOpen) {
      requestNotificationsRefresh();
    }
  }

  if (hidden) {
    return <>{children}</>;
  }

  return (
    <div className={styles.shell}>
      {mobileMenuOpen ? (
        <button
          type="button"
          aria-label="Close Healie navigation"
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
            hasLoadedNotificationsOnce={hasLoadedNotificationsOnceRef.current}
            notificationsError={notificationsError}
            notifications={displayedUnreadNotifications}
            closeNotifications={() => setNotificationsOpen(false)}
            onNotificationClick={dismissNotification}
          />
        ) : null}
        <GlobalSignOutButton className={styles.floatingSignOutButton} redirectTo="/auth" />
      </div>

      <aside className={`${styles.sidebar} ${mobileMenuOpen ? styles.sidebarOpen : ''}`.trim()}>
        <div className={styles.brandBlock}>
          <Link className={styles.brand} href="/healie">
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

        <div className={styles.websiteLinkSection}>
          <Link href="/" className={styles.websiteLink}>
            <svg className={styles.websiteLinkIcon} viewBox="0 0 18 18" fill="none" aria-hidden="true">
              <path d="M11 13.5L6.5 9 11 4.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            <span>Back to website</span>
          </Link>
        </div>

        <section className={styles.navSection}>
          <p className={styles.navLabel}>Workspace</p>
          <div className={styles.navList}>
            {healiePrimaryNavItems.map((item) => (
              <NavLink key={item.href} item={item} pathname={pathname} />
            ))}
          </div>
        </section>

        <section className={styles.navSection}>
          <p className={styles.navLabel}>Check-in</p>
          <div className={styles.navList}>
            {healieCheckInNavItems.map((item) => (
              <NavLink key={item.href} item={item} pathname={pathname} />
            ))}
          </div>
        </section>

        <div className={styles.utilityBlock}>
          <div className={styles.profileCard}>
            <p className={styles.profileName}>Healie space</p>
            <p className={styles.profileRole}>Track consultations, continue check-ins, and keep your care history in one place.</p>
          </div>

          <div className={styles.mobileOnlySignOut}>
            <GlobalSignOutButton className={styles.signOutButton} redirectTo="/auth" />
          </div>
        </div>
      </aside>

      <div className={styles.content}>
        <div className={styles.mobileBar}>
          <Link className={styles.brand} href="/healie">
            <Image
              src="/images/Logo/Shehealy-Logo.png"
              alt="SheHealy"
              width={1000}
              height={300}
              className={styles.brandLogo}
            />
            <span className={styles.brandLabel}>Healie portal</span>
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
                hasLoadedNotificationsOnce={hasLoadedNotificationsOnceRef.current}
                notificationsError={notificationsError}
                notifications={displayedUnreadNotifications}
                closeNotifications={() => setNotificationsOpen(false)}
                onNotificationClick={dismissNotification}
              />
            ) : null}
            {hasSession && sessionChecked ? (
              <Link href="/healie/profile" className={styles.mobileAvatarLink}>
                <PhotoInitialsAvatar
                  src={userPhoto}
                  initials={userInitials}
                  className={styles.mobileAvatar}
                  imageClassName={styles.mobileAvatarImage}
                />
              </Link>
            ) : null}
          </div>
        </div>

        <div className={styles.contentInner}>{children}</div>

        <nav className={styles.bottomNav} aria-label="Mobile navigation">
          <Link href="/healie" className={`${styles.bottomNavLink} ${isActive(pathname, '/healie') ? styles.bottomNavLinkActive : ''}`}>
            <HealieNavIcon icon="dashboard" />
            <span className={styles.bottomNavLabel}>Home</span>
          </Link>
          <Link href="/healie/consultations" className={`${styles.bottomNavLink} ${isActive(pathname, '/healie/consultations') ? styles.bottomNavLinkActive : ''}`}>
            <HealieNavIcon icon="consultations" />
            <span className={styles.bottomNavLabel}>Consults</span>
          </Link>
          <Link href="/eiva-session" className={`${styles.bottomNavLink} ${styles.bottomNavLinkCenter}`}>
            <div className={styles.centerIconBg}>
              <HealieNavIcon icon="checkin" />
            </div>
            <span className={styles.bottomNavLabel}>Check-in</span>
          </Link>
          <Link href="/healie/chats" className={`${styles.bottomNavLink} ${isActive(pathname, '/healie/chats') ? styles.bottomNavLinkActive : ''}`}>
            <HealieNavIcon icon="chats" />
            <span className={styles.bottomNavLabel}>Chats</span>
          </Link>
          <button
            type="button"
            className={`${styles.bottomNavLink} ${mobileMenuOpen ? styles.bottomNavLinkActive : ''}`}
            onClick={() => setMobileMenuOpen((open) => !open)}
            aria-expanded={mobileMenuOpen}
          >
            <HealieNavIcon icon="menu" />
            <span className={styles.bottomNavLabel}>Menu</span>
          </button>
        </nav>
      </div>
    </div>
  );
}
