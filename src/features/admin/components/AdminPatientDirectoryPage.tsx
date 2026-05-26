"use client";

import { useDeferredValue, useMemo, useState } from "react";
import { useRouter } from "next/navigation";

import AdminInlineLoader from "@/src/features/admin/components/AdminInlineLoader";
import styles from "@/src/features/admin/components/AdminPortalPage.module.css";
import { prefetchAdminPatientDetail } from "@/src/features/admin/hooks/useAdminPatientDetail";
import { useAdminPatients } from "@/src/features/admin/hooks/useAdminPatients";
import type {
  AdminPatientsResponse,
  AdminPatientView,
} from "@/src/features/admin/lib/adminPatients";
import { formatAdminDateTime } from "@/src/features/admin/lib/adminDoctors";

const sectionLabels: Record<AdminPatientView, string> = {
  all: "All Patients",
  active: "Active Access",
  safety: "Safety Review",
  manual_review: "Manual Review",
  suspended: "Access Paused",
};

function getInitials(name: string): string {
  const parts = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase());

  return parts.join("") || "PT";
}

function formatActivity(value: string | null | undefined): string {
  if (!value) {
    return "No recent activity";
  }

  return formatAdminDateTime(value);
}

function getAccessToneClass(
  accessStatus: "active" | "suspended",
  toneMap: typeof styles,
): string {
  return accessStatus === "suspended"
    ? toneMap.statusTerminated
    : toneMap.statusVerified;
}

function getSafetyToneClass(
  params: {
    riskStatus: "normal" | "flagged";
    manualReviewRequired: boolean;
  },
  toneMap: typeof styles,
): string {
  if (params.riskStatus === "flagged") {
    return toneMap.statusRejected;
  }

  if (params.manualReviewRequired) {
    return toneMap.statusPending;
  }

  return toneMap.statusVerified;
}

function getSafetyLabel(params: {
  riskStatus: "normal" | "flagged";
  manualReviewRequired: boolean;
}): string {
  if (params.riskStatus === "flagged") {
    return "Urgent review";
  }

  if (params.manualReviewRequired) {
    return "Manual review";
  }

  return "Clear";
}

function MetricSkeletonCard() {
  return (
    <article
      className={`${styles.metricCard} ${styles.metricSkeleton}`.trim()}
      aria-hidden="true"
    >
      <div
        className={`${styles.metricSkeletonLabel} ${styles.skeletonShimmer}`.trim()}
      />
      <div
        className={`${styles.metricSkeletonValue} ${styles.skeletonShimmer}`.trim()}
      />
    </article>
  );
}

type AdminPatientDirectoryPageProps = {
  initialPatientRoster?: Extract<
    AdminPatientsResponse,
    { items: unknown[] }
  > | null;
};

export default function AdminPatientDirectoryPage({
  initialPatientRoster = null,
}: AdminPatientDirectoryPageProps) {
  const router = useRouter();
  const [selectedView, setSelectedView] = useState<AdminPatientView>("all");
  const [searchValue, setSearchValue] = useState("");
  const deferredSearch = useDeferredValue(searchValue.trim());
  const [page, setPage] = useState(1);

  const { roster, loading, error } = useAdminPatients(
    {
      nextPath: "/admin?workspace=patients",
      status: selectedView,
      search: deferredSearch,
      page,
      limit: 20,
    },
    initialPatientRoster,
  );

  const metricCards = useMemo(
    () => [
      {
        key: "all" as const,
        title: "All Patients",
        value: roster.summary.all,
        detail: "Every patient record currently available in admin support.",
        toneClass: styles.metricCardAll,
      },
      {
        key: "active" as const,
        title: "Active Access",
        value: roster.summary.active,
        detail: "Patients whose account access is currently available.",
        toneClass: styles.metricCardApproved,
      },
      {
        key: "safety" as const,
        title: "Safety Review",
        value: roster.summary.safety,
        detail:
          "Patients currently flagged for urgent review or escalated chat signals.",
        toneClass: styles.metricCardRejected,
      },
      {
        key: "manual_review" as const,
        title: "Manual Review",
        value: roster.summary.manual_review,
        detail:
          "Patients waiting for a care-team decision before the next step.",
        toneClass: styles.metricCardPending,
      },
      {
        key: "suspended" as const,
        title: "Access Paused",
        value: roster.summary.suspended,
        detail:
          "Accounts currently paused for safety, trust, or operational reasons.",
        toneClass: styles.metricCardWarning,
      },
    ],
    [roster.summary],
  );

  function warmPatientWorkspace(patientUserId: string) {
    void prefetchAdminPatientDetail(patientUserId);
    void router.prefetch(`/admin/patients/${patientUserId}`);
  }

  return (
    <div className={styles.layout}>
      <section className={styles.panel}>
        <div className={styles.sectionHeader}>
          <div>
            <p className={styles.sectionEyebrow}>Patient operations</p>
            <h2 className={styles.sectionTitle}>Patients overview</h2>
            <p className={styles.sectionBody}>
              Review patient support volume, safety buckets, and the roster
              before opening an individual patient workspace.
            </p>
          </div>
        </div>

        <div className={styles.metricsGrid}>
          {loading
            ? Array.from({ length: 5 }, (_, index) => (
                <MetricSkeletonCard key={index} />
              ))
            : metricCards.map((card) => (
                <button
                  key={card.key}
                  type="button"
                  className={`${styles.metricCard} ${card.toneClass} ${
                    selectedView === card.key
                      ? styles.metricCardOverviewActive
                      : ""
                  }`.trim()}
                  onClick={() => {
                    setSelectedView(card.key);
                    setPage(1);
                  }}
                >
                  <p className={styles.metricLabel}>{card.title}</p>
                  <p className={styles.metricDetail}>{card.detail}</p>
                  <p className={styles.metricValue}>{card.value}</p>
                </button>
              ))}
        </div>
      </section>

      <section className={styles.tableSection}>
        <div className={styles.tableHeader}>
          <div className={styles.tableHeaderTop}>
            <div>
              <p className={styles.sectionEyebrow}>Patient roster</p>
              <h2 className={styles.sectionTitle}>
                {sectionLabels[selectedView]}
              </h2>
              <p className={styles.sectionBody}>
                Search by patient name or email, then open the patient workspace
                for detailed admin actions.
              </p>
            </div>
          </div>

          <div className={styles.tableToolbar}>
            <label className={styles.searchField}>
              <span className={styles.fieldLabel}>Search patients</span>
              <input
                className={styles.searchInput}
                type="search"
                value={searchValue}
                onChange={(event) => {
                  setSearchValue(event.target.value);
                  setPage(1);
                }}
                placeholder="Search by patient name or email"
              />
            </label>
          </div>
        </div>

        {error ? (
          <div className={styles.errorBanner}>
            <p className={styles.noticeTitle}>Patient workspace error</p>
            <p className={styles.helperText}>{error}</p>
          </div>
        ) : null}

        <div className={styles.tableWrap}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th>Patient</th>
                <th>Last activity</th>
                <th>Profile</th>
                <th>Safety</th>
                <th>Support</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={5} className={styles.emptyCell}>
                    <AdminInlineLoader label="Loading patients" />
                  </td>
                </tr>
              ) : null}

              {roster.items.length === 0 && !loading ? (
                <tr>
                  <td colSpan={5} className={styles.emptyCell}>
                    No patients match this view yet.
                  </td>
                </tr>
              ) : null}

              {!loading
                ? roster.items.map((item) => (
                    <tr
                      key={item.user_id}
                      className={styles.tableRow}
                      onMouseEnter={() => warmPatientWorkspace(item.user_id)}
                      onPointerDown={() => warmPatientWorkspace(item.user_id)}
                      onClick={() => {
                        warmPatientWorkspace(item.user_id);
                        router.push(`/admin/patients/${item.user_id}`);
                      }}
                    >
                      <td>
                        <div className={styles.nameCell}>
                          <div className={styles.avatarCell}>
                            {item.photo_url ? (
                              <img
                                src={item.photo_url}
                                alt={item.full_name}
                                className={styles.avatar}
                              />
                            ) : (
                              <span className={styles.avatarFallback}>
                                {getInitials(item.full_name)}
                              </span>
                            )}
                          </div>
                          <div className={styles.nameCell}>
                            <p className={styles.nameValue}>{item.full_name}</p>
                            <p className={styles.detailMeta}>
                              {item.email ?? "Email unavailable"}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td>
                        <p className={styles.nameValue}>
                          {formatActivity(item.last_activity_at)}
                        </p>
                        <p className={styles.detailMeta}>
                          Created {formatActivity(item.created_at)}
                        </p>
                      </td>
                      <td>
                        <div className={styles.statusCell}>
                          <span
                            className={`${styles.statusBadge} ${
                              item.consultation_profile_complete
                                ? styles.statusVerified
                                : styles.statusPending
                            }`.trim()}
                          >
                            {item.consultation_profile_complete
                              ? "Complete"
                              : "Needs details"}
                          </span>
                        </div>
                        <p className={styles.detailMeta}>
                          {item.consultation_profile_complete
                            ? "Ready for booking support."
                            : item.missing_profile_fields.join(", ")}
                        </p>
                      </td>
                      <td>
                        <div className={styles.statusCell}>
                          <span
                            className={`${styles.statusBadge} ${getSafetyToneClass(
                              {
                                riskStatus: item.controls.risk_status,
                                manualReviewRequired:
                                  item.controls.manual_review_required,
                              },
                              styles,
                            )}`.trim()}
                          >
                            {getSafetyLabel({
                              riskStatus: item.controls.risk_status,
                              manualReviewRequired:
                                item.controls.manual_review_required,
                            })}
                          </span>
                        </div>
                        <p className={styles.detailMeta}>
                          {item.latest_chat_escalation
                            ? "Recent Saheli activity suggested escalation."
                            : item.latest_chat_severity
                              ? `Latest chat severity: ${item.latest_chat_severity}.`
                              : "No active safety signal on the latest chat."}
                        </p>
                      </td>
                      <td>
                        <div className={styles.statusCell}>
                          <span
                            className={`${styles.statusBadge} ${getAccessToneClass(
                              item.controls.access_status,
                              styles,
                            )}`.trim()}
                          >
                            {item.controls.access_status === "suspended"
                              ? "Access paused"
                              : "Active"}
                          </span>
                        </div>
                        <p className={styles.detailMeta}>
                          {item.failed_notification_count > 0
                            ? `${item.failed_notification_count} failed notification${item.failed_notification_count === 1 ? "" : "s"}`
                            : `${item.upcoming_appointment_count} upcoming consultation${item.upcoming_appointment_count === 1 ? "" : "s"}`}
                        </p>
                      </td>
                    </tr>
                  ))
                : null}
            </tbody>
          </table>
        </div>

        <div className={styles.paginationBar}>
          <div className={styles.paginationMeta}>
            Showing {roster.items.length} of {roster.total} patient
            {roster.total === 1 ? "" : "s"}.
          </div>
          <div className={styles.actionRow}>
            <button
              type="button"
              className={`${styles.secondaryButton} ${styles.paginationButton}`.trim()}
              onClick={() => setPage((current) => Math.max(1, current - 1))}
              disabled={page === 1 || loading}
            >
              Previous
            </button>
            <button
              type="button"
              className={`${styles.secondaryButton} ${styles.paginationButton}`.trim()}
              onClick={() => setPage((current) => current + 1)}
              disabled={!roster.has_more || loading}
            >
              Next
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
