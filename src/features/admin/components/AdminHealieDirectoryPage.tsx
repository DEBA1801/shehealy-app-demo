"use client";

import { useDeferredValue, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";

import AdminInlineLoader from "@/src/features/admin/components/AdminInlineLoader";
import styles from "@/src/features/admin/components/AdminPortalPage.module.css";
import { prefetchAdminHealieDetail } from "@/src/features/admin/hooks/useAdminHealieDetail";
import { useAdminHealies } from "@/src/features/admin/hooks/useAdminHealies";
import type {
  AdminHealiesResponse,
  AdminHealieView,
} from "@/src/features/admin/lib/adminHealies";
import { formatAdminDateTime } from "@/src/features/admin/lib/adminHealers";

const sectionLabels: Record<AdminHealieView, string> = {
  all: "All Healies",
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

type AdminHealieDirectoryPageProps = {
  initialHealieRoster?: Extract<
    AdminHealiesResponse,
    { items: unknown[] }
  > | null;
};

export default function AdminHealieDirectoryPage({
  initialHealieRoster = null,
}: AdminHealieDirectoryPageProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const viewQuery = searchParams.get("view") as AdminHealieView;
  const validViews: AdminHealieView[] = ["all", "active", "safety", "manual_review", "suspended"];
  const initialView = validViews.includes(viewQuery) ? viewQuery : "all";
  const [selectedView, setSelectedView] = useState<AdminHealieView>(initialView);
  const [searchValue, setSearchValue] = useState("");
  const deferredSearch = useDeferredValue(searchValue.trim());
  const [page, setPage] = useState(1);

  const { roster, loading, error } = useAdminHealies(
    {
      nextPath: "/admin?workspace=healies",
      status: selectedView,
      search: deferredSearch,
      page,
      limit: 20,
    },
    initialHealieRoster,
  );

  const metricCards = useMemo(
    () => [
      {
        key: "all" as const,
        title: "All Healies",
        value: roster.summary.all,
        detail: "Every healie record currently available in admin support.",
        toneClass: styles.metricCardAll,
      },
      {
        key: "active" as const,
        title: "Active Access",
        value: roster.summary.active,
        detail: "Healies whose account access is currently available.",
        toneClass: styles.metricCardApproved,
      },
      {
        key: "safety" as const,
        title: "Safety Review",
        value: roster.summary.safety,
        detail:
          "Healies currently flagged for urgent review or escalated chat signals.",
        toneClass: styles.metricCardRejected,
      },
      {
        key: "manual_review" as const,
        title: "Manual Review",
        value: roster.summary.manual_review,
        detail:
          "Healies waiting for a care-team decision before the next step.",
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

  function warmHealieWorkspace(healieUserId: string) {
    void prefetchAdminHealieDetail(healieUserId);
    void router.prefetch(`/admin/healies/${healieUserId}`);
  }

  return (
    <div className={styles.layout} style={{ display: "block" }}>
      {/* Top Header Block matching the mockup exactly */}
      <div className={styles.directoryPageHeader} style={{ marginBottom: "24px" }}>
        <div>
          <h1 className={styles.directoryPageTitle}>Patients</h1>
          <p className={styles.directoryPageSubtitle}>Manage your patients and their medical records.</p>
        </div>
        <button type="button" className={styles.inviteHealerButton}>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" style={{ width: "13px", height: "13px" }}>
            <line x1="12" y1="5" x2="12" y2="19" />
            <line x1="5" y1="12" x2="19" y2="12" />
          </svg>
          Add Patient
        </button>
      </div>

      <section className={styles.panel} style={{ marginBottom: "24px" }}>
        <div className={styles.sectionHeader}>
          <div>
            <p className={styles.sectionEyebrow}>Healie operations</p>
            <h2 className={styles.sectionTitle}>Healies overview</h2>
            <p className={styles.sectionBody}>
              Review healie support volume, safety buckets, and the roster
              before opening an individual healie workspace.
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
                  className={`${styles.metricCard} ${styles.metricCardOverview} ${card.toneClass} ${
                    selectedView === card.key
                      ? styles.metricCardOverviewActive
                      : ""
                  }`.trim()}
                  onClick={() => {
                    setSelectedView(card.key);
                    setPage(1);
                  }}
                  style={{ position: "relative" }}
                >
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", width: "100%" }}>
                    <p className={styles.metricLabel}>{card.title}</p>
                    <div
                      className={styles.infoTooltipWrap}
                      data-tooltip={card.detail}
                      onClick={(e) => e.stopPropagation()}
                    >
                      <svg
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        style={{ width: "14px", height: "14px", opacity: 0.6 }}
                      >
                        <circle cx="12" cy="12" r="10" />
                        <line x1="12" y1="16" x2="12" y2="12" />
                        <line x1="12" y1="8" x2="12.01" y2="8" />
                      </svg>
                    </div>
                  </div>
                  <p className={styles.metricValue} style={{ marginTop: "8px" }}>{card.value}</p>
                </button>
              ))}
        </div>
      </section>

      <section className={styles.tableSection}>
        <div className={styles.premiumTableHeader}>
          <div className={styles.premiumTableHeaderLeft}>
            <h3>Patients List</h3>
            <p>A list of all patients in your clinic with their details.</p>
          </div>
          <div className={styles.premiumTableHeaderRight}>
            <div className={styles.premiumSearchWrapper}>
              <div className={styles.searchIconWrapper}>
                <svg
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.5"
                  style={{ width: "13px", height: "13px" }}
                >
                  <circle cx="11" cy="11" r="8" />
                  <line x1="21" y1="21" x2="16.65" y2="16.65" />
                </svg>
              </div>
              <input
                className={styles.premiumSearchInput}
                type="search"
                value={searchValue}
                onChange={(event) => {
                  setSearchValue(event.target.value);
                  setPage(1);
                }}
                placeholder="Search patients..."
              />
            </div>
            <button type="button" className={styles.premiumFilterButton}>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" style={{ width: "13px", height: "13px" }}>
                <polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3" />
              </svg>
              Filters
            </button>
            <button type="button" className={styles.premiumExportButton} aria-label="Export data">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" style={{ width: "14px", height: "14px" }}>
                <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                <polyline points="7 10 12 15 17 10" />
                <line x1="12" y1="15" x2="12" y2="3" />
              </svg>
            </button>
          </div>
        </div>

        {error ? (
          <div className={styles.errorBanner} style={{ marginBottom: "16px" }}>
            <p className={styles.noticeTitle}>Healie workspace error</p>
            <p className={styles.helperText}>{error}</p>
          </div>
        ) : null}

        <div className={styles.premiumTableWrap}>
          <table className={styles.premiumTable}>
            <thead>
              <tr>
                <th>Name</th>
                <th>Recent Activity</th>
                <th>Profile completeness</th>
                <th>Safety Assessment</th>
                <th>Access Status</th>
                <th style={{ width: "60px", textAlign: "right" }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                Array.from({ length: 5 }, (_, index) => (
                  <tr key={index}>
                    <td colSpan={6}>
                      <div style={{ display: "flex", gap: "12px", alignItems: "center" }}>
                        <div className={styles.skeletonAvatar} style={{ width: "36px", height: "36px", borderRadius: "50%", background: "rgba(255,255,255,0.04)" }} />
                        <div style={{ flex: 1, display: "flex", flexDirection: "column", gap: "6px" }}>
                          <div className={styles.skeletonText} style={{ width: "30%", height: "12px" }} />
                          <div className={styles.skeletonText} style={{ width: "20%", height: "8px" }} />
                        </div>
                      </div>
                    </td>
                  </tr>
                ))
              ) : roster.items.length === 0 ? (
                <tr>
                  <td colSpan={6} style={{ textAlign: "center", padding: "40px 16px", color: "var(--admin-text-muted)" }}>
                    No healies match this view yet.
                  </td>
                </tr>
              ) : (
                roster.items.map((item) => (
                  <tr
                    key={item.user_id}
                    className={styles.premiumTableRow}
                    onClick={() => {
                      warmHealieWorkspace(item.user_id);
                      router.push(`/admin/healies/${item.user_id}`);
                    }}
                  >
                    {/* Col 1: Identity */}
                    <td>
                      <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
                        {item.photo_url ? (
                          <img
                            src={item.photo_url}
                            alt={item.full_name}
                            className={styles.healieRowAvatar}
                            style={{ width: "36px", height: "36px" }}
                          />
                        ) : (
                          <div className={styles.healieRowAvatarFallback} style={{ width: "36px", height: "36px", fontSize: "0.78rem" }}>
                            {getInitials(item.full_name)}
                          </div>
                        )}
                        <div style={{ display: "flex", flexDirection: "column", gap: "2px", minWidth: 0 }}>
                          <span style={{ fontWeight: 700, color: "var(--admin-text-strong)", fontSize: "0.86rem" }}>
                            {item.full_name}
                          </span>
                          <span style={{ fontSize: "0.74rem", color: "var(--admin-text-muted)" }}>
                            {item.email ?? "No email"}
                          </span>
                        </div>
                      </div>
                    </td>

                    {/* Col 2: Activity logs */}
                    <td>
                      <div style={{ display: "flex", flexDirection: "column", gap: "2px" }}>
                        <div className={styles.healieMetaItem}>
                          <svg className={styles.healieMetaIcon} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                            <circle cx="12" cy="12" r="10" />
                            <polyline points="12 6 12 12 16 14" />
                          </svg>
                          <span>Active {formatActivity(item.last_activity_at)}</span>
                        </div>
                        <div className={styles.healieMetaItemSub}>
                          Joined {formatActivity(item.created_at)}
                        </div>
                      </div>
                    </td>

                    {/* Col 3: Profile Status */}
                    <td>
                      <div style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
                        <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                          <span className={`${styles.statusDot} ${item.consultation_profile_complete ? styles.dotGreen : styles.dotAmber}`} />
                          <span className={styles.healieProfileStatusText}>
                            {item.consultation_profile_complete ? "Complete" : "Details Required"}
                          </span>
                        </div>
                        {!item.consultation_profile_complete && item.missing_profile_fields.length > 0 && (
                          <div className={styles.healieMissingFieldsRow}>
                            {item.missing_profile_fields.slice(0, 2).map((field, idx) => (
                              <span key={idx} className={styles.healieFieldBadge}>{field}</span>
                            ))}
                          </div>
                        )}
                      </div>
                    </td>

                    {/* Col 4: Safety & Risk Review */}
                    <td>
                      <div style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
                        <span
                          className={`${styles.healieSafetyBadge} ${
                            item.controls.risk_status === "flagged"
                              ? styles.safetyUrgent
                              : item.controls.manual_review_required
                                ? styles.safetyReview
                                : styles.safetyClear
                          }`}
                        >
                          <span>
                            {getSafetyLabel({
                              riskStatus: item.controls.risk_status,
                              manualReviewRequired: item.controls.manual_review_required,
                            })}
                          </span>
                        </span>
                        <div className={styles.healieSafetySubtext}>
                          {item.latest_chat_escalation ? (
                            <span style={{ color: "#fca5a5" }}>Urgent escalation</span>
                          ) : (
                            <span>No active signals</span>
                          )}
                        </div>
                      </div>
                    </td>

                    {/* Col 5: Access status & Support signals */}
                    <td>
                      <div style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
                        <span
                          className={`${styles.premiumPillBadge} ${
                            item.controls.access_status === "suspended"
                              ? styles.pillRejected
                              : styles.pillVerified
                          }`}
                        >
                          {item.controls.access_status === "suspended" ? "Paused" : "Active"}
                        </span>
                        <div className={styles.healieSupportSubtext}>
                          {item.failed_notification_count > 0 ? (
                            <span className={styles.failedNotifIndicator}>
                              Failed notification
                            </span>
                          ) : (
                            <span>{item.upcoming_appointment_count} upcoming consultations</span>
                          )}
                        </div>
                      </div>
                    </td>

                    {/* Col 6: CTA Arrow */}
                    <td style={{ textAlign: "right" }} onClick={(e) => e.stopPropagation()}>
                      <button
                        type="button"
                        className={styles.rosterCardMoreButton}
                        style={{ width: "26px", height: "26px", borderRadius: "6px" }}
                        onClick={() => {
                          warmHealieWorkspace(item.user_id);
                          router.push(`/admin/healies/${item.user_id}`);
                        }}
                      >
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" style={{ width: "12px", height: "12px" }}>
                          <polyline points="9 18 15 12 9 6" />
                        </svg>
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <div className={styles.paginationBar}>
          <div className={styles.paginationMeta}>
            Showing {roster.items.length} of {roster.total} healie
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
