"use client";

import Link from "next/link";
import { useDeferredValue, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";

import AdminActionLogPanel from "@/src/features/admin/components/AdminActionLogPanel";
import AdminNotesPanel from "@/src/features/admin/components/AdminNotesPanel";
import styles from "@/src/features/admin/components/AdminPortalPage.module.css";
import { adminFetchJson } from "@/src/features/admin/lib/adminFetch";
import {
  formatAdminDateTime,
  formatAdminDoctorFee,
  formatAdminDoctorStatus,
  getAdminDoctorDirectoryLabel,
  normalizeAdminDoctorView,
  type AdminDoctorDetail,
  type AdminDoctorListItem,
  type AdminDoctorView,
} from "@/src/features/admin/lib/adminDoctors";
import { useAdminDoctors } from "@/src/features/admin/lib/useAdminDoctors";
import { formatDoctorDisplayName } from "@/src/shared/lib/doctorName";

const sectionLabels: Record<AdminDoctorView, string> = {
  all: "All doctors",
  pending: "Pending review",
  verified: "Approved",
  rejected: "Needs changes",
  terminated: "Terminated",
};

type DetailActionMode = "rejected" | "restore" | "terminate" | null;

function getStatusBadgeClassName(
  doctor: Pick<AdminDoctorListItem, "terminated" | "verification_status">,
): string {
  if (doctor.terminated || doctor.verification_status === "rejected") {
    return styles.badgeDanger;
  }

  if (doctor.verification_status === "verified") {
    return styles.badgeSuccess;
  }

  return styles.badgeAccent;
}

export default function AdminDoctorReviewPage() {
  const searchParams = useSearchParams();
  const requestedView = normalizeAdminDoctorView(searchParams.get("view"));
  const initialView = requestedView;

  const [activeView, setActiveView] = useState<AdminDoctorView>(initialView);
  const [searchQuery, setSearchQuery] = useState("");
  const [page, setPage] = useState(1);
  const [selectedDoctorUserId, setSelectedDoctorUserId] = useState<
    string | null
  >(null);
  const [detailCache, setDetailCache] = useState<
    Record<string, AdminDoctorDetail>
  >({});
  const [detailLoadingId, setDetailLoadingId] = useState<string | null>(null);
  const [detailError, setDetailError] = useState<string | null>(null);
  const [detailActionMode, setDetailActionMode] =
    useState<DetailActionMode>(null);
  const [detailActionReason, setDetailActionReason] = useState("");
  const [detailActionError, setDetailActionError] = useState<string | null>(
    null,
  );
  const deferredSearchQuery = useDeferredValue(searchQuery.trim());

  const {
    loading,
    error,
    roster,
    actioningDoctorId,
    updateVerification,
    terminateDoctor,
    restoreDoctor,
  } = useAdminDoctors({
    nextPath: "/admin/doctors",
    status: activeView,
    search: deferredSearchQuery,
    page,
    limit: 20,
  });

  const detailMode = Boolean(selectedDoctorUserId);
  const selectedDoctorDetail = selectedDoctorUserId
    ? (detailCache[selectedDoctorUserId] ?? null)
    : null;
  const currentPageCount =
    page > 0
      ? (page - 1) * roster.limit + roster.items.length
      : roster.items.length;

  useEffect(() => {
    setActiveView(initialView);
  }, [initialView]);

  useEffect(() => {
    setPage(1);
    setSelectedDoctorUserId(null);
    setDetailActionMode(null);
    setDetailActionReason("");
    setDetailActionError(null);
    setDetailError(null);
  }, [activeView, deferredSearchQuery]);

  useEffect(() => {
    setDetailActionMode(null);
    setDetailActionReason("");
    setDetailActionError(null);
  }, [selectedDoctorUserId]);

  async function loadDoctorDetail(doctorUserId: string, force = false) {
    if (!force && detailCache[doctorUserId]) {
      setDetailError(null);
      return;
    }

    setDetailLoadingId(doctorUserId);
    setDetailError(null);

    try {
      const data = await adminFetchJson<AdminDoctorDetail>(
        `/api/admin/doctors/${doctorUserId}`,
        {
          nextPath: "/admin/doctors",
          method: "GET",
        },
      );

      setDetailCache((current) => ({
        ...current,
        [doctorUserId]: data,
      }));
    } catch (caughtError) {
      setDetailError(
        caughtError instanceof Error
          ? caughtError.message
          : "Something went wrong while loading the doctor detail.",
      );
    } finally {
      setDetailLoadingId((current) =>
        current === doctorUserId ? null : current,
      );
    }
  }

  async function handleSelectDoctor(doctorUserId: string) {
    setSelectedDoctorUserId(doctorUserId);
    await loadDoctorDetail(doctorUserId);
  }

  function handleBackToList() {
    setSelectedDoctorUserId(null);
    setDetailError(null);
    setDetailActionMode(null);
    setDetailActionReason("");
    setDetailActionError(null);
  }

  async function handleCreateNote(noteText: string) {
    if (!selectedDoctorUserId) {
      throw new Error("Select a doctor before adding a note.");
    }

    const response = await adminFetchJson<{
      note: AdminDoctorDetail["notes"][number];
    }>(`/api/admin/doctors/${selectedDoctorUserId}/notes`, {
      nextPath: "/admin/doctors",
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        note_text: noteText,
      }),
    });

    setDetailCache((current) => {
      const existing = current[selectedDoctorUserId];

      if (!existing) {
        return current;
      }

      return {
        ...current,
        [selectedDoctorUserId]: {
          ...existing,
          notes: [response.note, ...existing.notes],
        },
      };
    });
  }

  async function refreshSelectedDoctorDetail(doctorUserId: string) {
    if (selectedDoctorUserId !== doctorUserId) {
      return;
    }

    await loadDoctorDetail(doctorUserId, true);
  }

  async function handleApprove(doctorUserId: string) {
    await updateVerification(doctorUserId, "verified");
    await refreshSelectedDoctorDetail(doctorUserId);
  }

  async function handleMovePending(doctorUserId: string) {
    await updateVerification(doctorUserId, "pending");
    await refreshSelectedDoctorDetail(doctorUserId);
  }

  async function handleSubmitDetailAction() {
    if (!selectedDoctorDetail || !detailActionMode) {
      return;
    }

    const reason = detailActionReason.trim();

    if (!reason) {
      setDetailActionError("A reason is required for this action.");
      return;
    }

    const doctorUserId = selectedDoctorDetail.doctor.user_id;
    setDetailActionError(null);

    if (detailActionMode === "rejected") {
      await updateVerification(doctorUserId, "rejected", reason);
    }

    if (detailActionMode === "restore") {
      await restoreDoctor(doctorUserId, reason);
    }

    if (detailActionMode === "terminate") {
      await terminateDoctor(doctorUserId, reason);
    }

    await refreshSelectedDoctorDetail(doctorUserId);
    setDetailActionMode(null);
    setDetailActionReason("");
  }

  return (
    <main className={styles.shell}>
      <div className={styles.layout}>
        <section className={styles.hero}>
          <div className={styles.heroRow}>
            <div>
              <p className={styles.eyebrow}>Doctor operations</p>
              <h1 className={styles.title}>Manage doctor operations</h1>
              <p className={styles.body}>
                Load one workflow slice at a time, review quickly, and open
                detail only when it is needed.
              </p>
            </div>
          </div>
        </section>

        {!detailMode ? (
          <section
            className={`${styles.metricsGridCompact} ${styles.doctorMetricsRow}`}
          >
            <article
              className={`${styles.metricCard} ${styles.metricsCompactCard}`}
            >
              <p className={styles.metricLabel}>Pending</p>
              <p className={styles.metricValue}>{roster.summary.pending}</p>
            </article>
            <article
              className={`${styles.metricCard} ${styles.metricsCompactCard}`}
            >
              <p className={styles.metricLabel}>Approved</p>
              <p className={styles.metricValue}>{roster.summary.verified}</p>
            </article>
            <article
              className={`${styles.metricCard} ${styles.metricsCompactCard}`}
            >
              <p className={styles.metricLabel}>Needs changes</p>
              <p className={styles.metricValue}>{roster.summary.rejected}</p>
            </article>
            <article
              className={`${styles.metricCard} ${styles.metricsCompactCard}`}
            >
              <p className={styles.metricLabel}>Terminated</p>
              <p className={styles.metricValue}>{roster.summary.terminated}</p>
            </article>
          </section>
        ) : null}

        {error ? (
          <section className={`${styles.infoCard} ${styles.errorCard}`}>
            <p className={styles.noticeTitle}>Admin issue</p>
            <p className={styles.sectionBody}>{error}</p>
          </section>
        ) : null}

        {!detailMode ? (
          <section className={styles.masterPanel}>
            <div className={styles.sectionHeader}>
              <div>
                <p className={styles.sectionEyebrow}>Roster</p>
                <h2 className={styles.sectionTitle}>
                  {sectionLabels[activeView]}
                </h2>
                <p className={styles.helperText}>
                  Select a doctor to open the review workspace and take action.
                </p>
              </div>
              <p className={styles.resultsMeta}>
                Showing {currentPageCount} of {roster.total}
              </p>
            </div>

            <div className={styles.rosterControls}>
              <div className={styles.tabRow}>
                {(
                  [
                    "all",
                    "pending",
                    "verified",
                    "rejected",
                    "terminated",
                  ] as AdminDoctorView[]
                ).map((view) => (
                  <button
                    key={view}
                    type="button"
                    className={`${styles.tabButton} ${
                      activeView === view ? styles.tabButtonActive : ""
                    }`.trim()}
                    onClick={() => setActiveView(view)}
                  >
                    {sectionLabels[view]}
                    <span className={styles.tabCount}>
                      {roster.summary[view]}
                    </span>
                  </button>
                ))}
              </div>

              <div className={styles.rosterSearchRow}>
                <label className={styles.rosterSearchField}>
                  <input
                    className={styles.searchInput}
                    type="search"
                    placeholder="Search by name, slug, license, or specialization"
                    value={searchQuery}
                    onChange={(event) => setSearchQuery(event.target.value)}
                  />
                </label>
              </div>
            </div>

            {loading ? (
              <div className={styles.emptyState}>
                <p className={styles.noticeTitle}>Loading doctor roster</p>
                <p className={styles.helperText}>
                  Pulling the current workflow slice.
                </p>
              </div>
            ) : null}

            {!loading && roster.items.length === 0 ? (
              <div className={styles.emptyState}>
                <p className={styles.noticeTitle}>No doctors in this view</p>
                <p className={styles.helperText}>
                  Adjust the search or switch status tabs to bring more of the
                  roster into view.
                </p>
              </div>
            ) : null}

            {!loading && roster.items.length > 0 ? (
              <div className={styles.rosterList}>
                {roster.items.map((doctor) => (
                  <article key={doctor.user_id} className={styles.rosterRow}>
                    <button
                      className={styles.rosterRowButton}
                      type="button"
                      onClick={() => void handleSelectDoctor(doctor.user_id)}
                    >
                      <div className={styles.rosterRowMain}>
                        <div className={styles.rosterIdentity}>
                          <p className={styles.tableTitle}>
                            {formatDoctorDisplayName(doctor.full_name)}
                          </p>
                          <p className={styles.tableMeta}>
                            {doctor.specialization_names.length > 0
                              ? doctor.specialization_names.join(", ")
                              : `@${doctor.slug}`}
                          </p>
                          <p className={styles.tableMeta}>
                            License: {doctor.license_number} • Fee:{" "}
                            {formatAdminDoctorFee(doctor)}
                          </p>
                        </div>

                        <div className={styles.rosterRowAside}>
                          <span className={getStatusBadgeClassName(doctor)}>
                            {formatAdminDoctorStatus(doctor)}
                          </span>
                          <span className={styles.rosterRowLinkHint}>
                            Review
                          </span>
                        </div>
                      </div>
                    </button>
                  </article>
                ))}
              </div>
            ) : null}

            <div className={styles.workspaceFooter}>
              <p className={styles.resultsMeta}>
                Page {roster.page} • {roster.total} total
              </p>
              <div className={styles.actionRow}>
                <button
                  className={styles.ghostButton}
                  type="button"
                  disabled={loading || page <= 1}
                  onClick={() => setPage((current) => Math.max(1, current - 1))}
                >
                  Previous
                </button>
                <button
                  className={styles.ghostButton}
                  type="button"
                  disabled={loading || !roster.has_more}
                  onClick={() => setPage((current) => current + 1)}
                >
                  Next
                </button>
              </div>
            </div>
          </section>
        ) : null}

        {detailMode &&
        selectedDoctorUserId &&
        detailLoadingId === selectedDoctorUserId &&
        !selectedDoctorDetail ? (
          <section className={styles.detailPlaceholder}>
            <p className={styles.sectionEyebrow}>Doctor detail</p>
            <h2 className={styles.sectionTitle}>Loading detail</h2>
            <p className={styles.sectionBody}>
              Pulling readiness, activity, and collaboration history.
            </p>
          </section>
        ) : null}

        {detailMode && selectedDoctorUserId && detailError ? (
          <section className={`${styles.infoCard} ${styles.errorCard}`}>
            <p className={styles.noticeTitle}>Detail issue</p>
            <p className={styles.sectionBody}>{detailError}</p>
          </section>
        ) : null}

        {detailMode && selectedDoctorDetail ? (
          <div className={styles.sectionStack}>
            <section
              className={`${styles.detailShell} ${styles.detailShellWide}`}
            >
              <div className={styles.detailBackRow}>
                <button
                  className={styles.inlineBackButton}
                  type="button"
                  onClick={handleBackToList}
                >
                  Back to roster
                </button>
              </div>

              <div className={styles.detailWorkspace}>
                <div className={styles.detailSummaryBlock}>
                  <div className={styles.detailSummaryTop}>
                    <div className={styles.detailHeadlineStack}>
                      <p className={styles.sectionEyebrow}>Doctor detail</p>
                      <h2 className={styles.sectionTitle}>
                        {formatDoctorDisplayName(selectedDoctorDetail.doctor.full_name)}
                      </h2>
                      <p className={styles.sectionBody}>
                        {selectedDoctorDetail.doctor.specialization_names
                          .length > 0
                          ? selectedDoctorDetail.doctor.specialization_names.join(
                              ", ",
                            )
                          : "No specialization linked"}
                      </p>
                    </div>
                    <div className={styles.detailHeaderActions}>
                      <span className={styles.badgeMuted}>
                        Review workspace
                      </span>
                      <Link
                        className={styles.inlineLink}
                        href={`/admin/doctors/${selectedDoctorDetail.doctor.user_id}`}
                      >
                        Open full detail
                      </Link>
                    </div>
                  </div>

                  <div className={styles.badgeRow}>
                    <span
                      className={getStatusBadgeClassName(
                        selectedDoctorDetail.doctor,
                      )}
                    >
                      {formatAdminDoctorStatus(selectedDoctorDetail.doctor)}
                    </span>
                    <span className={styles.badgeMuted}>
                      {getAdminDoctorDirectoryLabel(
                        selectedDoctorDetail.doctor,
                      )}
                    </span>
                  </div>

                  <div className={styles.detailInlineMeta}>
                    <p className={styles.tableMeta}>
                      Fee {formatAdminDoctorFee(selectedDoctorDetail.doctor)}
                    </p>
                    <p className={styles.tableMeta}>
                      License {selectedDoctorDetail.doctor.license_number}
                    </p>
                    <p className={styles.tableMeta}>
                      Reviewed{" "}
                      {formatAdminDateTime(
                        selectedDoctorDetail.doctor.admin_reviewed_at,
                      )}
                    </p>
                  </div>
                </div>

                <div className={styles.detailFactsStrip}>
                  <div className={styles.detailFactItem}>
                    <p className={styles.detailFactLabel}>Assigned</p>
                    <p className={styles.detailFactValue}>
                      {
                        selectedDoctorDetail.doctor.performance
                          .assigned_patients_count
                      }
                    </p>
                  </div>
                  <div className={styles.detailFactItem}>
                    <p className={styles.detailFactLabel}>Missing notes</p>
                    <p className={styles.detailFactValue}>
                      {
                        selectedDoctorDetail.doctor.performance
                          .notes_missing_count
                      }
                    </p>
                  </div>
                  <div className={styles.detailFactItem}>
                    <p className={styles.detailFactLabel}>Overdue follow-ups</p>
                    <p className={styles.detailFactValue}>
                      {
                        selectedDoctorDetail.doctor.performance
                          .overdue_follow_ups_count
                      }
                    </p>
                  </div>
                  <div className={styles.detailFactItem}>
                    <p className={styles.detailFactLabel}>Open slots</p>
                    <p className={styles.detailFactValue}>
                      {selectedDoctorDetail.available_slots.length}
                    </p>
                  </div>
                </div>

                <div className={styles.detailStatusStack}>
                  {!selectedDoctorDetail.doctor.readiness
                    .ready_for_directory ? (
                    <div className={styles.statusNotice}>
                      <p className={styles.noticeTitle}>
                        Directory readiness is incomplete
                      </p>
                      <p className={styles.helperText}>
                        Missing:{" "}
                        {selectedDoctorDetail.doctor.readiness.missing_fields.join(
                          ", ",
                        )}
                      </p>
                    </div>
                  ) : null}

                  {selectedDoctorDetail.doctor.admin_review_reason ? (
                    <div className={styles.statusNotice}>
                      <p className={styles.noticeTitle}>Latest review reason</p>
                      <p className={styles.helperText}>
                        {selectedDoctorDetail.doctor.admin_review_reason}
                      </p>
                    </div>
                  ) : null}
                </div>

                <div className={styles.detailActionSection}>
                  <div className={styles.sectionHeader}>
                    <div>
                      <p className={styles.sectionEyebrow}>Admin actions</p>
                      <h3 className={styles.sectionTitle}>
                        Update provider state
                      </h3>
                      <p className={styles.helperText}>
                        Use the workspace actions below to approve, request
                        changes, restore access, or terminate this doctor
                        profile.
                      </p>
                    </div>
                  </div>

                  <div className={styles.actionRow}>
                    {!selectedDoctorDetail.doctor.terminated &&
                    selectedDoctorDetail.doctor.verification_status !==
                      "verified" ? (
                      <button
                        className={styles.primaryButton}
                        type="button"
                        disabled={
                          actioningDoctorId ===
                          selectedDoctorDetail.doctor.user_id
                        }
                        onClick={() =>
                          void handleApprove(
                            selectedDoctorDetail.doctor.user_id,
                          )
                        }
                      >
                        {actioningDoctorId ===
                        selectedDoctorDetail.doctor.user_id
                          ? "Saving..."
                          : "Approve"}
                      </button>
                    ) : null}
                    {!selectedDoctorDetail.doctor.terminated &&
                    selectedDoctorDetail.doctor.verification_status !==
                      "rejected" ? (
                      <button
                        className={styles.secondaryButton}
                        type="button"
                        onClick={() => {
                          setDetailActionMode("rejected");
                          setDetailActionError(null);
                        }}
                      >
                        Needs changes
                      </button>
                    ) : null}
                    {!selectedDoctorDetail.doctor.terminated &&
                    selectedDoctorDetail.doctor.verification_status ===
                      "rejected" ? (
                      <button
                        className={styles.ghostButton}
                        type="button"
                        onClick={() =>
                          void handleMovePending(
                            selectedDoctorDetail.doctor.user_id,
                          )
                        }
                      >
                        Move pending
                      </button>
                    ) : null}
                    {selectedDoctorDetail.doctor.terminated ? (
                      <button
                        className={styles.secondaryButton}
                        type="button"
                        onClick={() => {
                          setDetailActionMode("restore");
                          setDetailActionError(null);
                        }}
                      >
                        Restore
                      </button>
                    ) : (
                      <button
                        className={styles.ghostButton}
                        type="button"
                        onClick={() => {
                          setDetailActionMode("terminate");
                          setDetailActionError(null);
                        }}
                      >
                        Terminate
                      </button>
                    )}
                  </div>

                  {detailActionMode ? (
                    <div className={styles.actionTray}>
                      <label className={styles.field}>
                        <span className={styles.fieldLabel}>Reason</span>
                        <textarea
                          className={styles.textArea}
                          rows={3}
                          value={detailActionReason}
                          onChange={(event) =>
                            setDetailActionReason(event.target.value)
                          }
                          placeholder="Explain the admin decision."
                        />
                      </label>
                      {detailActionError ? (
                        <p className={styles.helperText}>{detailActionError}</p>
                      ) : null}
                      <div className={styles.actionRow}>
                        <button
                          className={styles.primaryButton}
                          type="button"
                          disabled={
                            actioningDoctorId ===
                            selectedDoctorDetail.doctor.user_id
                          }
                          onClick={() => void handleSubmitDetailAction()}
                        >
                          {actioningDoctorId ===
                          selectedDoctorDetail.doctor.user_id
                            ? "Saving..."
                            : "Confirm"}
                        </button>
                        <button
                          className={styles.ghostButton}
                          type="button"
                          onClick={() => {
                            setDetailActionMode(null);
                            setDetailActionReason("");
                            setDetailActionError(null);
                          }}
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  ) : null}
                </div>
              </div>
            </section>

            <div className={styles.twoColumnLayout}>
              <AdminNotesPanel
                notes={selectedDoctorDetail.notes}
                onSubmit={handleCreateNote}
              />
              <AdminActionLogPanel
                actions={selectedDoctorDetail.recent_actions}
              />
            </div>
          </div>
        ) : null}
      </div>
    </main>
  );
}
