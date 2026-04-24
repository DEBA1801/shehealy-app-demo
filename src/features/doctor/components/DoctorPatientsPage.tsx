"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";

import styles from "@/src/features/doctor/components/DoctorPortalPage.module.css";
import { DoctorPortalLoadingState } from "@/src/features/doctor/components/DoctorPortalStates";
import { hasInitialPatientsData } from "@/src/features/doctor/lib/doctorPortalInitialState";
import type { DoctorAssignedPatient } from "@/src/features/doctor/lib/doctorPortal";
import PhotoInitialsAvatar from "@/src/shared/components/PhotoInitialsAvatar";
import { clientAuthedFetchJson } from "@/src/shared/lib/clientSession";

type SortBy = "last_contact" | "follow_up_due" | "assessment" | "urgency";
type QuickFilter =
  | "all"
  | "needs_review"
  | "due_follow_up"
  | "high_attention"
  | "awaiting_response";
type ActionMenuState = {
  patientUserId: string;
  top: number;
  left: number;
  opensUpward: boolean;
};
type DoctorPatientsPageProps = {
  initialPatients?: DoctorAssignedPatient[] | null;
};

function isQuickFilter(value: string | null): value is QuickFilter {
  return (
    value === "all" ||
    value === "needs_review" ||
    value === "due_follow_up" ||
    value === "high_attention" ||
    value === "awaiting_response"
  );
}

function isSortBy(value: string | null): value is SortBy {
  return (
    value === "last_contact" ||
    value === "follow_up_due" ||
    value === "assessment" ||
    value === "urgency"
  );
}

function getInitialQuickFilter(searchParams: {
  get: (key: string) => string | null;
}): QuickFilter {
  const value = searchParams.get("filter");
  return isQuickFilter(value) ? value : "all";
}

function getInitialSortBy(searchParams: {
  get: (key: string) => string | null;
}): SortBy {
  const value = searchParams.get("sort");
  return isSortBy(value) ? value : "urgency";
}

function getTimestamp(dateString: string | null): number {
  if (!dateString) {
    return 0;
  }

  const date = new Date(dateString);
  return Number.isNaN(date.getTime()) ? 0 : date.getTime();
}

function formatDateLabel(dateString: string | null): string {
  if (!dateString) {
    return "Not available";
  }

  const date = new Date(dateString);

  if (Number.isNaN(date.getTime())) {
    return "Not available";
  }

  return new Intl.DateTimeFormat("en-IN", {
    dateStyle: "medium",
  }).format(date);
}

function formatPatientDemographics(patient: DoctorAssignedPatient): string {
  const ageLabel =
    patient.patient_age !== null ? String(patient.patient_age) : "Age N/A";
  const genderLabel = patient.patient_gender ?? "Gender N/A";

  return `${ageLabel} • ${genderLabel}`;
}

function formatPatientContact(patient: DoctorAssignedPatient): string {
  if (patient.patient_email?.trim()) {
    return patient.patient_email.trim();
  }

  if (patient.patient_phone_number?.trim()) {
    return patient.patient_phone_number.trim();
  }

  return "No contact details";
}

function getPatientInitials(name: string): string {
  const initials = name
    .split(" ")
    .map((part) => part.trim()[0] ?? "")
    .filter(Boolean)
    .slice(0, 2)
    .join("");

  return initials.toUpperCase() || "PT";
}

function isReviewDue(patient: DoctorAssignedPatient): boolean {
  return (
    patient.care_status === "high_attention" ||
    (patient.next_review_due_at
      ? getTimestamp(patient.next_review_due_at) <= Date.now()
      : false)
  );
}

function needsAttention(patient: DoctorAssignedPatient): boolean {
  return (
    patient.care_status === "high_attention" ||
    patient.latest_chat_escalation ||
    patient.latest_chat_severity === "high" ||
    patient.latest_chat_severity === "medium" ||
    isReviewDue(patient) ||
    patient.due_follow_up_count > 0
  );
}

function urgencyScore(patient: DoctorAssignedPatient): number {
  return (
    (patient.care_status === "high_attention" ? 4 : 0) +
    (patient.latest_chat_escalation ? 3 : 0) +
    Math.min(patient.due_follow_up_count, 2) +
    (patient.latest_chat_severity === "high"
      ? 2
      : patient.latest_chat_severity === "medium"
        ? 1
        : 0) +
    (isReviewDue(patient) ? 1 : 0)
  );
}

function matchesQuickFilter(
  patient: DoctorAssignedPatient,
  filter: QuickFilter,
): boolean {
  switch (filter) {
    case "needs_review":
      return isReviewDue(patient);
    case "due_follow_up":
      return patient.due_follow_up_count > 0;
    case "high_attention":
      return patient.care_status === "high_attention";
    case "awaiting_response":
      return patient.care_status === "awaiting_response";
    default:
      return true;
  }
}

function matchesSearch(
  patient: DoctorAssignedPatient,
  searchQuery: string,
): boolean {
  if (!searchQuery.trim()) {
    return true;
  }

  const normalizedQuery = searchQuery.trim().toLowerCase();
  const haystack = [
    patient.patient_name,
    patient.patient_email,
    patient.patient_phone_number,
  ]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();

  return haystack.includes(normalizedQuery);
}

function sortPatients(
  patients: DoctorAssignedPatient[],
  sortBy: SortBy,
): DoctorAssignedPatient[] {
  const next = [...patients];

  next.sort((left, right) => {
    if (sortBy === "follow_up_due") {
      return right.due_follow_up_count - left.due_follow_up_count;
    }

    if (sortBy === "assessment") {
      return (
        getTimestamp(right.latest_assessment_at) -
        getTimestamp(left.latest_assessment_at)
      );
    }

    if (sortBy === "last_contact") {
      return (
        getTimestamp(right.last_contact_at) - getTimestamp(left.last_contact_at)
      );
    }

    return urgencyScore(right) - urgencyScore(left);
  });

  return next;
}

function getPatientSummary(patient: DoctorAssignedPatient): string {
  return (
    patient.doctor_brief.summary ??
    patient.latest_assessment_summary ??
    "No completed assessment summary is available yet for this patient."
  );
}

function truncateCopy(value: string, maxLength: number): string {
  if (value.length <= maxLength) {
    return value;
  }

  return `${value.slice(0, maxLength - 1).trimEnd()}…`;
}

function getCareStatusLabel(
  status: DoctorAssignedPatient["care_status"],
): string {
  switch (status) {
    case "new_patient":
      return "New";
    case "ongoing_care":
      return "Active";
    case "high_attention":
      return "High attention";
    case "awaiting_response":
      return "Awaiting response";
    case "completed_care":
      return "Completed";
    default:
      return "Patient";
  }
}

function getCareStatusClass(
  status: DoctorAssignedPatient["care_status"],
): string {
  switch (status) {
    case "high_attention":
      return styles.patientStatusCritical;
    case "awaiting_response":
      return styles.patientStatusWaiting;
    case "completed_care":
      return styles.patientStatusComplete;
    case "new_patient":
      return styles.patientStatusNew;
    default:
      return styles.patientStatusActive;
  }
}

function getWorkflowSummary(patient: DoctorAssignedPatient): string {
  if (patient.due_follow_up_count > 0) {
    return `${patient.due_follow_up_count} due follow-up${patient.due_follow_up_count === 1 ? "" : "s"}`;
  }

  if (patient.open_follow_up_count > 0) {
    return `${patient.open_follow_up_count} open follow-up${patient.open_follow_up_count === 1 ? "" : "s"}`;
  }

  if (isReviewDue(patient)) {
    return "Review due";
  }

  return "Stable workflow";
}

function getWorkflowMeta(patient: DoctorAssignedPatient): string {
  if (patient.next_review_due_at) {
    return `Review by ${formatDateLabel(patient.next_review_due_at)}`;
  }

  if (patient.last_reviewed_at) {
    return `Reviewed ${formatDateLabel(patient.last_reviewed_at)}`;
  }

  return `Latest assessment ${formatDateLabel(patient.latest_assessment_at)}`;
}

export default function DoctorPatientsPage({
  initialPatients = null,
}: DoctorPatientsPageProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const actionMenuRef = useRef<HTMLDivElement | null>(null);
  const [loading, setLoading] = useState(
    !hasInitialPatientsData(initialPatients),
  );
  const [error, setError] = useState<string | null>(null);
  const [patients, setPatients] = useState<DoctorAssignedPatient[]>(
    initialPatients ?? [],
  );
  const [searchQuery, setSearchQuery] = useState("");
  const [quickFilter, setQuickFilter] = useState<QuickFilter>(() =>
    getInitialQuickFilter(searchParams),
  );
  const [sortBy, setSortBy] = useState<SortBy>(() =>
    getInitialSortBy(searchParams),
  );
  const [actionMenuState, setActionMenuState] =
    useState<ActionMenuState | null>(null);

  useEffect(() => {
    const nextQuickFilter = searchParams.get("filter");
    const nextSortBy = searchParams.get("sort");

    if (isQuickFilter(nextQuickFilter)) {
      setQuickFilter(nextQuickFilter);
    } else {
      setQuickFilter("all");
    }

    if (isSortBy(nextSortBy)) {
      setSortBy(nextSortBy);
    } else {
      setSortBy("urgency");
    }
  }, [searchParams]);

  useEffect(() => {
    if (hasInitialPatientsData(initialPatients)) {
      return;
    }

    let active = true;

    async function loadPatients() {
      setLoading(true);
      setError(null);

      try {
        const data = (await clientAuthedFetchJson("/api/doctor/patients", {
          onMissingSession: () => {
            window.location.href =
              "/auth?type=doctor&next=%2Fdoctor%2Fpatients";
          },
          defaultErrorMessage: "Failed to load assigned patients.",
        })) as { patients: DoctorAssignedPatient[] };

        if (!active) {
          return;
        }

        setPatients(data.patients);
      } catch (caughtError) {
        if (!active) {
          return;
        }

        setError(
          caughtError instanceof Error
            ? caughtError.message
            : "Something went wrong while loading patients.",
        );
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    void loadPatients();

    return () => {
      active = false;
    };
  }, [initialPatients]);

  useEffect(() => {
    if (!actionMenuState) {
      return;
    }

    function handlePointerDown(event: MouseEvent) {
      if (!actionMenuRef.current) {
        const target = event.target as HTMLElement | null;
        if (!target?.closest('[data-patient-action-button="true"]')) {
          setActionMenuState(null);
        }
        return;
      }

      const target = event.target as HTMLElement | null;

      if (
        !actionMenuRef.current.contains(event.target as Node) &&
        !target?.closest('[data-patient-action-button="true"]')
      ) {
        setActionMenuState(null);
      }
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setActionMenuState(null);
      }
    }

    function handleViewportChange() {
      setActionMenuState(null);
    }

    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    window.addEventListener("resize", handleViewportChange);
    window.addEventListener("scroll", handleViewportChange, true);

    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("resize", handleViewportChange);
      window.removeEventListener("scroll", handleViewportChange, true);
    };
  }, [actionMenuState]);

  const summary = useMemo(
    () => ({
      needsAttentionCount: patients.filter((patient) => needsAttention(patient))
        .length,
      dueFollowUpCount: patients.reduce(
        (count, patient) => count + patient.due_follow_up_count,
        0,
      ),
      awaitingResponseCount: patients.filter(
        (patient) => patient.care_status === "awaiting_response",
      ).length,
      totalAssignedCount: patients.length,
    }),
    [patients],
  );

  const visiblePatients = useMemo(
    () =>
      sortPatients(
        patients.filter(
          (patient) =>
            matchesQuickFilter(patient, quickFilter) &&
            matchesSearch(patient, searchQuery),
        ),
        sortBy,
      ),
    [patients, quickFilter, searchQuery, sortBy],
  );

  const hasActiveFilters =
    searchQuery.trim().length > 0 ||
    quickFilter !== "all" ||
    sortBy !== "urgency";

  function resetFilters() {
    setSearchQuery("");
    setQuickFilter("all");
    setSortBy("urgency");
  }

  return (
    <main className={styles.shell}>
      <div className={styles.layout}>
        <section className={`${styles.hero} ${styles.dashboardHero}`}>
          <div className={styles.heroCopy}>
            <p className={styles.eyebrow}>Patients</p>
            <div className={styles.heroHeader}>
              <div className={styles.heroTitleBlock}>
                <h1 className={`${styles.title} ${styles.dashboardTitle}`}>
                  Patient roster
                </h1>
                <p className={`${styles.body} ${styles.dashboardBody}`}>
                  Manage your assigned patients, surface who needs attention
                  first, and move into the next clinical action from one
                  consistent roster view.
                </p>
              </div>
              <div className={styles.dashboardActions}>
                <Link
                  className={styles.secondaryAction}
                  href="/doctor/appointments"
                >
                  Open appointments
                </Link>
              </div>
            </div>
          </div>
        </section>

        {loading ? (
          <DoctorPortalLoadingState
            title="Loading patients"
            body="Pulling together your assigned patients."
          />
        ) : null}

        {!loading && error ? (
          <section className={`${styles.infoCard} ${styles.errorCard}`}>
            <h2 className={styles.sectionTitle}>Patients issue</h2>
            <p className={styles.sectionBody}>{error}</p>
          </section>
        ) : null}

        {!loading && !error ? (
          <>
            <section className={styles.utilityBand}>
              <article className={styles.utilityPill}>
                <span className={styles.utilityLabel}>Needs attention</span>
                <span className={styles.utilityValue}>
                  {summary.needsAttentionCount}
                </span>
                <p className={styles.utilityMeta}>
                  Escalations, high attention, and overdue reviews.
                </p>
              </article>
              <article className={styles.utilityPill}>
                <span className={styles.utilityLabel}>Due follow-ups</span>
                <span className={styles.utilityValue}>
                  {summary.dueFollowUpCount}
                </span>
                <p className={styles.utilityMeta}>
                  Open follow-up tasks already past due.
                </p>
              </article>
              <article className={styles.utilityPill}>
                <span className={styles.utilityLabel}>Awaiting response</span>
                <span className={styles.utilityValue}>
                  {summary.awaitingResponseCount}
                </span>
                <p className={styles.utilityMeta}>
                  Patients waiting on the next doctor touchpoint.
                </p>
              </article>
              <article className={styles.utilityPill}>
                <span className={styles.utilityLabel}>Total assigned</span>
                <span className={styles.utilityValue}>
                  {summary.totalAssignedCount}
                </span>
                <p className={styles.utilityMeta}>
                  Everyone currently under your care.
                </p>
              </article>
            </section>

            <section className={styles.panel}>
              <div className={styles.panelHeader}>
                <div>
                  <p className={styles.kicker}>Patients list</p>
                  <h2 className={styles.sectionTitle}>Assigned patients</h2>
                  <p className={styles.sectionBody}>
                    Search the roster, filter by workflow state, and open
                    actions directly from each patient row.
                  </p>
                </div>
              </div>

              <div className={styles.patientRosterToolbar}>
                <label className={styles.patientSearchField}>
                  <span className={styles.inputLabel}>Search patients</span>
                  <input
                    className={styles.input}
                    type="search"
                    placeholder="Search patients..."
                    value={searchQuery}
                    onChange={(event) => setSearchQuery(event.target.value)}
                  />
                </label>

                <label className={styles.patientSelectField}>
                  <span className={styles.inputLabel}>Filter</span>
                  <select
                    className={styles.input}
                    value={quickFilter}
                    onChange={(event) =>
                      setQuickFilter(event.target.value as QuickFilter)
                    }
                  >
                    <option value="all">All patients</option>
                    <option value="needs_review">Needs review</option>
                    <option value="due_follow_up">Due follow-up</option>
                    <option value="high_attention">High attention</option>
                    <option value="awaiting_response">Awaiting response</option>
                  </select>
                </label>

                <label className={styles.patientSelectField}>
                  <span className={styles.inputLabel}>Sort by</span>
                  <select
                    className={styles.input}
                    value={sortBy}
                    onChange={(event) =>
                      setSortBy(event.target.value as SortBy)
                    }
                  >
                    <option value="urgency">Urgency</option>
                    <option value="last_contact">Last contact</option>
                    <option value="follow_up_due">Follow-up due</option>
                    <option value="assessment">Latest assessment</option>
                  </select>
                </label>
              </div>

              <div className={styles.patientRosterMetaRow}>
                <p className={styles.utilityMeta}>
                  Showing {visiblePatients.length} of {patients.length} assigned
                  patient
                  {patients.length === 1 ? "" : "s"}.
                </p>
                {hasActiveFilters ? (
                  <button
                    className={styles.secondaryButton}
                    type="button"
                    onClick={resetFilters}
                  >
                    Reset filters
                  </button>
                ) : null}
              </div>

              {visiblePatients.length > 0 ? (
                <div className={styles.patientTableWrap}>
                  <table className={styles.patientTable}>
                    <thead>
                      <tr>
                        <th>Patient</th>
                        <th>Age/Gender</th>
                        <th>Status</th>
                        <th>Last contact</th>
                        <th>Snapshot</th>
                        <th>Workflow</th>
                        <th>Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {visiblePatients.map((patient) => {
                        const actionMenuOpen =
                          actionMenuState?.patientUserId ===
                          patient.patient_user_id;
                        const patientSummary = truncateCopy(
                          getPatientSummary(patient),
                          108,
                        );

                        return (
                          <tr
                            key={patient.patient_user_id}
                            className={styles.clickableRow}
                            onClick={(event) => {
                              const target = event.target as HTMLElement;
                              if (
                                !target.closest(`.${styles.actionMenuWrap}`) &&
                                !target.closest("button")
                              ) {
                                router.push(
                                  `/doctor/patients/${patient.patient_user_id}`,
                                );
                              }
                            }}
                          >
                            <td>
                              <div className={styles.patientIdentityCell}>
                                <PhotoInitialsAvatar
                                  src={patient.patient_photo_url}
                                  initials={getPatientInitials(
                                    patient.patient_name,
                                  )}
                                  className={styles.patientAvatar}
                                  imageClassName={styles.scheduleAvatarImage}
                                />
                                <div className={styles.patientIdentityCopy}>
                                  <p className={styles.patientTableName}>
                                    {patient.patient_name}
                                  </p>
                                  <p className={styles.patientTableMeta}>
                                    {formatPatientContact(patient)}
                                  </p>
                                </div>
                              </div>
                            </td>
                            <td>
                              <p className={styles.patientTableValue}>
                                {formatPatientDemographics(patient)}
                              </p>
                            </td>
                            <td>
                              <span
                                className={`${styles.patientStatusBadge} ${getCareStatusClass(
                                  patient.care_status,
                                )}`.trim()}
                              >
                                {getCareStatusLabel(patient.care_status)}
                              </span>
                            </td>
                            <td>
                              <p className={styles.patientTableValue}>
                                {formatDateLabel(patient.last_contact_at)}
                              </p>
                              <p className={styles.patientTableMeta}>
                                Review{" "}
                                {formatDateLabel(patient.last_reviewed_at)}
                              </p>
                            </td>
                            <td>
                              <p className={styles.patientSummaryText}>
                                {patientSummary}
                              </p>
                              <p className={styles.patientTableMeta}>
                                Assessment{" "}
                                {formatDateLabel(patient.latest_assessment_at)}
                              </p>
                            </td>
                            <td>
                              <p className={styles.patientTableValue}>
                                {getWorkflowSummary(patient)}
                              </p>
                              <p className={styles.patientTableMeta}>
                                {getWorkflowMeta(patient)}
                              </p>
                            </td>
                            <td>
                              <div
                                className={styles.actionMenuWrap}
                                ref={actionMenuOpen ? actionMenuRef : null}
                              >
                                <button
                                  type="button"
                                  className={styles.actionButton}
                                  data-patient-action-button="true"
                                  aria-label={`Open actions for ${patient.patient_name}`}
                                  aria-expanded={actionMenuOpen}
                                  onClick={(event) => {
                                    if (actionMenuOpen) {
                                      setActionMenuState(null);
                                      return;
                                    }

                                    const rect =
                                      event.currentTarget.getBoundingClientRect();
                                    const menuWidth = 248;
                                    const viewportPadding = 16;
                                    const estimatedMenuHeight = 232;
                                    const opensUpward =
                                      rect.bottom + estimatedMenuHeight >
                                        window.innerHeight - viewportPadding &&
                                      rect.top > estimatedMenuHeight;
                                    const left = Math.min(
                                      Math.max(
                                        viewportPadding,
                                        rect.right - menuWidth,
                                      ),
                                      window.innerWidth -
                                        menuWidth -
                                        viewportPadding,
                                    );

                                    setActionMenuState({
                                      patientUserId: patient.patient_user_id,
                                      top: opensUpward
                                        ? rect.top - 10
                                        : rect.bottom + 10,
                                      left,
                                      opensUpward,
                                    });
                                  }}
                                >
                                  <svg viewBox="0 0 20 20" focusable="false">
                                    <circle
                                      cx="5"
                                      cy="10"
                                      r="1.25"
                                      fill="currentColor"
                                      stroke="none"
                                    />
                                    <circle
                                      cx="10"
                                      cy="10"
                                      r="1.25"
                                      fill="currentColor"
                                      stroke="none"
                                    />
                                    <circle
                                      cx="15"
                                      cy="10"
                                      r="1.25"
                                      fill="currentColor"
                                      stroke="none"
                                    />
                                  </svg>
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              ) : (
                <article className={styles.emptyWorkflowItem}>
                  <p className={styles.itemTitle}>
                    No patients match this view
                  </p>
                  <p className={styles.itemMeta}>
                    Try broadening your search or clearing the active filters to
                    see more of your roster.
                  </p>
                </article>
              )}
            </section>

            {actionMenuState
              ? (() => {
                  const activePatient = visiblePatients.find(
                    (patient) =>
                      patient.patient_user_id === actionMenuState.patientUserId,
                  );

                  if (!activePatient) {
                    return null;
                  }

                  return (
                    <div
                      ref={actionMenuRef}
                      className={`${styles.actionMenu} ${styles.floatingActionMenu} ${
                        actionMenuState.opensUpward
                          ? styles.floatingActionMenuUpward
                          : ""
                      }`.trim()}
                      role="menu"
                      aria-label="Patient actions"
                      style={{
                        top: `${actionMenuState.top}px`,
                        left: `${actionMenuState.left}px`,
                      }}
                    >
                      <p className={styles.actionMenuTitle}>Actions</p>

                      <Link
                        href={`/doctor/patients/${activePatient.patient_user_id}`}
                        className={styles.actionMenuItem}
                        onClick={() => setActionMenuState(null)}
                      >
                        Open Patient Profile
                      </Link>

                      {activePatient.latest_appointment?.id ? (
                        <Link
                          href={`/doctor/consultations/${activePatient.latest_appointment.id}`}
                          className={styles.actionMenuItem}
                          onClick={() => setActionMenuState(null)}
                        >
                          Open last consultation
                        </Link>
                      ) : null}
                    </div>
                  );
                })()
              : null}
          </>
        ) : null}
      </div>
    </main>
  );
}
