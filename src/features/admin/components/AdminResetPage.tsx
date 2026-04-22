"use client";

import { useState, useEffect } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";

import AdminDoctorReviewPage from "@/src/features/admin/components/AdminDoctorReviewPage";
import AdminSignOutButton from "@/src/features/admin/components/AdminSignOutButton";
import AdminDashboardEnhanced from "@/src/features/admin/components/AdminDashboardEnhanced";
import AdminSystemHealthIssuesPage from "@/src/features/admin/components/AdminSystemHealthIssuesPage";
import styles from "@/src/features/admin/components/AdminSurface.module.css";

type AdminWorkspace = "dashboard" | "doctors";

export default function AdminResetPage() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const pathname = usePathname();
  const router = useRouter();
  const searchParams = useSearchParams();

  const pathSegments = (pathname ?? "").split("/").filter(Boolean);
  const pathDoctorUserId = pathSegments[1] === "doctors" ? (pathSegments[2] ?? null) : null;
  const isSystemHealthIssuesRoute =
    pathSegments[1] === "system-health" && pathSegments[2] === "issues";
  const workspaceParam = searchParams.get("workspace");
  const activeWorkspace: AdminWorkspace =
    pathSegments[1] === "doctors" || workspaceParam === "doctors"
      ? "doctors"
      : "dashboard";
  const selectedDoctorUserId = pathDoctorUserId ?? searchParams.get("doctor");

  function buildWorkspaceHref(workspace: AdminWorkspace, doctorUserId?: string | null) {
    const params = new URLSearchParams(searchParams.toString());

    if (workspace === "dashboard") {
      params.delete("workspace");
      params.delete("doctor");
    } else {
      params.set("workspace", "doctors");

      if (doctorUserId) {
        params.set("doctor", doctorUserId);
      } else {
        params.delete("doctor");
      }
    }

    const query = params.toString();
    return query ? `/admin?${query}` : "/admin";
  }

  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      const x = (e.clientX / window.innerWidth) * 100;
      const y = (e.clientY / window.innerHeight) * 100;
      document.documentElement.style.setProperty("--mouse-x", `${x}%`);
      document.documentElement.style.setProperty("--mouse-y", `${y}%`);
    };

    window.addEventListener("mousemove", handleMouseMove);
    return () => window.removeEventListener("mousemove", handleMouseMove);
  }, []);

  return (
    <main className={styles.dashboardShell}>
      {mobileMenuOpen ? (
        <button
          type="button"
          aria-label="Close admin navigation menu"
          className={styles.overlay}
          onClick={() => setMobileMenuOpen(false)}
        />
      ) : null}

      <div className={styles.dashboardLayout}>
        <aside
          className={`${styles.sidebar} ${mobileMenuOpen ? styles.sidebarOpen : ""}`.trim()}
        >
          <div className={styles.brandBlock}>
            <p className={styles.brandEyebrow}>SheHealy</p>
            <h1 className={styles.brandTitle}>Admin</h1>
          </div>

          <nav aria-label="Admin sidebar" className={styles.sidebarNav}>
            <button
              type="button"
              aria-current={activeWorkspace === "dashboard" ? "page" : undefined}
              className={`${styles.sidebarButton} ${
                activeWorkspace === "dashboard" ? styles.sidebarButtonActive : ""
              }`.trim()}
              onClick={() => {
                setMobileMenuOpen(false);
                router.replace(buildWorkspaceHref("dashboard"), { scroll: false });
              }}
            >
              Dashboard
            </button>
            <button
              type="button"
              aria-current={activeWorkspace === "doctors" ? "page" : undefined}
              className={`${styles.sidebarButton} ${
                activeWorkspace === "doctors" ? styles.sidebarButtonActive : ""
              }`.trim()}
              onClick={() => {
                setMobileMenuOpen(false);
                router.replace(buildWorkspaceHref("doctors"), { scroll: false });
              }}
            >
              Doctors
            </button>
          </nav>

          <AdminSignOutButton className={styles.sidebarButton} />
        </aside>

        <section className={styles.content}>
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

          <div className={styles.dashboardHeader}>
            <p className={styles.dashboardEyebrow}>Control center</p>
            <h2 className={styles.dashboardTitle}>Admin workspace</h2>
          </div>

          {activeWorkspace === "doctors" ? (
            <AdminDoctorReviewPage selectedDoctorUserId={selectedDoctorUserId} />
          ) : isSystemHealthIssuesRoute ? (
            <AdminSystemHealthIssuesPage />
          ) : (
            <AdminDashboardEnhanced />
          )}
        </section>
      </div>
    </main>
  );
}
