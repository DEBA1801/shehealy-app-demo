"use client";

import type { ReactNode, RefObject } from "react";
import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";

import type { AdminNotification } from "@/src/features/admin/lib/adminNotifications";
import GlobalSignOutButton from "@/src/shared/components/GlobalSignOutButton";
import {
  buildAdminAuthHref,
  hasRememberedAdminSession,
  verifyAdminSession,
} from "@/src/shared/lib/authRouting";
import { getClientSession } from "@/src/shared/lib/clientSession";
import { markNotificationsReadInBackground } from "@/src/shared/lib/clientNotifications";
import {
  getNotificationRefreshMode,
  NOTIFICATION_CAUGHT_UP_MESSAGE,
} from "@/src/shared/lib/notificationRealtime";
import { useNotificationRealtimeRefresh } from "@/src/shared/hooks/useNotificationRealtimeRefresh";
import {
  adminCouponsNavItems,
  adminPaymentsNavItems,
  adminPrimaryNavItems,
  adminNavGroups,
  type AdminNavItem,
} from "@/src/features/admin/lib/adminNav";
import {
  shouldBypassAdminShell,
  shouldRenderAdminShellChrome,
  shouldVerifyAdminShellAccess,
} from "@/src/features/admin/lib/adminShellVisibility";
import styles from "@/src/features/admin/components/AdminShell.module.css";

const NOTIFICATIONS_BELL_FETCH_LIMIT = 5;

function formatNotificationTimestamp(timestamp: string): string {
  const date = new Date(timestamp);

  if (Number.isNaN(date.getTime())) {
    return "Recently";
  }

  return new Intl.DateTimeFormat("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Kolkata",
  }).format(date);
}

function NotificationBell(params: {
  containerRef: RefObject<HTMLDivElement | null>;
  notificationsOpen: boolean;
  toggleNotifications: () => void;
  unreadCount: number;
  notificationsLoading: boolean;
  notificationsError: string | null;
  notifications: AdminNotification[];
  closeNotifications: () => void;
  onNotificationClick: (notificationId: string) => void;
}) {
  return (
    <div ref={params.containerRef} className={styles.notificationWrap}>
      <button
        type="button"
        aria-expanded={params.notificationsOpen}
        aria-label="Open admin notifications"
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
        <div className={styles.notificationDropdown} role="dialog" aria-label="Admin notifications">
          <div className={styles.notificationContent}>
            {params.notificationsLoading ? (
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
              <p className={styles.notificationEmpty}>{NOTIFICATION_CAUGHT_UP_MESSAGE}</p>
            )}
          </div>

          <div className={styles.notificationFooter}>
            <Link
              href="/admin/notifications"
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

function isActive(
  pathname: string,
  href: string,
  searchParams: URLSearchParams,
): boolean {
  if (href === "/admin") {
    return pathname === "/admin" && searchParams.size === 0;
  }

  if (href === "/admin?workspace=healers") {
    return (
      pathname === "/admin" &&
      (searchParams.get("workspace") === "healers" ||
        searchParams.get("workspace") === "healers")
    );
  }

  if (href === "/admin?workspace=healies") {
    return (
      pathname === "/admin" && searchParams.get("workspace") === "healies"
    );
  }

  if (href === "/admin?workspace=users") {
    return pathname === "/admin" && searchParams.get("workspace") === "users";
  }

  if (href === "/admin?workspace=appointments") {
    return (
      pathname === "/admin" && searchParams.get("workspace") === "appointments"
    );
  }

  if (href === "/admin?workspace=payments") {
    return pathname === "/admin" && searchParams.get("workspace") === "payments";
  }

  return pathname === href || pathname.startsWith(`${href}/`);
}

function AdminNavIcon({ icon }: Pick<AdminNavItem, "icon">) {
  switch (icon) {
    case "dashboard":
      return (
        <svg
          className={styles.navIcon}
          viewBox="0 0 18 18"
          fill="none"
          aria-hidden="true"
        >
          <rect
            x="2.5"
            y="2.5"
            width="5"
            height="5"
            rx="1.5"
            stroke="currentColor"
            strokeWidth="1.5"
          />
          <rect
            x="10.5"
            y="2.5"
            width="5"
            height="8"
            rx="1.5"
            stroke="currentColor"
            strokeWidth="1.5"
          />
          <rect
            x="2.5"
            y="10.5"
            width="5"
            height="5"
            rx="1.5"
            stroke="currentColor"
            strokeWidth="1.5"
          />
          <rect
            x="10.5"
            y="13.5"
            width="5"
            height="2"
            rx="1"
            stroke="currentColor"
            strokeWidth="1.5"
          />
        </svg>
      );
    case "healers":
      return (
        <svg
          className={styles.navIcon}
          viewBox="0 0 18 18"
          fill="none"
          aria-hidden="true"
        >
          <circle
            cx="9"
            cy="5.5"
            r="2.5"
            stroke="currentColor"
            strokeWidth="1.5"
          />
          <path
            d="M4 15c.5-2.5 2.3-4 5-4s4.5 1.5 5 4"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
          />
          <path
            d="M13.5 4.5h2M14.5 3.5v2"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
          />
        </svg>
      );
    case "healies":
      return (
        <svg
          className={styles.navIcon}
          viewBox="0 0 18 18"
          fill="none"
          aria-hidden="true"
        >
          <circle
            cx="6"
            cy="6"
            r="2.25"
            stroke="currentColor"
            strokeWidth="1.5"
          />
          <circle
            cx="12.5"
            cy="7.5"
            r="1.75"
            stroke="currentColor"
            strokeWidth="1.5"
          />
          <path
            d="M2.5 15c.4-2.2 1.9-3.5 4.2-3.5 2.4 0 3.9 1.3 4.3 3.5"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
          />
          <path
            d="M10 15c.2-1.5 1.2-2.5 2.8-2.5 1.5 0 2.5.9 2.7 2.5"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
          />
        </svg>
      );
    case "users":
      return (
        <svg
          className={styles.navIcon}
          viewBox="0 0 18 18"
          fill="none"
          aria-hidden="true"
        >
          <circle
            cx="6"
            cy="6"
            r="2.25"
            stroke="currentColor"
            strokeWidth="1.5"
          />
          <circle
            cx="12.5"
            cy="6.5"
            r="1.75"
            stroke="currentColor"
            strokeWidth="1.5"
          />
          <path
            d="M2.5 15c.4-2.2 1.9-3.5 4.2-3.5 2.4 0 3.9 1.3 4.3 3.5"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
          />
          <path
            d="M10 14.5c.2-1.4 1.2-2.3 2.8-2.3 1.5 0 2.5.8 2.7 2.3"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
          />
        </svg>
      );
    case "coupons":
      return (
        <svg
          className={styles.navIcon}
          viewBox="0 0 18 18"
          fill="none"
          aria-hidden="true"
        >
          <path
            d="M3.25 6.5h11.5v7a1.75 1.75 0 0 1-1.75 1.75H5A1.75 1.75 0 0 1 3.25 13.5z"
            stroke="currentColor"
            strokeWidth="1.5"
          />
          <path
            d="M3.25 6.5 6 3.75h6l2.75 2.75"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M9 6.5v8.75"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
          />
        </svg>
      );
    case "donations":
      return (
        <svg
          className={styles.navIcon}
          aria-hidden="true"
          viewBox="0 0 24 24"
        >
          <path
            d="M12 21s-7-4.6-7-10.2A4.8 4.8 0 0 1 13.2 7.4 4.8 4.8 0 0 1 21 10.8C21 16.4 12 21 12 21Z"
            fill="none"
            stroke="currentColor"
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth="1.8"
          />
        </svg>
      );
    case "appointments":
      return (
        <svg
          className={styles.navIcon}
          viewBox="0 0 18 18"
          fill="none"
          aria-hidden="true"
        >
          <rect
            x="3"
            y="3.5"
            width="12"
            height="11.5"
            rx="2"
            stroke="currentColor"
            strokeWidth="1.5"
          />
          <path
            d="M6 2.5v3M12 2.5v3M3.5 7.25h11"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
          />
          <path
            d="m6.5 11 1.5 1.5 3.5-3.75"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );
    case "payments":
      return (
        <svg
          className={styles.navIcon}
          viewBox="0 0 18 18"
          fill="none"
          aria-hidden="true"
        >
          <rect
            x="2.75"
            y="4.25"
            width="12.5"
            height="9.5"
            rx="2"
            stroke="currentColor"
            strokeWidth="1.5"
          />
          <path
            d="M3.25 7.25h11.5M6 11h2.5"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
          />
        </svg>
      );
    default:
      return null;
  }
}

function AdminBrandIcon() {
  return (
    <svg
      className={styles.brandIcon}
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
    >
      <path
        d="M12 20.25s-6.75-4.2-6.75-9.18A3.82 3.82 0 0 1 9.07 7.25c1.18 0 2.3.55 2.93 1.48.63-.93 1.75-1.48 2.93-1.48a3.82 3.82 0 0 1 3.82 3.82c0 4.98-6.75 9.18-6.75 9.18Z"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="1.7"
      />
    </svg>
  );
}

function NavLink({
  item,
  pathname,
  searchParams,
  isCollapsed = false,
}: {
  item: AdminNavItem;
  pathname: string;
  searchParams: URLSearchParams;
  isCollapsed?: boolean;
}) {
  return (
    <Link
      href={item.href}
      className={`${styles.navLink} ${isActive(pathname, item.href, searchParams) ? styles.navLinkActive : ""}`.trim()}
      style={isCollapsed ? { width: "100%", justifyContent: "center" } : {}}
    >
      <AdminNavIcon icon={item.icon} />
      {!isCollapsed && <span>{item.label}</span>}
    </Link>
  );
}

export default function AdminShell({ children }: { children: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [isCollapsed, setIsCollapsed] = useState<boolean>(() => {
    if (typeof window !== "undefined") {
      return localStorage.getItem("shehealy:admin:sidebar-collapsed") === "true";
    }
    return false;
  });

  const toggleSidebar = () => {
    setIsCollapsed((prev) => {
      const next = !prev;
      if (typeof window !== "undefined") {
        localStorage.setItem("shehealy:admin:sidebar-collapsed", String(next));
      }
      return next;
    });
  };

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [notifications, setNotifications] = useState<AdminNotification[]>([]);
  const [notificationsLoading, setNotificationsLoading] = useState(false);
  const [notificationsError, setNotificationsError] = useState<string | null>(null);
  const [notificationsReloadKey, setNotificationsReloadKey] = useState(0);
  const [hasVerifiedAdminSession, setHasVerifiedAdminSession] = useState(() =>
    hasRememberedAdminSession()
  );
  const notificationsLoadingRef = useRef(false);
  const pendingNotificationsRefreshRef = useRef(false);
  const hasLoadedNotificationsRef = useRef(false);
  const desktopNotificationWrapRef = useRef<HTMLDivElement | null>(null);
  const mobileNotificationWrapRef = useRef<HTMLDivElement | null>(null);
  const [expandedSections, setExpandedSections] = useState<{
    [key: string]: boolean;
  }>({
    healers:
      pathname.startsWith("/admin/healers") ||
      searchParams.get("workspace") === "healers",
    healies:
      pathname.startsWith("/admin/healies") ||
      searchParams.get("workspace") === "healies",
    coupons: pathname.startsWith("/admin/coupons"),
    appointments:
      pathname.startsWith("/admin/appointments") ||
      searchParams.get("workspace") === "appointments",
    payments:
      pathname.startsWith("/admin/payments") ||
      searchParams.get("workspace") === "payments",
  });

  const pathSegments = (pathname ?? "").split("/").filter(Boolean);
  const pathHealerUserId =
    pathSegments[1] === "healers" ? (pathSegments[2] ?? null) : null;
  const selectedHealerUserId = pathHealerUserId ?? searchParams.get("healer");
  const pathHealieUserId =
    pathSegments[1] === "healies" ? (pathSegments[2] ?? null) : null;
  const pathAppointmentId =
    pathSegments[1] === "appointments" ? (pathSegments[2] ?? null) : null;

  useEffect(() => {
    if (shouldBypassAdminShell(pathname)) {
      setHasVerifiedAdminSession(false);
      setNotificationsOpen(false);
      return;
    }

    if (
      !shouldVerifyAdminShellAccess({
        pathname,
        hasVerifiedAdminSession,
      })
    ) {
      return;
    }

    let active = true;

    async function verifyShellAccess() {
      const session = await getClientSession({ forceRefresh: true });

      if (!active) {
        return;
      }

      if (!session?.access_token) {
        router.replace(buildAdminAuthHref(pathname ?? "/admin"));
        return;
      }

      const hasAdminAccess = await verifyAdminSession(session.access_token);

      if (!active) {
        return;
      }

      if (!hasAdminAccess) {
        router.replace(buildAdminAuthHref(pathname ?? "/admin"));
        return;
      }

      setHasVerifiedAdminSession(true);
    }

    void verifyShellAccess();

    return () => {
      active = false;
    };
  }, [hasVerifiedAdminSession, pathname, router]);

  const renderChrome = shouldRenderAdminShellChrome({
    pathname,
    hasVerifiedAdminSession,
  });

  const toggleSection = (section: string) => {
    setExpandedSections((prev) => ({
      ...prev,
      [section]: !prev[section],
    }));
  };

  const getBreadcrumb = () => {
    if (pathHealieUserId) {
      return {
        label: "Healies",
        current: `Healie #${pathHealieUserId.slice(0, 8)}...`,
      };
    }
    if (searchParams.get("workspace") === "healies") {
      return { label: "Healies", current: "Healie Directory" };
    }
    if (
      searchParams.get("workspace") === "healers" ||
      searchParams.get("workspace") === "healers"
    ) {
      return { label: "Healers", current: "Healer Directory" };
    }
    if (pathAppointmentId) {
      return {
        label: "Appointments",
        current: `Appointment #${pathAppointmentId.slice(0, 8)}...`,
      };
    }
    if (
      searchParams.get("workspace") === "appointments" ||
      pathname === "/admin/appointments"
    ) {
      return { label: "Appointments", current: "Appointment roster" };
    }
    if (
      searchParams.get("workspace") === "payments" ||
      pathname === "/admin/payments"
    ) {
      return { label: "Payments", current: "Healer payouts" };
    }
    if (pathname === "/admin/coupons") {
      return { label: "Coupons", current: "Discount coupons" };
    }
    if (pathname === "/admin/coupons/add-new") {
      return { label: "Coupons", current: "Add new coupon" };
    }
    if (pathname.startsWith("/admin/coupons/") && pathname.endsWith("/edit")) {
      return { label: "Coupons", current: "Edit coupon" };
    }
    return null;
  };

  const breadcrumb = getBreadcrumb();
  const notificationsAccessAllowed = hasVerifiedAdminSession;

  useEffect(() => {
    setMobileMenuOpen(false);
    setNotificationsOpen(false);
  }, [pathname]);

  useEffect(() => {
    notificationsLoadingRef.current = notificationsLoading;
  }, [notificationsLoading]);

  function requestNotificationsRefresh() {
    if (getNotificationRefreshMode({ isLoading: notificationsLoadingRef.current }) === "queue") {
      pendingNotificationsRefreshRef.current = true;
      return;
    }

    hasLoadedNotificationsRef.current = false;
    setNotificationsReloadKey((current) => current + 1);
  }

  useEffect(() => {
    if (notificationsLoading || !pendingNotificationsRefreshRef.current) {
      return;
    }

    pendingNotificationsRefreshRef.current = false;
    hasLoadedNotificationsRef.current = false;
    setNotificationsReloadKey((current) => current + 1);
  }, [notificationsLoading]);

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
    if (!notificationsAccessAllowed) {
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

        const controller = new AbortController();
        requestTimeoutId = window.setTimeout(() => controller.abort(), 10000);

        const response = await fetch(
          `/api/admin/notifications?limit=${NOTIFICATIONS_BELL_FETCH_LIMIT}&unread=1`,
          {
            headers: {
              Authorization: `Bearer ${session.access_token}`,
            },
            signal: controller.signal,
          },
        );

        const data = (await response.json()) as AdminNotification[] | { error: string };

        if (!active) {
          return;
        }

        if (!response.ok || "error" in data) {
          throw new Error("error" in data ? data.error : "Failed to load admin notifications.");
        }

        setNotifications(data);
        hasLoadedNotificationsRef.current = true;
      } catch (caughtError) {
        if (!active) {
          return;
        }

        setNotificationsError(
          caughtError instanceof Error && caughtError.name === "AbortError"
            ? "Timed out while loading admin notifications."
            : caughtError instanceof Error
              ? caughtError.message
              : "Something went wrong while loading admin notifications.",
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
  }, [notificationsAccessAllowed, notificationsOpen, notificationsReloadKey]);

  useNotificationRealtimeRefresh({
    enabled: notificationsAccessAllowed,
    role: "admin",
    onRefresh: requestNotificationsRefresh,
  });

  const unreadNotifications = useMemo(
    () =>
      [...notifications]
        .filter((notification) => !notification.is_read)
        .sort(
          (a, b) =>
            new Date(b.created_at).getTime() - new Date(a.created_at).getTime(),
        ),
    [notifications],
  );

  function dismissNotification(notificationId: string) {
    markNotificationsReadInBackground("/api/admin/notifications/read", [notificationId]);
    setNotifications((current) =>
      current.map((notification) =>
        notification.id === notificationId
          ? { ...notification, is_read: true, read_at: new Date().toISOString() }
          : notification,
      ),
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

  if (shouldBypassAdminShell(pathname)) {
    return <>{children}</>;
  }

  if (!renderChrome) {
    return <>{children}</>;
  }

  return (
    <div className={`${styles.shell} ${isCollapsed ? styles.shellCollapsed : ""}`.trim()}>
      {mobileMenuOpen ? (
        <button
          type="button"
          aria-label="Close admin navigation menu"
          className={styles.overlay}
          onClick={() => setMobileMenuOpen(false)}
        />
      ) : null}

      {notificationsAccessAllowed ? (
        <div className={styles.desktopActions}>
          <NotificationBell
            containerRef={desktopNotificationWrapRef}
            notificationsOpen={notificationsOpen}
            toggleNotifications={toggleNotifications}
            unreadCount={unreadNotifications.length}
            notificationsLoading={notificationsLoading}
            notificationsError={notificationsError}
            notifications={unreadNotifications}
            closeNotifications={() => setNotificationsOpen(false)}
            onNotificationClick={dismissNotification}
          />
        </div>
      ) : null}

      <>
        <aside
          className={`${styles.sidebar} ${mobileMenuOpen ? styles.sidebarOpen : ""} ${isCollapsed ? styles.sidebarCollapsed : ""}`.trim()}
        >
            <div className={styles.brandBlock}>
              <div className={styles.brand} style={isCollapsed ? { justifyContent: "center" } : {}}>
                <div className={styles.brandMark}>
                  <AdminBrandIcon />
                </div>
                {!isCollapsed && <span>Admin</span>}
              </div>
              {!isCollapsed && <p className={styles.caption}>Control Center</p>}
            </div>

            <nav aria-label="Admin navigation" className={styles.navSection}>
              {adminNavGroups.map((group) => (
                <div key={group.title} className={styles.navGroup} style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                  {!isCollapsed && (
                    <h4 className={styles.navLabel} style={{ marginTop: "12px", marginBottom: "4px" }}>
                      {group.title}
                    </h4>
                  )}
                  <div className={styles.navList}>
                    {group.items.map((item) => {
                      const isHealers = item.label === "Healers";
                      const isHealies = item.label === "Healies";
                      const isCoupons = item.label === "Coupons";
                      const isAppointments = item.label === "Appointments";
                      const isPayments = item.label === "Payments";
                      const isHealerActive =
                        isActive(pathname, item.href, searchParams) ||
                        pathname.startsWith("/admin/healers");
                      const isHealieActive =
                        isActive(pathname, item.href, searchParams) ||
                        pathname.startsWith("/admin/healies");
                      const isCouponActive = pathname.startsWith("/admin/coupons");
                      const isAppointmentActive =
                        isActive(pathname, item.href, searchParams) ||
                        pathname.startsWith("/admin/appointments");
                      const isPaymentActive =
                        isActive(pathname, item.href, searchParams) ||
                        pathname.startsWith("/admin/payments") ||
                        searchParams.get("workspace") === "payments-analytics";

                      if (isHealers) {
                        const isAddActive = selectedHealerUserId === "add";
                        const isListActive = !selectedHealerUserId && (searchParams.get("workspace") === "healers" || pathname.endsWith("/healers"));
                        return (
                          <div key={item.href} title={isCollapsed ? item.label : undefined}>
                            <button
                              type="button"
                              className={`${styles.navLink} ${isHealerActive ? styles.navLinkActive : ""}`.trim()}
                              onClick={() => {
                                toggleSection("healers");
                                setMobileMenuOpen(false);
                              }}
                              style={isCollapsed ? { width: "100%", justifyContent: "center" } : {}}
                            >
                              <AdminNavIcon icon={item.icon} />
                              {!isCollapsed && <span>{item.label}</span>}
                              {!isCollapsed && (
                                <svg
                                  className={`${styles.chevron} ${expandedSections.healers ? styles.chevronOpen : ""}`.trim()}
                                  viewBox="0 0 18 18"
                                  fill="none"
                                  aria-hidden="true"
                                >
                                  <path
                                    d="M6 7l3 3 3-3"
                                    stroke="currentColor"
                                    strokeWidth="1.5"
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                  />
                                </svg>
                              )}
                            </button>

                            {!isCollapsed && expandedSections.healers && (
                              <div className={styles.subnavSection}>
                                <div className={styles.subnavList}>
                                  <Link
                                    href="/admin?workspace=healers"
                                    className={`${styles.subnavLink} ${isListActive ? styles.subnavLinkActive : ""}`.trim()}
                                    onClick={() => setMobileMenuOpen(false)}
                                  >
                                    <span className={styles.subnavDot} />
                                    Healer directory
                                  </Link>
                                  <Link
                                    href="/admin/healers/add"
                                    className={`${styles.subnavLink} ${isAddActive ? styles.subnavLinkActive : ""}`.trim()}
                                    onClick={() => setMobileMenuOpen(false)}
                                  >
                                    <span className={styles.subnavDot} />
                                    Add Healer
                                  </Link>
                                </div>
                              </div>
                            )}
                          </div>
                        );
                      }

                      if (isHealies) {
                        return (
                          <div key={item.href} title={isCollapsed ? item.label : undefined}>
                            <button
                              type="button"
                              className={`${styles.navLink} ${isHealieActive ? styles.navLinkActive : ""}`.trim()}
                              onClick={() => {
                                toggleSection("healies");
                                setMobileMenuOpen(false);
                              }}
                              style={isCollapsed ? { width: "100%", justifyContent: "center" } : {}}
                            >
                              <AdminNavIcon icon={item.icon} />
                              {!isCollapsed && <span>{item.label}</span>}
                              {!isCollapsed && (
                                <svg
                                  className={`${styles.chevron} ${expandedSections.healies ? styles.chevronOpen : ""}`.trim()}
                                  viewBox="0 0 18 18"
                                  fill="none"
                                  aria-hidden="true"
                                >
                                  <path
                                    d="M6 7l3 3 3-3"
                                    stroke="currentColor"
                                    strokeWidth="1.5"
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                  />
                                </svg>
                              )}
                            </button>

                            {!isCollapsed && expandedSections.healies && (
                              <div className={styles.subnavSection}>
                                <div className={styles.subnavList}>
                                  <Link
                                    href="/admin?workspace=healies"
                                    className={`${styles.subnavLink} ${!pathHealieUserId && searchParams.get("workspace") === "healies" ? styles.subnavLinkActive : ""}`.trim()}
                                    onClick={() => setMobileMenuOpen(false)}
                                  >
                                    <span className={styles.subnavDot} />
                                    Healie Directory
                                  </Link>
                                  <button
                                    type="button"
                                    disabled={!pathHealieUserId}
                                    className={`${styles.subnavLink} ${pathHealieUserId ? styles.subnavLinkActive : styles.subnavLinkDisabled}`.trim()}
                                    onClick={() => {
                                      if (pathHealieUserId) {
                                        window.location.href = `/admin/healies/${pathHealieUserId}`;
                                        setMobileMenuOpen(false);
                                      }
                                    }}
                                    title={
                                      !pathHealieUserId
                                        ? "Select a Healie from the directory first"
                                        : ""
                                    }
                                  >
                                    <span className={styles.subnavDot} />
                                    Healie workspace
                                    {!pathHealieUserId && (
                                      <svg
                                        className={styles.lockIcon}
                                        viewBox="0 0 16 16"
                                        fill="none"
                                        aria-hidden="true"
                                      >
                                        <rect
                                          x="4"
                                          y="7"
                                          width="8"
                                          height="6"
                                          rx="1"
                                          stroke="currentColor"
                                          strokeWidth="1.2"
                                        />
                                        <path
                                          d="M6 7V5a2 2 0 1 1 4 0v2"
                                          stroke="currentColor"
                                          strokeWidth="1.2"
                                          strokeLinecap="round"
                                        />
                                      </svg>
                                    )}
                                  </button>
                                </div>
                              </div>
                            )}
                          </div>
                        );
                      }

                      if (isCoupons) {
                        return (
                          <div key={item.href} title={isCollapsed ? item.label : undefined}>
                            <button
                              type="button"
                              className={`${styles.navLink} ${isCouponActive ? styles.navLinkActive : ""}`.trim()}
                              onClick={() => {
                                toggleSection("coupons");
                                setMobileMenuOpen(false);
                              }}
                              style={isCollapsed ? { width: "100%", justifyContent: "center" } : {}}
                            >
                              <AdminNavIcon icon={item.icon} />
                              {!isCollapsed && <span>{item.label}</span>}
                              {!isCollapsed && (
                                <svg
                                  className={`${styles.chevron} ${expandedSections.coupons ? styles.chevronOpen : ""}`.trim()}
                                  viewBox="0 0 18 18"
                                  fill="none"
                                  aria-hidden="true"
                                >
                                  <path
                                    d="M6 7l3 3 3-3"
                                    stroke="currentColor"
                                    strokeWidth="1.5"
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                  />
                                </svg>
                              )}
                            </button>

                            {!isCollapsed && expandedSections.coupons && (
                              <div className={styles.subnavSection}>
                                <div className={styles.subnavList}>
                                  {adminCouponsNavItems.map((subnavItem) => {
                                    const isSubnavActive =
                                      subnavItem.href === "/admin/coupons"
                                        ? pathname === "/admin/coupons"
                                        : pathname === subnavItem.href;

                                    return (
                                      <Link
                                        key={subnavItem.href}
                                        href={subnavItem.href}
                                        className={`${styles.subnavLink} ${isSubnavActive ? styles.subnavLinkActive : ""}`.trim()}
                                        onClick={() => setMobileMenuOpen(false)}
                                      >
                                        <span className={styles.subnavDot} />
                                        {subnavItem.label}
                                      </Link>
                                    );
                                  })}
                                </div>
                              </div>
                            )}
                          </div>
                        );
                      }

                      if (isAppointments) {
                        return (
                          <Link
                            key={item.href}
                            href={item.href}
                            title={isCollapsed ? item.label : undefined}
                            className={`${styles.navLink} ${isAppointmentActive ? styles.navLinkActive : ""}`.trim()}
                            onClick={() => setMobileMenuOpen(false)}
                            style={isCollapsed ? { width: "100%", justifyContent: "center" } : {}}
                          >
                            <AdminNavIcon icon={item.icon} />
                            {!isCollapsed && <span>{item.label}</span>}
                          </Link>
                        );
                      }

                      if (isPayments) {
                        return (
                          <div key={item.href} title={isCollapsed ? item.label : undefined}>
                            <button
                              type="button"
                              className={`${styles.navLink} ${isPaymentActive ? styles.navLinkActive : ""}`.trim()}
                              onClick={() => {
                                toggleSection("payments");
                                setMobileMenuOpen(false);
                              }}
                              style={isCollapsed ? { width: "100%", justifyContent: "center" } : {}}
                            >
                              <AdminNavIcon icon={item.icon} />
                              {!isCollapsed && <span>{item.label}</span>}
                              {!isCollapsed && (
                                <svg
                                  className={`${styles.chevron} ${expandedSections.payments ? styles.chevronOpen : ""}`.trim()}
                                  viewBox="0 0 18 18"
                                  fill="none"
                                  aria-hidden="true"
                                >
                                  <path
                                    d="M6 7l3 3 3-3"
                                    stroke="currentColor"
                                    strokeWidth="1.5"
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                  />
                                </svg>
                              )}
                            </button>

                            {!isCollapsed && expandedSections.payments && (
                              <div className={styles.subnavSection}>
                                <div className={styles.subnavList}>
                                  {adminPaymentsNavItems.map((subnavItem) => {
                                    const isSubnavActive =
                                      subnavItem.href === "/admin?workspace=payments"
                                        ? searchParams.get("workspace") === "payments" || (!searchParams.get("workspace") && pathname === "/admin/payments")
                                        : searchParams.get("workspace") === "payments-analytics";

                                    return (
                                      <Link
                                        key={subnavItem.href}
                                        href={subnavItem.href}
                                        className={`${styles.subnavLink} ${isSubnavActive ? styles.subnavLinkActive : ""}`.trim()}
                                        onClick={() => setMobileMenuOpen(false)}
                                      >
                                        <span className={styles.subnavDot} />
                                        {subnavItem.label}
                                      </Link>
                                    );
                                  })}
                                </div>
                              </div>
                            )}
                          </div>
                        );
                      }

                      return (
                        <div key={item.href} title={isCollapsed ? item.label : undefined} style={isCollapsed ? { width: "100%" } : {}}>
                          <NavLink
                            item={item}
                            pathname={pathname}
                            searchParams={searchParams}
                            isCollapsed={isCollapsed}
                          />
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}
            </nav>

            <div className={styles.utilityBlock} style={{ display: "flex", flexDirection: "column", gap: "10px", width: "100%", marginTop: "auto" }}>
              <button
                type="button"
                className={styles.collapseButton}
                onClick={toggleSidebar}
                aria-label={isCollapsed ? "Expand sidebar" : "Collapse sidebar"}
                style={{ width: "100%" }}
              >
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" style={{ width: "16px", height: "16px" }} aria-hidden="true">
                  {isCollapsed ? (
                    <path d="M13 5l7 7-7 7M5 5l7 7-7 7" strokeLinecap="round" strokeLinejoin="round" />
                  ) : (
                    <path d="M11 19l-7-7 7-7M19 19l-7-7 7-7" strokeLinecap="round" strokeLinejoin="round" />
                  )}
                </svg>
              </button>
              <GlobalSignOutButton
                className={styles.signOutButton}
                redirectTo="/admin/login"
                idleLabel={
                  isCollapsed ? (
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" style={{ width: "18px", height: "18px" }} aria-hidden="true">
                      <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  ) : (
                    "Log out"
                  )
                }
                pendingLabel={isCollapsed ? "..." : "Logging out..."}
                style={isCollapsed ? { padding: "0", justifyContent: "center", width: "100%" } : {}}
              />
            </div>
        </aside>

        <div className={styles.mobileBar}>
            <div className={styles.mobileBrand}>
              <p className={styles.brandEyebrow}>SheHealy</p>
              <p className={styles.mobileBrandTitle}>Admin</p>
            </div>

            <div className={styles.mobileBarActions}>
              {notificationsAccessAllowed ? (
                <NotificationBell
                  containerRef={mobileNotificationWrapRef}
                  notificationsOpen={notificationsOpen}
                  toggleNotifications={toggleNotifications}
                  unreadCount={unreadNotifications.length}
                  notificationsLoading={notificationsLoading}
                  notificationsError={notificationsError}
                  notifications={unreadNotifications}
                  closeNotifications={() => setNotificationsOpen(false)}
                  onNotificationClick={dismissNotification}
                />
              ) : null}
              <button
                type="button"
                aria-expanded={mobileMenuOpen}
                aria-label={
                  mobileMenuOpen
                    ? "Close admin navigation menu"
                    : "Open admin navigation menu"
                }
                className={styles.menuButton}
                onClick={() => setMobileMenuOpen((open) => !open)}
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
      </>

      <div className={styles.content}>
        {breadcrumb && (
          <div className={styles.breadcrumb}>
            <span className={styles.breadcrumbLabel}>{breadcrumb.label}</span>
            <svg
              className={styles.breadcrumbSeparator}
              viewBox="0 0 18 18"
              fill="none"
              aria-hidden="true"
            >
              <path
                d="M7 4l4 5-4 5"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
            <span className={styles.breadcrumbCurrent}>
              {breadcrumb.current}
            </span>
          </div>
        )}
        {children}
      </div>
    </div>
  );
}
