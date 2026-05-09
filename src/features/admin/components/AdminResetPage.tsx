"use client";

import { usePathname, useSearchParams } from "next/navigation";

import AdminDoctorReviewPage from "@/src/features/admin/components/AdminDoctorReviewPage";
import AdminAppointmentDetailPage from "@/src/features/admin/components/AdminAppointmentDetailPage";
import AdminAppointmentsPage from "@/src/features/admin/components/AdminAppointmentsPage";
import AdminPatientDirectoryPage from "@/src/features/admin/components/AdminPatientDirectoryPage";
import AdminPatientWorkspacePage from "@/src/features/admin/components/AdminPatientWorkspacePage";
import AdminPaymentsPage from "@/src/features/admin/components/AdminPaymentsPage";
import AdminDashboardEnhanced from "@/src/features/admin/components/AdminDashboardEnhanced";
import AdminSystemHealthIssuesPage from "@/src/features/admin/components/AdminSystemHealthIssuesPage";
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
  const pathDoctorUserId =
    pathSegments[1] === "doctors" ? (pathSegments[2] ?? null) : null;
  const pathPatientUserId =
    pathSegments[1] === "patients" ? (pathSegments[2] ?? null) : null;
  const pathAppointmentId =
    pathSegments[1] === "appointments" ? (pathSegments[2] ?? null) : null;
  const isSystemHealthIssuesRoute =
    pathSegments[1] === "system-health" && pathSegments[2] === "issues";
  const workspaceParam = searchParams.get("workspace");
  const activeWorkspace =
    pathSegments[1] === "doctors" || workspaceParam === "doctors"
      ? "doctors"
      : pathSegments[1] === "patients" || workspaceParam === "patients"
        ? "patients"
        : pathSegments[1] === "appointments" || workspaceParam === "appointments"
          ? "appointments"
          : pathSegments[1] === "payments" || workspaceParam === "payments"
            ? "payments"
            : "dashboard";
  const selectedDoctorUserId = pathDoctorUserId ?? searchParams.get("doctor");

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
            <p
              style={{
                margin: 0,
                color: "rgba(255, 255, 255, 0.5)",
                fontSize: "0.78rem",
                fontWeight: 700,
                letterSpacing: "0.14em",
                textTransform: "uppercase",
              }}
            >
              Control center
            </p>
            <h2
              style={{
                fontSize: "clamp(1.8rem, 4vw, 2.8rem)",
                lineHeight: 0.96,
                margin: 0,
              }}
            >
              Admin workspace
            </h2>
          </div>
          <div id="admin-workspace-header-actions" />
        </div>

        {activeWorkspace === "doctors" ? (
          <AdminDoctorReviewPage
            selectedDoctorUserId={selectedDoctorUserId}
            initialDoctorRoster={
              initialWorkspaceData?.workspace === "doctors"
                ? initialWorkspaceData.doctors
                : null
            }
          />
        ) : activeWorkspace === "patients" ? (
          pathPatientUserId ? (
            <AdminPatientWorkspacePage patientUserId={pathPatientUserId} />
          ) : (
            <AdminPatientDirectoryPage
              initialPatientRoster={
                initialWorkspaceData?.workspace === "patients"
                  ? initialWorkspaceData.patients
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
