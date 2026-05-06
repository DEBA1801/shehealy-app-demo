"use client";

import type { ReactNode } from "react";
import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";

import GlobalSignOutButton from "@/src/shared/components/GlobalSignOutButton";
import {
  buildAdminAuthHref,
  hasRememberedAdminSession,
  verifyAdminSession,
} from "@/src/shared/lib/authRouting";
import { getClientSession } from "@/src/shared/lib/clientSession";
import {
  adminCouponsNavItems,
  adminPrimaryNavItems,
  type AdminNavItem,
} from "@/src/features/admin/lib/adminNav";
import {
  shouldBypassAdminShell,
  shouldRenderAdminShellChrome,
  shouldVerifyAdminShellAccess,
} from "@/src/features/admin/lib/adminShellVisibility";
import styles from "@/src/features/admin/components/AdminShell.module.css";

function isActive(
  pathname: string,
  href: string,
  searchParams: URLSearchParams,
): boolean {
  if (href === "/admin") {
    return pathname === "/admin" && searchParams.size === 0;
  }

  if (href === "/admin?workspace=doctors") {
    return pathname === "/admin" && searchParams.get("workspace") === "doctors";
  }

  if (href === "/admin?workspace=patients") {
    return (
      pathname === "/admin" && searchParams.get("workspace") === "patients"
    );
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
    case "doctors":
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
    case "patients":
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
}: {
  item: AdminNavItem;
  pathname: string;
  searchParams: URLSearchParams;
}) {
  return (
    <Link
      href={item.href}
      className={`${styles.navLink} ${isActive(pathname, item.href, searchParams) ? styles.navLinkActive : ""}`.trim()}
    >
      <AdminNavIcon icon={item.icon} />
      <span>{item.label}</span>
    </Link>
  );
}

export default function AdminShell({ children }: { children: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [hasVerifiedAdminSession, setHasVerifiedAdminSession] = useState(() =>
    hasRememberedAdminSession()
  );
  const [expandedSections, setExpandedSections] = useState<{
    [key: string]: boolean;
  }>({
    patients:
      pathname.startsWith("/admin/patients") ||
      searchParams.get("workspace") === "patients",
    coupons: pathname.startsWith("/admin/coupons"),
    appointments:
      pathname.startsWith("/admin/appointments") ||
      searchParams.get("workspace") === "appointments",
    payments:
      pathname.startsWith("/admin/payments") ||
      searchParams.get("workspace") === "payments",
  });

  const pathSegments = (pathname ?? "").split("/").filter(Boolean);
  const pathPatientUserId =
    pathSegments[1] === "patients" ? (pathSegments[2] ?? null) : null;
  const pathAppointmentId =
    pathSegments[1] === "appointments" ? (pathSegments[2] ?? null) : null;

  useEffect(() => {
    if (shouldBypassAdminShell(pathname)) {
      setHasVerifiedAdminSession(false);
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

  if (shouldBypassAdminShell(pathname)) {
    return <>{children}</>;
  }

  const renderChrome = shouldRenderAdminShellChrome({
    pathname,
    hasVerifiedAdminSession,
  });

  if (!renderChrome) {
    return <>{children}</>;
  }

  const toggleSection = (section: string) => {
    setExpandedSections((prev) => ({
      ...prev,
      [section]: !prev[section],
    }));
  };

  const getBreadcrumb = () => {
    if (pathPatientUserId) {
      return {
        label: "Patients",
        current: `Patient #${pathPatientUserId.slice(0, 8)}...`,
      };
    }
    if (searchParams.get("workspace") === "patients") {
      return { label: "Patients", current: "Patient Roster" };
    }
    if (searchParams.get("workspace") === "doctors") {
      return { label: "Doctors", current: "Doctor Directory" };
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
      return { label: "Payments", current: "Doctor payouts" };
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

  return (
    <div className={styles.shell}>
      {mobileMenuOpen ? (
        <button
          type="button"
          aria-label="Close admin navigation menu"
          className={styles.overlay}
          onClick={() => setMobileMenuOpen(false)}
        />
      ) : null}

      <>
        <aside
          className={`${styles.sidebar} ${mobileMenuOpen ? styles.sidebarOpen : ""}`.trim()}
        >
            <div className={styles.brandBlock}>
              <div className={styles.brand}>
                <div className={styles.brandMark}>
                  <AdminBrandIcon />
                </div>
                <span>Admin</span>
              </div>
              <p className={styles.caption}>Control Center</p>
            </div>

            <nav aria-label="Admin navigation" className={styles.navSection}>
              <div className={styles.navList}>
                {adminPrimaryNavItems.map((item) => {
                  const isPatients = item.label === "Patients";
                  const isCoupons = item.label === "Coupons";
                  const isAppointments = item.label === "Appointments";
                  const isPatientActive =
                    isActive(pathname, item.href, searchParams) ||
                    pathname.startsWith("/admin/patients");
                  const isCouponActive = pathname.startsWith("/admin/coupons");
                  const isAppointmentActive =
                    isActive(pathname, item.href, searchParams) ||
                    pathname.startsWith("/admin/appointments");

                  if (isPatients) {
                    return (
                      <div key={item.href}>
                        <button
                          type="button"
                          className={`${styles.navLink} ${isPatientActive ? styles.navLinkActive : ""}`.trim()}
                          onClick={() => {
                            toggleSection("patients");
                            setMobileMenuOpen(false);
                          }}
                        >
                          <AdminNavIcon icon={item.icon} />
                          <span>{item.label}</span>
                          <svg
                            className={`${styles.chevron} ${expandedSections.patients ? styles.chevronOpen : ""}`.trim()}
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
                        </button>

                        {expandedSections.patients && (
                          <div className={styles.subnavSection}>
                            <div className={styles.subnavList}>
                              <Link
                                href="/admin?workspace=patients"
                                className={`${styles.subnavLink} ${!pathPatientUserId && searchParams.get("workspace") === "patients" ? styles.subnavLinkActive : ""}`.trim()}
                                onClick={() => setMobileMenuOpen(false)}
                              >
                                <span className={styles.subnavDot} />
                                Patient roster
                              </Link>
                              <button
                                type="button"
                                disabled={!pathPatientUserId}
                                className={`${styles.subnavLink} ${pathPatientUserId ? styles.subnavLinkActive : styles.subnavLinkDisabled}`.trim()}
                                onClick={() => {
                                  if (pathPatientUserId) {
                                    window.location.href = `/admin/patients/${pathPatientUserId}`;
                                    setMobileMenuOpen(false);
                                  }
                                }}
                                title={
                                  !pathPatientUserId
                                    ? "Select a patient from the roster first"
                                    : ""
                                }
                              >
                                <span className={styles.subnavDot} />
                                Patient workspace
                                {!pathPatientUserId && (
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
                      <div key={item.href}>
                        <button
                          type="button"
                          className={`${styles.navLink} ${isCouponActive ? styles.navLinkActive : ""}`.trim()}
                          onClick={() => {
                            toggleSection("coupons");
                            setMobileMenuOpen(false);
                          }}
                        >
                          <AdminNavIcon icon={item.icon} />
                          <span>{item.label}</span>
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
                        </button>

                        {expandedSections.coupons && (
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
                        className={`${styles.navLink} ${isAppointmentActive ? styles.navLinkActive : ""}`.trim()}
                        onClick={() => setMobileMenuOpen(false)}
                      >
                        <AdminNavIcon icon={item.icon} />
                        <span>{item.label}</span>
                      </Link>
                    );
                  }

                  return (
                    <NavLink
                      key={item.href}
                      item={item}
                      pathname={pathname}
                      searchParams={searchParams}
                    />
                  );
                })}
              </div>
            </nav>

            <div className={styles.utilityBlock}>
              <GlobalSignOutButton
                className={styles.signOutButton}
                redirectTo="/admin/login"
              />
            </div>
        </aside>

        <div className={styles.mobileBar}>
            <div className={styles.mobileBrand}>
              <p className={styles.brandEyebrow}>SheHealy</p>
              <p className={styles.mobileBrandTitle}>Admin</p>
            </div>

            <div className={styles.mobileBarActions}>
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
