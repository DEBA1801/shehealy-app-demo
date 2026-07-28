"use client";

import { usePathname, useSearchParams } from "next/navigation";

import AdminHealerReviewPage from "@/src/features/admin/components/AdminHealerReviewPage";
import AdminAppointmentDetailPage from "@/src/features/admin/components/AdminAppointmentDetailPage";
import AdminAppointmentsPage from "@/src/features/admin/components/AdminAppointmentsPage";
import AdminHealieDirectoryPage from "@/src/features/admin/components/AdminHealieDirectoryPage";
import AdminHealieWorkspacePage from "@/src/features/admin/components/AdminHealieWorkspacePage";
import AdminPaymentsPage from "@/src/features/admin/components/AdminPaymentsPage";
import AdminPaymentsAnalyticsPage from "@/src/features/admin/components/AdminPaymentsAnalyticsPage";
import AdminUsersPage from "@/src/features/admin/components/AdminUsersPage";
import AdminDashboardEnhanced from "@/src/features/admin/components/AdminDashboardEnhanced";
import AdminSystemHealthIssuesPage from "@/src/features/admin/components/AdminSystemHealthIssuesPage";
import AdminAddHealerPage from "@/src/features/admin/components/AdminAddHealerPage";
import type { AdminInitialWorkspaceData } from "@/src/features/admin/lib/adminInitialWorkspaceData";

type AdminResetPageProps = {
  initialWorkspaceData?: AdminInitialWorkspaceData | null;
};

export default function AdminResetPage({
  initialWorkspaceData = null,
}: AdminResetPageProps) {
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const pathSegments = (pathname ?? "").split("/").filter(Boolean);
  const pathHealerUserId =
    pathSegments[1] === "healers" || pathSegments[1] === "healers"
      ? (pathSegments[2] ?? null)
      : null;
  const pathHealieUserId =
    pathSegments[1] === "healies" ? (pathSegments[2] ?? null) : null;
  const pathAppointmentId =
    pathSegments[1] === "appointments" ? (pathSegments[2] ?? null) : null;
  const isSystemHealthIssuesRoute =
    pathSegments[1] === "system-health" && pathSegments[2] === "issues";
  const workspaceParam = searchParams.get("workspace");
  const activeWorkspace =
    pathSegments[1] === "healers" ||
    pathSegments[1] === "healers" ||
    workspaceParam === "healers" ||
    workspaceParam === "healers"
      ? "healers"
      : pathSegments[1] === "healies" || workspaceParam === "healies"
        ? "healies"
        : pathSegments[1] === "users" || workspaceParam === "users"
          ? "users"
        : pathSegments[1] === "appointments" || workspaceParam === "appointments"
          ? "appointments"
          : workspaceParam === "payments-analytics"
            ? "payments-analytics"
            : pathSegments[1] === "payments" || workspaceParam === "payments"
              ? "payments"
              : "dashboard";
  const selectedHealerUserId = pathHealerUserId ?? searchParams.get("healer");

  return (
    <>
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          gap: "18px",
          padding: "36px",
        }}
      >
        {activeWorkspace === "dashboard" && (
          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              justifyContent: "space-between",
              alignItems: "flex-start",
              gap: "16px",
            }}
          >
            <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
              <h2
                style={{
                  fontSize: "clamp(1.8rem, 4vw, 2.8rem)",
                  fontWeight: 600,
                  letterSpacing: "-0.04em",
                  lineHeight: 0.96,
                  margin: 0,
                }}
              >
                Admin workspace
              </h2>
            </div>
            <div id="admin-workspace-header-actions" />
          </div>
        )}

        {activeWorkspace === "healers" ? (
          selectedHealerUserId === "add" ? (
            <AdminAddHealerPage />
          ) : (
            <AdminHealerReviewPage
              selectedHealerUserId={selectedHealerUserId}
              initialHealerRoster={
                initialWorkspaceData?.workspace === "healers"
                  ? initialWorkspaceData.healers
                  : null
              }
            />
          )
        ) : activeWorkspace === "healies" ? (
          pathHealieUserId ? (
            <AdminHealieWorkspacePage healieUserId={pathHealieUserId} />
          ) : (
            <AdminHealieDirectoryPage
              initialHealieRoster={
                initialWorkspaceData?.workspace === "healies"
                  ? initialWorkspaceData.healies
                  : null
              }
            />
          )
        ) : activeWorkspace === "appointments" ? (
          pathAppointmentId ? (
            <AdminAppointmentDetailPage appointmentId={pathAppointmentId} />
          ) : (
            <AdminAppointmentsPage
              initialAppointments={
                initialWorkspaceData?.workspace === "appointments"
                  ? initialWorkspaceData.appointments
                  : null
              }
            />
          )
        ) : activeWorkspace === "users" ? (
          <AdminUsersPage
            initialUsers={
              initialWorkspaceData?.workspace === "users"
                ? initialWorkspaceData.users
                : null
            }
          />
        ) : activeWorkspace === "payments-analytics" ? (
          <AdminPaymentsAnalyticsPage />
        ) : activeWorkspace === "payments" ? (
          <AdminPaymentsPage
            initialPayouts={
              initialWorkspaceData?.workspace === "payments"
                ? initialWorkspaceData.payments
                : null
            }
          />
        ) : isSystemHealthIssuesRoute ? (
          <AdminSystemHealthIssuesPage
            initialIssuesPage={
              initialWorkspaceData?.workspace === "system_health_issues"
                ? initialWorkspaceData.systemHealthIssues
                : null
            }
          />
        ) : (
          <AdminDashboardEnhanced
            initialDashboardData={
              initialWorkspaceData?.workspace === "dashboard"
                ? initialWorkspaceData.dashboard
                : null
            }
          />
        )}
      </div>
    </>
  );
}
