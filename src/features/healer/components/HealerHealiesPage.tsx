"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";

import styles from "./HealerHealiesPage.module.css";
import { HealerPortalLoadingState } from "./HealerPortalStates.tsx";
import { hasInitialHealiesData } from "../lib/healerPortalInitialState.ts";
import type { HealerAssignedHealie } from "../lib/healerPortal.ts";
import PhotoInitialsAvatar from "@/src/shared/components/PhotoInitialsAvatar";
import { clientAuthedFetchJson } from "@/src/shared/lib/clientSession";
import {
  Search,
  Filter,
  ArrowUpDown,
  Grid,
  List,
  AlertCircle,
  Clock,
  Check,
  MoreVertical,
  Calendar,
  User,
  Users,
  Activity,
  FileText,
  AlertTriangle,
  Sparkles,
  MessageSquare,
  ChevronRight
} from "lucide-react";

type SortBy = "last_contact" | "follow_up_due" | "assessment" | "urgency";
type QuickFilter =
  | "all"
  | "needs_review"
  | "due_follow_up"
  | "high_attention"
  | "awaiting_response";
type ActionMenuState = {
  healieUserId: string;
  top: number;
  left: number;
  opensUpward: boolean;
};
type HealerHealiesPageProps = {
  initialHealies?: HealerAssignedHealie[] | null;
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
    timeZone: "Asia/Kolkata",
  }).format(date);
}

function formatHealieDemographics(healie: HealerAssignedHealie): string {
  const ageLabel =
    healie.healie_age !== null ? `${healie.healie_age} yrs` : "Age N/A";
  const genderLabel = healie.healie_gender ?? "Gender N/A";

  return `${ageLabel} • ${genderLabel}`;
}

function formatHealieContact(healie: HealerAssignedHealie): string {
  if (healie.healie_email?.trim()) {
    return healie.healie_email.trim();
  }

  if (healie.healie_phone_number?.trim()) {
    return healie.healie_phone_number.trim();
  }

  return "No contact details";
}

function getHealieInitials(name: string): string {
  const initials = name
    .split(" ")
    .map((part) => part.trim()[0] ?? "")
    .filter(Boolean)
    .slice(0, 2)
    .join("");

  return initials.toUpperCase() || "PT";
}

function isReviewDue(healie: HealerAssignedHealie): boolean {
  return (
    healie.care_status === "high_attention" ||
    (healie.next_review_due_at
      ? getTimestamp(healie.next_review_due_at) <= Date.now()
      : false)
  );
}

function needsAttention(healie: HealerAssignedHealie): boolean {
  return (
    healie.care_status === "high_attention" ||
    healie.latest_chat_escalation ||
    healie.latest_chat_severity === "high" ||
    healie.latest_chat_severity === "medium" ||
    isReviewDue(healie) ||
    healie.due_follow_up_count > 0
  );
}

function urgencyScore(healie: HealerAssignedHealie): number {
  return (
    (healie.care_status === "high_attention" ? 4 : 0) +
    (healie.latest_chat_escalation ? 3 : 0) +
    Math.min(healie.due_follow_up_count, 2) +
    (healie.latest_chat_severity === "high"
      ? 2
      : healie.latest_chat_severity === "medium"
        ? 1
        : 0) +
    (isReviewDue(healie) ? 1 : 0)
  );
}

function matchesQuickFilter(
  healie: HealerAssignedHealie,
  filter: QuickFilter,
): boolean {
  switch (filter) {
    case "needs_review":
      return isReviewDue(healie);
    case "due_follow_up":
      return healie.due_follow_up_count > 0;
    case "high_attention":
      return healie.care_status === "high_attention";
    case "awaiting_response":
      return healie.care_status === "awaiting_response";
    default:
      return true;
  }
}

function matchesSearch(
  healie: HealerAssignedHealie,
  searchQuery: string,
): boolean {
  if (!searchQuery.trim()) {
    return true;
  }

  const normalizedQuery = searchQuery.trim().toLowerCase();
  const haystack = [
    healie.healie_name,
    healie.healie_email,
    healie.healie_phone_number,
  ]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();

  return haystack.includes(normalizedQuery);
}

function sortHealies(
  healies: HealerAssignedHealie[],
  sortBy: SortBy,
): HealerAssignedHealie[] {
  const next = [...healies];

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

function getHealieSummary(healie: HealerAssignedHealie): string {
  return (
    healie.healer_brief.summary ??
    healie.latest_assessment_summary ??
    "No completed assessment summary is available yet for this healie."
  );
}

function truncateCopy(value: string, maxLength: number): string {
  if (value.length <= maxLength) {
    return value;
  }

  return `${value.slice(0, maxLength - 1).trimEnd()}…`;
}

function getCareStatusLabel(
  status: HealerAssignedHealie["care_status"],
): string {
  switch (status) {
    case "new_healie":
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
      return "Healie";
  }
}

function getCareStatusClass(
  status: HealerAssignedHealie["care_status"],
): string {
  switch (status) {
    case "high_attention":
      return styles.healieStatusCritical;
    case "awaiting_response":
      return styles.healieStatusWaiting;
    case "completed_care":
      return styles.healieStatusComplete;
    case "new_healie":
      return styles.healieStatusNew;
    default:
      return styles.healieStatusActive;
  }
}

function getWorkflowSummary(healie: HealerAssignedHealie): string {
  if (healie.due_follow_up_count > 0) {
    return `${healie.due_follow_up_count} due follow-up${healie.due_follow_up_count === 1 ? "" : "s"}`;
  }

  if (healie.open_follow_up_count > 0) {
    return `${healie.open_follow_up_count} open follow-up${healie.open_follow_up_count === 1 ? "" : "s"}`;
  }

  if (isReviewDue(healie)) {
    return "Review due";
  }

  return "Stable workflow";
}

function getWorkflowMeta(healie: HealerAssignedHealie): string {
  if (healie.next_review_due_at) {
    return `Review by ${formatDateLabel(healie.next_review_due_at)}`;
  }

  if (healie.last_reviewed_at) {
    return `Reviewed ${formatDateLabel(healie.last_reviewed_at)}`;
  }

  return `Latest assessment ${formatDateLabel(healie.latest_assessment_at)}`;
}

export default function HealerHealiesPage({
  initialHealies = null,
}: HealerHealiesPageProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const actionMenuRef = useRef<HTMLDivElement | null>(null);
  const [loading, setLoading] = useState(
    !hasInitialHealiesData(initialHealies),
  );
  const [error, setError] = useState<string | null>(null);
  const [healies, setHealies] = useState<HealerAssignedHealie[]>(
    initialHealies ?? [],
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

  const [viewMode, setViewMode] = useState<"list" | "grid">("list");

  useEffect(() => {
    if (typeof window !== "undefined") {
      const saved = window.localStorage.getItem("healer_healies_view_mode");
      if (saved === "grid" || saved === "list") {
        setViewMode(saved);
      }
    }
  }, []);

  const handleViewModeChange = (mode: "list" | "grid") => {
    setViewMode(mode);
    if (typeof window !== "undefined") {
      window.localStorage.setItem("healer_healies_view_mode", mode);
    }
  };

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
    if (hasInitialHealiesData(initialHealies)) {
      return;
    }

    let active = true;

    async function loadHealies() {
      setLoading(true);
      setError(null);

      try {
        const data = (await clientAuthedFetchJson("/api/healer/healies", {
          onMissingSession: () => {
            window.location.href =
              "/auth?type=healer&next=%2Fhealer%2Fhealies";
          },
          defaultErrorMessage: "Failed to load assigned healies.",
        })) as { healies: HealerAssignedHealie[] };

        if (!active) {
          return;
        }

        setHealies(data.healies);
      } catch (caughtError) {
        if (!active) {
          return;
        }

        setError(
          caughtError instanceof Error
            ? caughtError.message
            : "Something went wrong while loading healies.",
        );
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    void loadHealies();

    return () => {
      active = false;
    };
  }, [initialHealies]);

  useEffect(() => {
    if (!actionMenuState) {
      return;
    }

    function handlePointerDown(event: MouseEvent) {
      if (!actionMenuRef.current) {
        const target = event.target as HTMLElement | null;
        if (!target?.closest('[data-healie-action-button="true"]')) {
          setActionMenuState(null);
        }
        return;
      }

      const target = event.target as HTMLElement | null;

      if (
        !actionMenuRef.current.contains(event.target as Node) &&
        !target?.closest('[data-healie-action-button="true"]')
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
      needsAttentionCount: healies.filter((healie) => needsAttention(healie))
        .length,
      dueFollowUpCount: healies.reduce(
        (count, healie) => count + healie.due_follow_up_count,
        0,
      ),
      awaitingResponseCount: healies.filter(
        (healie) => healie.care_status === "awaiting_response",
      ).length,
      totalAssignedCount: healies.length,
    }),
    [healies],
  );

  const visibleHealies = useMemo(
    () =>
      sortHealies(
        healies.filter(
          (healie) =>
            matchesQuickFilter(healie, quickFilter) &&
            matchesSearch(healie, searchQuery),
        ),
        sortBy,
      ),
    [healies, quickFilter, searchQuery, sortBy],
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
        <section className={styles.hero}>
          <div className={styles.heroCopy}>
            <span className={styles.eyebrow}>Healies</span>
            <div className={styles.heroHeader}>
              <div className={styles.heroTitleBlock}>
                <h1 className={styles.title}>Healie roster</h1>
                <p className={styles.body}>
                  Manage your assigned healies, surface who needs attention
                  first, and move into the next clinical action from one
                  consistent roster view.
                </p>
              </div>
            </div>
          </div>
          <div className={styles.dashboardActions}>
            <Link
              className={styles.secondaryAction}
              href="/healer/appointments"
            >
              Open appointments
            </Link>
          </div>
        </section>

        {loading ? (
          <HealerPortalLoadingState
            title="Loading healies"
            body="Pulling together your assigned healies."
          />
        ) : null}

        {!loading && error ? (
          <section className={`${styles.infoCard} ${styles.errorCard}`}>
            <h2 className={styles.sectionTitle}>Healies issue</h2>
            <p className={styles.sectionBody}>{error}</p>
          </section>
        ) : null}

        {!loading && !error ? (
          <>
            <section className={styles.utilityBand}>
              <article className={`${styles.utilityPill} ${styles.attention}`}>
                <div className={styles.utilityPillHeader}>
                  <span className={styles.utilityLabel}>Needs attention</span>
                  <div className={styles.utilityIconWrapper}>
                    <AlertTriangle size={18} />
                  </div>
                </div>
                <span className={styles.utilityValue}>
                  {summary.needsAttentionCount}
                </span>
                <p className={styles.utilityMeta}>
                  Escalations, high attention, and overdue reviews.
                </p>
              </article>
              <article className={`${styles.utilityPill} ${styles.followup}`}>
                <div className={styles.utilityPillHeader}>
                  <span className={styles.utilityLabel}>Due follow-ups</span>
                  <div className={styles.utilityIconWrapper}>
                    <Clock size={18} />
                  </div>
                </div>
                <span className={styles.utilityValue}>
                  {summary.dueFollowUpCount}
                </span>
                <p className={styles.utilityMeta}>
                  Open follow-up tasks already past due.
                </p>
              </article>
              <article className={styles.utilityPill}>
                <div className={styles.utilityPillHeader}>
                  <span className={styles.utilityLabel}>Awaiting response</span>
                  <div className={styles.utilityIconWrapper}>
                    <MessageSquare size={18} />
                  </div>
                </div>
                <span className={styles.utilityValue}>
                  {summary.awaitingResponseCount}
                </span>
                <p className={styles.utilityMeta}>
                  Healies waiting on the next healer touchpoint.
                </p>
              </article>
              <article className={styles.utilityPill}>
                <div className={styles.utilityPillHeader}>
                  <span className={styles.utilityLabel}>Total assigned</span>
                  <div className={styles.utilityIconWrapper}>
                    <Users size={18} />
                  </div>
                </div>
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
                  <p className={styles.kicker}>Healies list</p>
                  <h2 className={styles.sectionTitle}>Assigned healies</h2>
                  <p className={styles.sectionBody}>
                    Search the roster, filter by workflow state, and open
                    actions directly from each healie card.
                  </p>
                </div>
              </div>

              <div className={styles.toolbarWrapper}>
                <div className={styles.rosterToolbarLeft}>
                  <label className={`${styles.fieldLabel} ${styles.searchField}`}>
                    <span>Search healies</span>
                    <div className={styles.inputWrapper}>
                      <Search className={styles.inputIcon} size={18} />
                      <input
                        className={`${styles.input} ${styles.inputWithIcon}`}
                        type="search"
                        placeholder="Search by name, email or phone..."
                        value={searchQuery}
                        onChange={(event) => setSearchQuery(event.target.value)}
                      />
                    </div>
                  </label>

                  <label className={`${styles.fieldLabel} ${styles.selectField}`}>
                    <span>Filter</span>
                    <div className={styles.inputWrapper}>
                      <Filter className={styles.inputIcon} size={16} />
                      <select
                        className={`${styles.input} ${styles.select} ${styles.inputWithIcon}`}
                        value={quickFilter}
                        onChange={(event) =>
                          setQuickFilter(event.target.value as QuickFilter)
                        }
                      >
                        <option value="all">All healies</option>
                        <option value="needs_review">Needs review</option>
                        <option value="due_follow_up">Due follow-up</option>
                        <option value="high_attention">High attention</option>
                        <option value="awaiting_response">Awaiting response</option>
                      </select>
                    </div>
                  </label>

                  <label className={`${styles.fieldLabel} ${styles.selectField}`}>
                    <span>Sort by</span>
                    <div className={styles.inputWrapper}>
                      <ArrowUpDown className={styles.inputIcon} size={16} />
                      <select
                        className={`${styles.input} ${styles.select} ${styles.inputWithIcon}`}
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
                    </div>
                  </label>
                </div>

                <div className={styles.rosterToolbarRight}>
                  <div className={styles.fieldLabel}>
                    <span>Layout View</span>
                    <div className={styles.viewToggle}>
                      <button
                        type="button"
                        className={`${styles.toggleBtn} ${viewMode === "list" ? styles.toggleBtnActive : ""}`}
                        onClick={() => handleViewModeChange("list")}
                        title="List View"
                      >
                        <List size={20} />
                      </button>
                      <button
                        type="button"
                        className={`${styles.toggleBtn} ${viewMode === "grid" ? styles.toggleBtnActive : ""}`}
                        onClick={() => handleViewModeChange("grid")}
                        title="Grid View"
                      >
                        <Grid size={20} />
                      </button>
                    </div>
                  </div>
                </div>
              </div>

              <div className={styles.rosterMetaRow}>
                <span>
                  Showing {visibleHealies.length} of {healies.length} assigned healie
                  {healies.length === 1 ? "" : "s"}.
                </span>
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

              {visibleHealies.length > 0 ? (
                viewMode === "list" ? (
                  <div className={styles.healieList}>
                    {visibleHealies.map((healie) => {
                      const actionMenuOpen =
                        actionMenuState?.healieUserId ===
                        healie.healie_user_id;
                      const healieSummary = getHealieSummary(healie);

                      let workflowClass = styles.stable;
                      if (healie.due_follow_up_count > 0) {
                        workflowClass = styles.due;
                      } else if (isReviewDue(healie) || healie.care_status === "high_attention") {
                        workflowClass = styles.attention;
                      }

                      return (
                        <div
                          key={healie.healie_user_id}
                          className={styles.rowCard}
                          onClick={(event) => {
                            const target = event.target as HTMLElement;
                            if (
                              !target.closest(`.${styles.actionMenuWrap}`) &&
                              !target.closest("button")
                            ) {
                              router.push(
                                `/healer/healies/${healie.healie_user_id}`,
                              );
                            }
                          }}
                        >
                          <div className={styles.profileSection}>
                            <div className={styles.avatarWrapper}>
                              <PhotoInitialsAvatar
                                src={healie.healie_photo_url}
                                initials={getHealieInitials(
                                  healie.healie_name,
                                )}
                                className={styles.avatar}
                                imageClassName={styles.avatar}
                              />
                            </div>
                            <div className={styles.identityCopy}>
                              <p className={styles.healieName}>
                                {healie.healie_name}
                              </p>
                              <p className={styles.healieContact}>
                                {formatHealieContact(healie)}
                              </p>
                              <span className={styles.demographics}>
                                {formatHealieDemographics(healie)}
                              </span>
                            </div>
                          </div>

                          <div className={styles.statusSection}>
                            <span
                              className={`${styles.statusBadge} ${getCareStatusClass(
                                healie.care_status,
                              )}`}
                            >
                              {healie.care_status === "high_attention" && <AlertTriangle size={12} />}
                              {healie.care_status === "awaiting_response" && <Clock size={12} />}
                              {healie.care_status === "new_healie" && <Sparkles size={12} />}
                              {healie.care_status === "ongoing_care" && <Activity size={12} />}
                              {healie.care_status === "completed_care" && <Check size={12} />}
                              {getCareStatusLabel(healie.care_status)}
                            </span>
                          </div>

                          <div className={styles.snapshotSection}>
                            <div className={styles.snapshotCard}>
                              <p className={styles.snapshotText}>
                                {truncateCopy(healieSummary, 120)}
                              </p>
                            </div>
                            <p className={styles.assessmentLabel}>
                              <FileText size={12} />
                              Assessment: {formatDateLabel(healie.latest_assessment_at)}
                            </p>
                          </div>

                          <div className={styles.workflowSection}>
                            <span className={`${styles.workflowStatus} ${workflowClass}`}>
                              {healie.due_follow_up_count > 0 ? (
                                <AlertCircle size={14} />
                              ) : (
                                <Check size={14} />
                              )}
                              {getWorkflowSummary(healie)}
                            </span>
                            <div className={styles.timelineDetails}>
                              <span className={styles.timelineItem}>
                                <Calendar size={12} />
                                Contact: {formatDateLabel(healie.last_contact_at)}
                              </span>
                              <span className={styles.timelineItem}>
                                <User size={12} />
                                {getWorkflowMeta(healie)}
                              </span>
                            </div>
                          </div>

                          <div className={styles.actionsSection}>
                            <div
                              className={styles.actionMenuWrap}
                              ref={actionMenuOpen ? actionMenuRef : null}
                            >
                              <button
                                type="button"
                                className={styles.actionButton}
                                data-healie-action-button="true"
                                aria-label={`Open actions for ${healie.healie_name}`}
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
                                  const estimatedMenuHeight = 150;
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
                                    healieUserId: healie.healie_user_id,
                                    top: opensUpward
                                      ? rect.top - 10
                                      : rect.bottom + 10,
                                    left,
                                    opensUpward,
                                  });
                                }}
                              >
                                <MoreVertical size={16} />
                              </button>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div className={styles.healieGrid}>
                    {visibleHealies.map((healie) => {
                      const actionMenuOpen =
                        actionMenuState?.healieUserId ===
                        healie.healie_user_id;
                      const healieSummary = getHealieSummary(healie);

                      let workflowClass = styles.stable;
                      if (healie.due_follow_up_count > 0) {
                        workflowClass = styles.due;
                      } else if (isReviewDue(healie) || healie.care_status === "high_attention") {
                        workflowClass = styles.attention;
                      }

                      return (
                        <div
                          key={healie.healie_user_id}
                          className={styles.gridCard}
                          onClick={(event) => {
                            const target = event.target as HTMLElement;
                            if (
                              !target.closest(`.${styles.actionMenuWrap}`) &&
                              !target.closest("button") &&
                              !target.closest("a")
                            ) {
                              router.push(
                                `/healer/healies/${healie.healie_user_id}`,
                              );
                            }
                          }}
                        >
                          <div className={styles.gridCardHeader}>
                            <div className={styles.gridCardHeaderLeft}>
                              <PhotoInitialsAvatar
                                src={healie.healie_photo_url}
                                initials={getHealieInitials(
                                  healie.healie_name,
                                )}
                                className={styles.avatar}
                                imageClassName={styles.avatar}
                              />
                              <div className={styles.gridCardIdentity}>
                                <p className={styles.gridHealieName}>
                                  {healie.healie_name}
                                </p>
                                <p className={styles.gridHealieContact}>
                                  {formatHealieContact(healie)}
                                </p>
                              </div>
                            </div>
                            <div className={styles.gridCardHeaderRight}>
                              <div
                                className={styles.actionMenuWrap}
                                ref={actionMenuOpen ? actionMenuRef : null}
                              >
                                <button
                                  type="button"
                                  className={styles.actionButton}
                                  data-healie-action-button="true"
                                  aria-label={`Open actions for ${healie.healie_name}`}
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
                                    const estimatedMenuHeight = 150;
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
                                      healieUserId: healie.healie_user_id,
                                      top: opensUpward
                                        ? rect.top - 10
                                        : rect.bottom + 10,
                                      left,
                                      opensUpward,
                                    });
                                  }}
                                >
                                  <MoreVertical size={16} />
                                </button>
                              </div>
                            </div>
                          </div>

                          <div className={styles.gridCardSnapshot}>
                            <p className={styles.gridCardSnapshotText}>
                              {truncateCopy(healieSummary, 90)}
                            </p>
                            <p className={styles.gridCardAssessmentDate}>
                              <FileText size={12} />
                              Latest assessment: {formatDateLabel(healie.latest_assessment_at)}
                            </p>
                          </div>

                          <div className={styles.gridCardStats}>
                            <div className={styles.gridStatItem}>
                              <span className={styles.gridStatLabel}>Care Status</span>
                              <span
                                className={`${styles.statusBadge} ${getCareStatusClass(
                                  healie.care_status,
                                )}`}
                                style={{ padding: "3px 10px", fontSize: "0.7rem", display: "inline-flex", width: "fit-content" }}
                              >
                                {getCareStatusLabel(healie.care_status)}
                              </span>
                            </div>
                            <div className={styles.gridStatItem}>
                              <span className={styles.gridStatLabel}>Workflow</span>
                              <span className={`${styles.workflowStatus} ${workflowClass}`} style={{ fontSize: "0.8rem" }}>
                                {getWorkflowSummary(healie)}
                              </span>
                            </div>
                          </div>

                          <div className={styles.gridCardTimeline}>
                            <div className={styles.gridTimelineRow}>
                              <span>Last contact:</span>
                              <span style={{ fontWeight: 500, color: "var(--color-shehealy-ink)" }}>
                                {formatDateLabel(healie.last_contact_at)}
                              </span>
                            </div>
                            <div className={styles.gridTimelineRow}>
                              <span>Next Review:</span>
                              <span style={{ fontWeight: 500, color: "var(--color-shehealy-ink)" }}>
                                {healie.next_review_due_at ? formatDateLabel(healie.next_review_due_at) : "Not scheduled"}
                              </span>
                            </div>
                          </div>

                          <div className={styles.gridCardActionArea}>
                            <span className={styles.gridCardDemographics}>
                              {formatHealieDemographics(healie)}
                            </span>
                            <span className={styles.gridCardLink}>
                              Open Profile <ChevronRight size={14} />
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )
              ) : (
                <article className={styles.emptyWorkflowItem}>
                  <div className={styles.emptyIconWrapper}>
                    <AlertCircle size={32} />
                  </div>
                  <p className={styles.itemTitle}>
                    No healies match this view
                  </p>
                  <p className={styles.itemMeta}>
                    Try broadening your search or clearing the active filters to
                    see more of your roster.
                  </p>
                  {hasActiveFilters && (
                    <button
                      className={styles.emptyBtn}
                      type="button"
                      onClick={resetFilters}
                    >
                      Reset filters
                    </button>
                  )}
                </article>
              )}
            </section>

            {actionMenuState
              ? (() => {
                  const activeHealie = visibleHealies.find(
                    (healie) =>
                      healie.healie_user_id === actionMenuState.healieUserId,
                  );

                  if (!activeHealie) {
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
                      aria-label="Healie actions"
                      style={{
                        top: `${actionMenuState.top}px`,
                        left: `${actionMenuState.left}px`,
                      }}
                    >
                      <p className={styles.actionMenuTitle}>Actions</p>

                      <Link
                        href={`/healer/healies/${activeHealie.healie_user_id}`}
                        className={styles.actionMenuItem}
                        onClick={() => setActionMenuState(null)}
                      >
                        Open Healie Profile
                      </Link>

                      {activeHealie.latest_appointment?.id ? (
                        <Link
                          href={`/healer/consultations/${activeHealie.latest_appointment.id}`}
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
