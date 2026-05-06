"use client";

import {
  useCallback,
  useDeferredValue,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";

import AdminInlineLoader from "@/src/features/admin/components/AdminInlineLoader";
import AdminNotesPanel from "@/src/features/admin/components/AdminNotesPanel";
import styles from "@/src/features/admin/components/AdminPortalPage.module.css";
import { useAdminDoctorDetail } from "@/src/features/admin/hooks/useAdminDoctorDetail";
import { useAdminDoctors } from "@/src/features/admin/hooks/useAdminDoctors";
import {
  formatAdminDateTime,
  formatAdminDoctorFee,
  formatAdminDoctorStatus,
  getAdminDoctorDirectoryLabel,
  type AdminDoctorListItem,
  type AdminDoctorsResponse,
  type AdminDoctorRecord,
  type AdminDoctorVerificationStatus,
  type AdminDoctorView,
} from "@/src/features/admin/lib/adminDoctors";
import {
  formatDoctorDisplayName,
  getDoctorDisplayInitials,
} from "@/src/shared/lib/doctorName";
import { createDoctorProfilePhotoProxyUrl } from "@/src/shared/lib/doctorPhotos";

const sectionLabels: Record<AdminDoctorView, string> = {
  all: "All Doctors",
  pending: "Pending Reviews",
  verified: "Approved Doctors",
  rejected: "Needs Changes",
  terminated: "Terminated",
};

type AdminDoctorReviewPageProps = {
  selectedDoctorUserId?: string | null;
  initialDoctorRoster?: Extract<AdminDoctorsResponse, { items: unknown[] }> | null;
};

type ReviewActionId = AdminDoctorVerificationStatus | "terminate" | "restore";

type ReviewActionConfig = {
  id: ReviewActionId;
  label: string;
  helper: string;
  submitLabel: string;
  reasonLabel: string;
  reasonPlaceholder: string;
  requiresReason: boolean;
  tone: "default" | "danger";
};

type ActionMenuPosition = {
  top: number;
  left: number;
};

const ACTION_MENU_WIDTH = 220;
const ACTION_MENU_ESTIMATED_HEIGHT = 112;
const ACTION_MENU_GAP = 8;
const ACTION_MENU_VIEWPORT_PADDING = 16;

function FilterIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className={styles.icon}>
      <path
        d="M4 6h16M7 12h10M10 18h4"
        fill="none"
        stroke="currentColor"
        strokeLinecap="round"
        strokeWidth="1.8"
      />
    </svg>
  );
}

function MoreIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className={styles.icon}>
      <path
        d="M12 6.75a1.25 1.25 0 1 0 0-2.5 1.25 1.25 0 0 0 0 2.5Zm0 6.5a1.25 1.25 0 1 0 0-2.5 1.25 1.25 0 0 0 0 2.5Zm0 6.5a1.25 1.25 0 1 0 0-2.5 1.25 1.25 0 0 0 0 2.5Z"
        fill="currentColor"
      />
    </svg>
  );
}

function getDoctorStatusToneClass(
  doctor: Pick<AdminDoctorListItem, "terminated" | "verification_status">,
): string {
  if (doctor.terminated) {
    return styles.statusTerminated;
  }

  switch (doctor.verification_status) {
    case "verified":
      return styles.statusVerified;
    case "rejected":
      return styles.statusRejected;
    case "pending":
    default:
      return styles.statusPending;
  }
}

function formatModeLabel(mode: string): string {
  switch (mode) {
    case "video":
      return "Video";
    case "voice":
      return "Voice";
    case "chat":
      return "Chat";
    case "in_person":
      return "In person";
    default:
      return mode;
  }
}

const WEEKDAY_LABELS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

function formatWeekdayLabel(weekday: number): string {
  return WEEKDAY_LABELS[weekday] ?? `Day ${weekday}`;
}

function formatDateInTimeZone(value: string, timeZone: string): string {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "Not scheduled";
  }

  return new Intl.DateTimeFormat("en-IN", {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone,
  }).format(date);
}

function formatTimeInTimeZone(value: string, timeZone: string): string {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "Not scheduled";
  }

  return new Intl.DateTimeFormat("en-IN", {
    hour: "numeric",
    minute: "2-digit",
    timeZone,
  }).format(date);
}

function formatPlainTimeValue(value: string): string {
  const date = new Date(`2026-01-01T${value}`);

  if (Number.isNaN(date.getTime())) {
    return value;
  }

  return new Intl.DateTimeFormat("en-IN", {
    hour: "numeric",
    minute: "2-digit",
  }).format(date);
}

function formatMissingFieldLabel(field: string): string {
  return field
    .split("_")
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

function getReviewActionConfigs(
  doctor: AdminDoctorRecord,
): ReviewActionConfig[] {
  if (doctor.terminated) {
    return [
      {
        id: "restore",
        label: "Restore access",
        helper:
          "Re-enable the doctor in the admin workspace and patient directory.",
        submitLabel: "Restore doctor",
        reasonLabel: "Restore reason",
        reasonPlaceholder: "Explain why access is being restored.",
        requiresReason: true,
        tone: "default",
      },
    ];
  }

  return [
    {
      id: "verified",
      label: "Approve profile",
      helper:
        "Mark the profile as ready for the live directory and patient bookings.",
      submitLabel: "Approve doctor",
      reasonLabel: "Approval note",
      reasonPlaceholder: "Optional note for the audit log or doctor handoff.",
      requiresReason: false,
      tone: "default",
    },
    {
      id: "rejected",
      label: "Request changes",
      helper:
        "Send the profile back with concrete changes the doctor must make.",
      submitLabel: "Request changes",
      reasonLabel: "Required feedback",
      reasonPlaceholder:
        "List the missing fields, corrections, or compliance changes needed.",
      requiresReason: true,
      tone: "default",
    },
    {
      id: "pending",
      label: "Move back to pending",
      helper: "Return the profile to review without removing access entirely.",
      submitLabel: "Move to pending",
      reasonLabel: "Pending note",
      reasonPlaceholder:
        "Optional context about why this profile is back in review.",
      requiresReason: false,
      tone: "default",
    },
    {
      id: "terminate",
      label: "Terminate access",
      helper:
        "Disable the doctor from accepting patients and remove directory visibility.",
      submitLabel: "Terminate doctor",
      reasonLabel: "Termination reason",
      reasonPlaceholder:
        "Document the policy, trust, or operational reason for termination.",
      requiresReason: true,
      tone: "danger",
    },
  ];
}

function getDefaultReviewAction(doctor: AdminDoctorRecord): ReviewActionId {
  if (doctor.terminated) {
    return "restore";
  }

  if (doctor.verification_status === "rejected") {
    return "rejected";
  }

  if (doctor.verification_status === "verified") {
    return "pending";
  }

  return "verified";
}

function getSuccessMessage(action: ReviewActionId): string {
  switch (action) {
    case "verified":
      return "Doctor profile approved.";
    case "rejected":
      return "Requested changes have been sent to the doctor.";
    case "pending":
      return "Doctor profile moved back to pending review.";
    case "terminate":
      return "Doctor access terminated.";
    case "restore":
      return "Doctor access restored.";
    default:
      return "Doctor profile updated.";
  }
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

function DoctorDetailSkeleton() {
  return (
    <div className={styles.detailWorkspace} aria-hidden="true">
      <section className={styles.detailHero}>
        <div className={styles.detailHeroMain}>
          <div
            className={`${styles.detailAvatarSkeleton} ${styles.skeletonShimmer}`.trim()}
          />
          <div className={styles.detailHeroCopy}>
            <div
              className={`${styles.detailTitleSkeleton} ${styles.skeletonShimmer}`.trim()}
            />
            <div
              className={`${styles.detailMetaSkeleton} ${styles.skeletonShimmer}`.trim()}
            />
            <div
              className={`${styles.detailBodySkeleton} ${styles.skeletonShimmer}`.trim()}
            />
            <div
              className={`${styles.detailBodySkeleton} ${styles.skeletonShimmer}`.trim()}
            />
          </div>
        </div>
        <div className={styles.detailHeroAside}>
          <div
            className={`${styles.summaryCardSkeleton} ${styles.skeletonShimmer}`.trim()}
          />
          <div
            className={`${styles.summaryCardSkeleton} ${styles.skeletonShimmer}`.trim()}
          />
        </div>
      </section>

      <section className={styles.detailMetricsGrid}>
        {Array.from({ length: 4 }, (_, index) => (
          <article
            key={index}
            className={`${styles.metricCard} ${styles.metricSkeleton}`.trim()}
          >
            <div
              className={`${styles.metricSkeletonLabel} ${styles.skeletonShimmer}`.trim()}
            />
            <div
              className={`${styles.metricSkeletonValue} ${styles.skeletonShimmer}`.trim()}
            />
          </article>
        ))}
      </section>

      <div className={styles.detailContentGrid}>
        <div className={styles.detailPrimaryColumn}>
          {Array.from({ length: 3 }, (_, index) => (
            <section key={index} className={styles.panel}>
              <div
                className={`${styles.detailPanelSkeletonTall} ${styles.skeletonShimmer}`.trim()}
              />
            </section>
          ))}
        </div>
        <div className={styles.detailSecondaryColumn}>
          {Array.from({ length: 3 }, (_, index) => (
            <section key={index} className={styles.panel}>
              <div
                className={`${styles.detailPanelSkeleton} ${styles.skeletonShimmer}`.trim()}
              />
            </section>
          ))}
        </div>
      </div>
    </div>
  );
}

export default function AdminDoctorReviewPage({
  selectedDoctorUserId,
  initialDoctorRoster = null,
}: AdminDoctorReviewPageProps) {
  const router = useRouter();
  const [activeView, setActiveView] = useState<AdminDoctorView>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [page, setPage] = useState(1);
  const [filterMenuOpen, setFilterMenuOpen] = useState(false);
  const [actionMenuDoctorId, setActionMenuDoctorId] = useState<string | null>(
    null,
  );
  const [terminateTarget, setTerminateTarget] =
    useState<AdminDoctorListItem | null>(null);
  const [terminateReason, setTerminateReason] = useState("");
  const [terminateError, setTerminateError] = useState<string | null>(null);
  const [selectedReviewAction, setSelectedReviewAction] =
    useState<ReviewActionId>("verified");
  const [reviewReason, setReviewReason] = useState("");
  const [reviewError, setReviewError] = useState<string | null>(null);
  const [reviewNotice, setReviewNotice] = useState<string | null>(null);
  const [profileHistoryOpen, setProfileHistoryOpen] = useState(false);
  const deferredSearchQuery = useDeferredValue(searchQuery.trim());
  const filterMenuRef = useRef<HTMLDivElement | null>(null);
  const actionMenuRef = useRef<HTMLDivElement | null>(null);
  const actionMenuPopupRef = useRef<HTMLDivElement | null>(null);
  const tableSectionRef = useRef<HTMLElement | null>(null);
  const [actionMenuPosition, setActionMenuPosition] =
    useState<ActionMenuPosition | null>(null);

  const { loading, refreshing, error, roster, terminateDoctor } =
    useAdminDoctors(
      {
        nextPath: "/admin?workspace=doctors",
        status: activeView,
        search: deferredSearchQuery,
        page,
        limit: 12,
      },
      initialDoctorRoster,
    );

  const {
    detail,
    loading: detailLoading,
    refreshing: detailRefreshing,
    error: detailError,
    actionPending,
    addNote,
    updateVerification,
    terminateDoctor: terminateDoctorFromDetail,
    restoreDoctor,
  } = useAdminDoctorDetail(selectedDoctorUserId ?? null);

  const metricItems = useMemo(
    () => [
      {
        label: "All Doctors",
        value: roster.summary.all,
        tone: styles.metricCardAll,
        detail: "Every doctor profile currently tracked in the admin directory.",
        view: "all" as AdminDoctorView,
      },
      {
        label: "Pending Doctor Reviews",
        value: roster.summary.pending,
        tone: styles.metricCardPending,
        detail: "Doctors currently waiting for an admin review decision.",
        view: "pending" as AdminDoctorView,
      },
      {
        label: "Approved Doctors",
        value: roster.summary.verified,
        tone: styles.metricCardApproved,
        detail: "Profiles approved and ready for directory visibility or bookings.",
        view: "verified" as AdminDoctorView,
      },
      {
        label: "Changes Requested",
        value: roster.summary.rejected,
        tone: styles.metricCardWarning,
        detail: "Profiles sent back with requested corrections or missing details.",
        view: "rejected" as AdminDoctorView,
      },
      {
        label: "Rejected Doctors",
        value: roster.summary.terminated,
        tone: styles.metricCardRejected,
        detail: "Doctor accounts currently blocked from accepting patients.",
        view: "terminated" as AdminDoctorView,
      },
    ],
    [
      roster.summary.all,
      roster.summary.pending,
      roster.summary.rejected,
      roster.summary.terminated,
      roster.summary.verified,
    ],
  );
  const showBlockingSkeleton = loading && roster.items.length === 0;
  const doctorDetail = detail?.doctor ?? null;
  const detailPhotoUrl = doctorDetail
    ? createDoctorProfilePhotoProxyUrl(
        doctorDetail.slug,
        doctorDetail.photo_path,
      )
    : null;
  const reviewActions = useMemo(
    () => (doctorDetail ? getReviewActionConfigs(doctorDetail) : []),
    [doctorDetail],
  );
  const selectedReviewConfig =
    reviewActions.find((action) => action.id === selectedReviewAction) ??
    reviewActions[0] ??
    null;

  const updateActionMenuPosition = useCallback(() => {
    const trigger = actionMenuRef.current;

    if (!trigger) {
      setActionMenuPosition(null);
      return;
    }

    const triggerRect = trigger.getBoundingClientRect();
    const menuWidth =
      actionMenuPopupRef.current?.offsetWidth ?? ACTION_MENU_WIDTH;
    const menuHeight =
      actionMenuPopupRef.current?.offsetHeight ?? ACTION_MENU_ESTIMATED_HEIGHT;
    const maxLeft =
      window.innerWidth - menuWidth - ACTION_MENU_VIEWPORT_PADDING;
    const maxTop =
      window.innerHeight - menuHeight - ACTION_MENU_VIEWPORT_PADDING;
    const belowTop = triggerRect.bottom + ACTION_MENU_GAP;
    const aboveTop = triggerRect.top - menuHeight - ACTION_MENU_GAP;
    const shouldOpenAbove =
      belowTop + menuHeight >
        window.innerHeight - ACTION_MENU_VIEWPORT_PADDING &&
      aboveTop >= ACTION_MENU_VIEWPORT_PADDING;
    const nextPosition = {
      top: Math.max(
        ACTION_MENU_VIEWPORT_PADDING,
        Math.min(shouldOpenAbove ? aboveTop : belowTop, maxTop),
      ),
      left: Math.max(
        ACTION_MENU_VIEWPORT_PADDING,
        Math.min(triggerRect.right - menuWidth, maxLeft),
      ),
    };

    setActionMenuPosition((current) => {
      if (
        current &&
        current.top === nextPosition.top &&
        current.left === nextPosition.left
      ) {
        return current;
      }

      return nextPosition;
    });
  }, []);

  useEffect(() => {
    setPage(1);
  }, [activeView, deferredSearchQuery]);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      const target = event.target as Node;

      if (filterMenuRef.current && !filterMenuRef.current.contains(target)) {
        setFilterMenuOpen(false);
      }

      if (
        actionMenuRef.current &&
        !actionMenuRef.current.contains(target) &&
        !actionMenuPopupRef.current?.contains(target)
      ) {
        setActionMenuDoctorId(null);
      }
    }

    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  useLayoutEffect(() => {
    if (!actionMenuDoctorId) {
      setActionMenuPosition(null);
      return;
    }

    updateActionMenuPosition();
  }, [actionMenuDoctorId, updateActionMenuPosition]);

  useEffect(() => {
    if (!actionMenuDoctorId) {
      return;
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setActionMenuDoctorId(null);
      }
    }

    updateActionMenuPosition();
    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("resize", updateActionMenuPosition);
    window.addEventListener("scroll", updateActionMenuPosition, true);

    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("resize", updateActionMenuPosition);
      window.removeEventListener("scroll", updateActionMenuPosition, true);
    };
  }, [actionMenuDoctorId, updateActionMenuPosition]);

  useEffect(() => {
    setReviewError(null);
    setReviewNotice(null);
    setReviewReason("");
    setProfileHistoryOpen(false);
  }, [selectedDoctorUserId]);

  useEffect(() => {
    if (!doctorDetail) {
      return;
    }

    const nextAction = reviewActions.some(
      (action) => action.id === selectedReviewAction,
    )
      ? selectedReviewAction
      : getDefaultReviewAction(doctorDetail);

    setSelectedReviewAction(nextAction);
  }, [doctorDetail, reviewActions, selectedReviewAction]);

  function openDoctorProfile(doctorUserId: string) {
    router.push(`/admin/doctors/${doctorUserId}`);
  }

  function handleFilterSelect(view: AdminDoctorView) {
    setActiveView(view);
    setFilterMenuOpen(false);
  }

  function handleMetricCardSelect(view: AdminDoctorView) {
    handleFilterSelect(view);
    tableSectionRef.current?.scrollIntoView({
      behavior: "smooth",
      block: "start",
    });
  }

  async function handleTerminateDoctor() {
    if (!terminateTarget) {
      return;
    }

    const reason = terminateReason.trim();

    if (!reason) {
      setTerminateError("A termination reason is required.");
      return;
    }

    setTerminateError(null);

    try {
      await terminateDoctor(terminateTarget.user_id, reason);
      setTerminateTarget(null);
      setTerminateReason("");
      setActionMenuDoctorId(null);
    } catch (caughtError) {
      setTerminateError(
        caughtError instanceof Error
          ? caughtError.message
          : "Something went wrong while terminating this doctor.",
      );
    }
  }

  async function handleReviewActionSubmit(
    event: React.FormEvent<HTMLFormElement>,
  ) {
    event.preventDefault();

    if (!doctorDetail || !selectedReviewConfig) {
      return;
    }

    const normalizedReason = reviewReason.trim();

    if (selectedReviewConfig.requiresReason && !normalizedReason) {
      setReviewError(
        `Add ${selectedReviewConfig.reasonLabel.toLowerCase()} before continuing.`,
      );
      return;
    }

    setReviewError(null);
    setReviewNotice(null);

    try {
      switch (selectedReviewConfig.id) {
        case "verified":
        case "rejected":
        case "pending":
          await updateVerification(
            selectedReviewConfig.id,
            normalizedReason ? normalizedReason : undefined,
          );
          break;
        case "terminate":
          await terminateDoctorFromDetail(normalizedReason);
          break;
        case "restore":
          await restoreDoctor(normalizedReason);
          break;
        default:
          return;
      }

      setReviewNotice(getSuccessMessage(selectedReviewConfig.id));
      setReviewReason("");
    } catch (caughtError) {
      setReviewError(
        caughtError instanceof Error
          ? caughtError.message
          : "Something went wrong while updating this doctor profile.",
      );
    }
  }

  if (selectedDoctorUserId) {
    if (detailLoading && !doctorDetail) {
      return (
        <main className={styles.shell}>
          <div className={styles.layout}>
            <DoctorDetailSkeleton />
          </div>
        </main>
      );
    }

    if (!doctorDetail) {
      return (
        <main className={styles.shell}>
          <div className={styles.layout}>
            <section className={styles.detailPlaceholder}>
              <p className={styles.sectionEyebrow}>Doctor profile review</p>
              <h1 className={styles.sectionTitle}>Doctor record unavailable</h1>
              <p className={styles.sectionBody}>
                {detailError ??
                  "We could not load this doctor review record right now."}
              </p>
              <div className={styles.actionRow}>
                <button
                  type="button"
                  className={styles.secondaryButton}
                  onClick={() => router.push("/admin?workspace=doctors")}
                >
                  Back to doctor list
                </button>
              </div>
            </section>
          </div>
        </main>
      );
    }

    const detailRecord = detail;

    if (!detailRecord) {
      return null;
    }

    const detailMetrics = [
      {
        label: "Assigned patients",
        value: doctorDetail.performance.assigned_patients_count,
        tone: styles.metricCardApproved,
      },
      {
        label: "Confirmed appointments",
        value: doctorDetail.performance.confirmed_appointments_count,
        tone: styles.metricCardPending,
      },
      {
        label: "Notes missing",
        value: doctorDetail.performance.notes_missing_count,
        tone:
          doctorDetail.performance.notes_missing_count > 0
            ? styles.metricCardChanges
            : styles.metricCardApproved,
      },
      {
        label: "Follow-ups overdue",
        value: doctorDetail.performance.overdue_follow_ups_count,
        tone:
          doctorDetail.performance.overdue_follow_ups_count > 0
            ? styles.metricCardChanges
            : styles.metricCardApproved,
      },
    ];
    const recurringAvailability = detailRecord.recurring_availability;
    const nextBookableSlot = detailRecord.available_slots[0] ?? null;
    const scheduleTimeZone = recurringAvailability?.timezone ?? "Asia/Kolkata";

    return (
      <main className={styles.shell}>
        <div className={styles.layout}>
          <div className={styles.detailTopbar}>
            <button
              type="button"
              className={styles.secondaryButton}
              onClick={() => router.push("/admin?workspace=doctors")}
            >
              Back to doctor list
            </button>
            {detailRefreshing ? (
              <span className={styles.refreshPill}>
                <span className={styles.refreshDot} aria-hidden="true" />
                Refreshing review record
              </span>
            ) : null}
          </div>

          <section className={styles.detailHero}>
            <div className={styles.detailHeroMain}>
              <div className={styles.detailAvatarWrap}>
                {detailPhotoUrl ? (
                  <img
                    src={detailPhotoUrl}
                    alt={formatDoctorDisplayName(doctorDetail.full_name)}
                    className={styles.detailAvatar}
                  />
                ) : (
                  <div
                    className={styles.detailAvatarFallback}
                    aria-hidden="true"
                  >
                    {getDoctorDisplayInitials(doctorDetail.full_name)}
                  </div>
                )}
              </div>

              <div className={styles.detailHeroCopy}>
                <p className={styles.sectionEyebrow}>Doctor review workspace</p>
                <h1 className={styles.detailTitle}>
                  {formatDoctorDisplayName(doctorDetail.full_name)}
                </h1>
                {doctorDetail.email ? (
                  <p className={styles.detailSubmeta}>{doctorDetail.email}</p>
                ) : null}
                <p className={styles.detailMeta}>
                  License {doctorDetail.license_number} •{" "}
                  {doctorDetail.years_experience} years experience
                </p>
                <div className={styles.detailBadgeRow}>
                  <span
                    className={`${styles.statusBadge} ${getDoctorStatusToneClass(
                      doctorDetail,
                    )}`.trim()}
                  >
                    {formatAdminDoctorStatus(doctorDetail)}
                  </span>
                  <span className={styles.neutralBadge}>
                    {getAdminDoctorDirectoryLabel(doctorDetail)}
                  </span>
                  <span className={styles.neutralBadge}>
                    {doctorDetail.is_accepting_patients
                      ? "Accepting patients"
                      : "Directory hidden"}
                  </span>
                </div>
                <p className={styles.detailBody}>
                  {doctorDetail.bio.trim() ||
                    "No doctor bio has been added yet."}
                </p>
                {doctorDetail.admin_review_reason ? (
                  <div className={styles.inlineNotice}>
                    <p className={styles.noticeTitle}>Latest review feedback</p>
                    <p className={styles.helperText}>
                      {doctorDetail.admin_review_reason}
                    </p>
                  </div>
                ) : null}
              </div>
            </div>

            <aside className={styles.detailHeroAside}>
              <article className={styles.summaryCard}>
                <p className={styles.summaryLabel}>Last reviewed</p>
                <p className={styles.summaryValue}>
                  {formatAdminDateTime(doctorDetail.admin_reviewed_at)}
                </p>
                <p className={styles.summaryMeta}>
                  Approved at {formatAdminDateTime(doctorDetail.verified_at)}
                </p>
              </article>

              <article className={styles.summaryCard}>
                <p className={styles.summaryLabel}>Consultation fee</p>
                <p className={styles.summaryValue}>
                  {formatAdminDoctorFee(doctorDetail)}
                </p>
                <p className={styles.summaryMeta}>
                  {doctorDetail.consultation_modes.length > 0
                    ? doctorDetail.consultation_modes
                        .map(formatModeLabel)
                        .join(" • ")
                    : "No consultation modes set"}
                </p>
              </article>
            </aside>
          </section>

          {detailError ? (
            <div className={styles.errorBanner}>
              <p className={styles.noticeTitle}>Admin issue</p>
              <p className={styles.sectionBody}>{detailError}</p>
            </div>
          ) : null}

          <section className={styles.detailMetricsGrid}>
            {detailMetrics.map((metric) => (
              <article
                key={metric.label}
                className={`${styles.metricCard} ${metric.tone}`.trim()}
              >
                <p className={styles.metricLabel}>{metric.label}</p>
                <p className={styles.metricValue}>{metric.value}</p>
              </article>
            ))}
          </section>

          <div className={styles.detailContentGrid}>
            <div className={styles.detailPrimaryColumn}>
              <section className={styles.panel}>
                <div className={styles.sectionHeader}>
                  <div>
                    <p className={styles.sectionEyebrow}>Profile snapshot</p>
                    <h2 className={styles.sectionTitle}>
                      Doctor listing details
                    </h2>
                    <p className={styles.sectionBody}>
                      This depicts the key profile details that would be visible
                      to patients on the doctor's listing.
                    </p>
                  </div>
                </div>

                <div className={styles.detailInfoGrid}>
                  <article className={styles.detailInfoItem}>
                    <p className={styles.detailInfoLabel}>Specializations</p>
                    <p className={styles.detailInfoValue}>
                      {doctorDetail.specialization_names.length > 0
                        ? doctorDetail.specialization_names.join(", ")
                        : "Not added yet"}
                    </p>
                  </article>
                  <article className={styles.detailInfoItem}>
                    <p className={styles.detailInfoLabel}>Languages</p>
                    <p className={styles.detailInfoValue}>
                      {doctorDetail.languages.length > 0
                        ? doctorDetail.languages.join(", ")
                        : "Not added yet"}
                    </p>
                  </article>
                  <article className={styles.detailInfoItem}>
                    <p className={styles.detailInfoLabel}>Consult modes</p>
                    <p className={styles.detailInfoValue}>
                      {doctorDetail.consultation_modes.length > 0
                        ? doctorDetail.consultation_modes
                            .map(formatModeLabel)
                            .join(", ")
                        : "Not added yet"}
                    </p>
                  </article>
                  <article className={styles.detailInfoItem}>
                    <p className={styles.detailInfoLabel}>Directory status</p>
                    <p className={styles.detailInfoValue}>
                      {getAdminDoctorDirectoryLabel(doctorDetail)}
                    </p>
                  </article>
                </div>
              </section>

              <section className={styles.panel}>
                <div className={styles.sectionHeader}>
                  <div>
                    <p className={styles.sectionEyebrow}>Profile Readiness</p>
                    <h2 className={styles.sectionTitle}>
                      Directory and compliance checks
                    </h2>
                    <p className={styles.sectionBody}>
                      Approval should only happen when the profile is complete
                      enough for patient discovery.
                    </p>
                  </div>
                </div>

                {doctorDetail.readiness.ready_for_directory ? (
                  <div className={styles.successBanner}>
                    <p className={styles.noticeTitle}>Ready for directory</p>
                    <p className={styles.helperText}>
                      This doctor profile has the required fields for live
                      directory visibility.
                    </p>
                  </div>
                ) : (
                  <div className={styles.warningBanner}>
                    <p className={styles.noticeTitle}>Needs profile updates</p>
                    <p className={styles.helperText}>
                      Approval will fail until these required fields are
                      completed.
                    </p>
                    <div className={styles.missingFieldList}>
                      {doctorDetail.readiness.missing_fields.map((field) => (
                        <span key={field} className={styles.warningPill}>
                          {formatMissingFieldLabel(field)}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </section>

              <section className={styles.panel}>
                <div className={styles.sectionHeader}>
                  <div>
                    <p className={styles.sectionEyebrow}>Doctor Availability</p>
                    <h2 className={styles.sectionTitle}>
                      Booking schedule overview
                    </h2>
                    <p className={styles.sectionBody}>
                      See when bookings can next begin and the recurring days
                      and time window the doctor selected.
                    </p>
                  </div>
                </div>

                <div className={styles.scheduleGrid}>
                  <article className={styles.scheduleCard}>
                    <p className={styles.detailInfoLabel}>
                      The next booking begins on
                    </p>
                    {nextBookableSlot ? (
                      <>
                        <p className={styles.schedulePrimaryValue}>
                          {formatDateInTimeZone(
                            nextBookableSlot.starts_at,
                            scheduleTimeZone,
                          )}
                        </p>
                        <p className={styles.scheduleSecondaryValue}>
                          {formatTimeInTimeZone(
                            nextBookableSlot.starts_at,
                            scheduleTimeZone,
                          )}
                        </p>
                        <div className={styles.slotBadges}>
                          <span className={styles.neutralBadge}>
                            {formatModeLabel(nextBookableSlot.mode)}
                          </span>
                          <span className={styles.neutralBadge}>
                            {scheduleTimeZone}
                          </span>
                        </div>
                      </>
                    ) : (
                      <>
                        <p className={styles.schedulePrimaryValue}>
                          No start time available
                        </p>
                        <p className={styles.scheduleSecondaryValue}>
                          This doctor does not currently have future bookable
                          slots generated.
                        </p>
                      </>
                    )}
                  </article>

                  <article className={styles.scheduleCard}>
                    <p className={styles.detailInfoLabel}>
                      Recurring weekly schedule
                    </p>
                    {recurringAvailability ? (
                      <>
                        <p className={styles.schedulePrimaryValue}>
                          {formatPlainTimeValue(
                            recurringAvailability.start_time,
                          )}{" "}
                          to{" "}
                          {formatPlainTimeValue(recurringAvailability.end_time)}
                        </p>
                        <p className={styles.scheduleSecondaryValue}>
                          {formatModeLabel(recurringAvailability.mode)} •{" "}
                          {recurringAvailability.timezone}
                        </p>
                        <div className={styles.scheduleDayList}>
                          {recurringAvailability.weekdays.map((weekday) => (
                            <span key={weekday} className={styles.neutralBadge}>
                              {formatWeekdayLabel(weekday)}
                            </span>
                          ))}
                        </div>
                        {recurringAvailability.location_label ? (
                          <p className={styles.scheduleFootnote}>
                            {recurringAvailability.location_label}
                          </p>
                        ) : null}
                      </>
                    ) : (
                      <>
                        <p className={styles.schedulePrimaryValue}>
                          No recurring schedule set
                        </p>
                        <p className={styles.scheduleSecondaryValue}>
                          The doctor has not saved a weekly slot window yet.
                        </p>
                      </>
                    )}
                  </article>
                </div>
              </section>
            </div>

            <div className={styles.detailSecondaryColumn}>
              <section className={styles.panel}>
                <div className={styles.sectionHeader}>
                  <div>
                    <p className={styles.sectionEyebrow}>Actions</p>
                    <h2 className={styles.sectionTitle}>
                      Review and access controls
                    </h2>
                    <p className={styles.sectionBody}>
                      Choose the admin outcome you want to apply to this doctor
                      profile.
                    </p>
                  </div>
                </div>

                <form
                  className={styles.formStack}
                  onSubmit={handleReviewActionSubmit}
                >
                  <label className={styles.field}>
                    <span className={styles.fieldLabel}>Choose action</span>
                    <select
                      className={styles.selectField}
                      value={selectedReviewAction}
                      onChange={(event) => {
                        setSelectedReviewAction(
                          event.target.value as ReviewActionId,
                        );
                        setReviewError(null);
                        setReviewNotice(null);
                      }}
                    >
                      {reviewActions.map((action) => (
                        <option key={action.id} value={action.id}>
                          {action.label}
                        </option>
                      ))}
                    </select>
                  </label>

                  {selectedReviewConfig ? (
                    <div className={styles.actionSummaryText}>
                      <p className={styles.actionSummaryMeta}>
                        {selectedReviewConfig.requiresReason
                          ? "Reason required"
                          : "Reason optional"}
                      </p>
                      <p className={styles.actionSummaryBody}>
                        {selectedReviewConfig.helper}
                      </p>
                    </div>
                  ) : null}

                  {selectedReviewConfig ? (
                    <label className={styles.field}>
                      <span className={styles.fieldLabel}>
                        {selectedReviewConfig.reasonLabel}
                      </span>
                      <textarea
                        className={styles.textArea}
                        value={reviewReason}
                        onChange={(event) =>
                          setReviewReason(event.target.value)
                        }
                        placeholder={selectedReviewConfig.reasonPlaceholder}
                        rows={5}
                      />
                    </label>
                  ) : null}

                  {reviewError ? (
                    <div className={styles.statusNotice}>
                      <p className={styles.noticeTitle}>Action issue</p>
                      <p className={styles.helperText}>{reviewError}</p>
                    </div>
                  ) : null}

                  {reviewNotice ? (
                    <div className={styles.successBanner}>
                      <p className={styles.noticeTitle}>Review updated</p>
                      <p className={styles.helperText}>{reviewNotice}</p>
                    </div>
                  ) : null}

                  <div className={styles.actionRow}>
                    <button
                      className={
                        selectedReviewConfig?.tone === "danger"
                          ? styles.dangerButton
                          : styles.primaryButton
                      }
                      type="submit"
                      disabled={actionPending || !selectedReviewConfig}
                    >
                      {actionPending
                        ? "Saving..."
                        : (selectedReviewConfig?.submitLabel ?? "Save action")}
                    </button>
                  </div>
                </form>
              </section>

              <AdminNotesPanel
                title="Internal notes"
                notes={detailRecord.notes}
                submitLabel="Add note"
                footerActionLabel="See profile history"
                onFooterActionClick={() => setProfileHistoryOpen(true)}
                onSubmit={addNote}
              />
            </div>
          </div>
        </div>

        {profileHistoryOpen ? (
          <div
            className={styles.modalOverlay}
            role="presentation"
            onClick={() => setProfileHistoryOpen(false)}
          >
            <div
              className={`${styles.modalCard} ${styles.historyModalCard}`.trim()}
              role="dialog"
              aria-modal="true"
              aria-labelledby="doctor-profile-history-title"
              onClick={(event) => event.stopPropagation()}
            >
              <div className={styles.sectionHeader}>
                <div>
                  <p className={styles.sectionEyebrow}>Audit</p>
                  <h2
                    id="doctor-profile-history-title"
                    className={styles.sectionTitle}
                  >
                    Profile history
                  </h2>
                  <p className={styles.sectionBody}>
                    Admin actions related to this doctor profile.
                  </p>
                </div>
                <button
                  type="button"
                  className={styles.secondaryButton}
                  onClick={() => setProfileHistoryOpen(false)}
                >
                  Close
                </button>
              </div>

              {detailRecord.recent_actions.length === 0 ? (
                <div className={styles.emptyState}>
                  <p className={styles.noticeTitle}>No profile history yet</p>
                  <p className={styles.helperText}>
                    Actions taken on this doctor record will appear here.
                  </p>
                </div>
              ) : (
                <div className={styles.historyTimelineList}>
                  {detailRecord.recent_actions.map((action) => (
                    <article key={action.id} className={styles.timelineItem}>
                      <div className={styles.timelineHeader}>
                        <div>
                          <h3 className={styles.timelineTitle}>
                            {action.action_type.replace(/_/g, " ")}
                          </h3>
                          <p className={styles.timelineMeta}>
                            {action.actor.full_name ??
                              action.actor.email ??
                              "Admin"}{" "}
                            • {formatAdminDateTime(action.created_at)}
                          </p>
                        </div>
                      </div>
                      {action.reason ? (
                        <p className={styles.timelineBody}>{action.reason}</p>
                      ) : null}
                    </article>
                  ))}
                </div>
              )}
            </div>
          </div>
        ) : null}
      </main>
    );
  }

  return (
    <main className={styles.shell}>
      <div className={styles.layout}>
        <section className={styles.metricsGrid}>
          {showBlockingSkeleton
            ? Array.from({ length: 5 }, (_, index) => (
                <MetricSkeletonCard key={index} />
              ))
            : metricItems.map((metric) => (
                <button
                  key={metric.label}
                  type="button"
                  className={`${styles.metricCard} ${styles.metricCardOverview} ${
                    metric.tone
                  } ${
                    activeView === metric.view ? styles.metricCardOverviewActive : ""
                  }`.trim()}
                  aria-pressed={activeView === metric.view}
                  onClick={() => handleMetricCardSelect(metric.view)}
                >
                  <p className={styles.metricLabel}>{metric.label}</p>
                  <p className={styles.metricDetail}>{metric.detail}</p>
                  <p className={styles.metricValue}>{metric.value}</p>
                </button>
              ))}
        </section>

        <section ref={tableSectionRef} className={styles.tableSection}>
          <div className={styles.tableHeader}>
            <div className={styles.tableHeaderTop}>
              <div>
                <p className={styles.sectionEyebrow}>Doctor directory</p>
                <h1 className={styles.sectionTitle}>All registered doctors</h1>
                <p className={styles.sectionBody}>
                  Review doctor readiness, verification state, and directory
                  visibility.
                </p>
              </div>
              <div className={styles.menuWrap} ref={filterMenuRef}>
                <button
                  type="button"
                  className={styles.iconButton}
                  aria-haspopup="menu"
                  aria-expanded={filterMenuOpen}
                  aria-label="Filter doctors"
                  onClick={() => setFilterMenuOpen((open) => !open)}
                >
                  <FilterIcon />
                </button>

                {filterMenuOpen ? (
                  <div
                    className={styles.popupMenu}
                    role="menu"
                    aria-label="Doctor filters"
                  >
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
                        role="menuitem"
                        className={`${styles.popupMenuItem} ${
                          activeView === view ? styles.popupMenuItemActive : ""
                        }`.trim()}
                        onClick={() => handleFilterSelect(view)}
                      >
                        <span>{sectionLabels[view]}</span>
                        <span className={styles.popupMenuCount}>
                          {roster.summary[view]}
                        </span>
                      </button>
                    ))}
                  </div>
                ) : null}
              </div>
            </div>

            <div className={styles.tableToolbar}>
              <label className={styles.searchField}>
                <input
                  type="search"
                  className={styles.searchInput}
                  value={searchQuery}
                  onChange={(event) => setSearchQuery(event.target.value)}
                  placeholder="Search by doctor name or license number"
                  aria-label="Search doctors by name or license number"
                />
              </label>
            </div>
          </div>

          {refreshing && !showBlockingSkeleton ? (
            <div className={styles.tableMetaRow} aria-live="polite">
              <span className={styles.refreshPill}>
                <span className={styles.refreshDot} aria-hidden="true" />
                Refreshing live directory
              </span>
            </div>
          ) : null}

          {error ? (
            <div className={styles.errorBanner}>
              <p className={styles.noticeTitle}>Admin issue</p>
              <p className={styles.sectionBody}>{error}</p>
            </div>
          ) : null}

          <div className={styles.tableWrap}>
            <table className={styles.table} aria-busy={loading || refreshing}>
              <thead>
                <tr>
                  <th>Doctor</th>
                  <th>Name</th>
                  <th>License Number</th>
                  <th>Status</th>
                  <th>Fees</th>
                  <th>Specialisation</th>
                  <th className={styles.actionsColumn}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {showBlockingSkeleton ? (
                  <tr>
                    <td colSpan={7} className={styles.emptyCell}>
                      <AdminInlineLoader label="Loading doctors" />
                    </td>
                  </tr>
                ) : null}

                {!showBlockingSkeleton && roster.items.length === 0 ? (
                  <tr>
                    <td colSpan={7} className={styles.emptyCell}>
                      No doctors found for this filter.
                    </td>
                  </tr>
                ) : null}

                {!showBlockingSkeleton
                  ? roster.items.map((doctor) => {
                      const photoUrl = createDoctorProfilePhotoProxyUrl(
                        doctor.slug,
                        doctor.photo_path,
                      );

                      return (
                        <tr
                          key={doctor.user_id}
                          className={styles.tableRow}
                          tabIndex={0}
                          onClick={() => openDoctorProfile(doctor.user_id)}
                          onKeyDown={(event) => {
                            if (event.key === "Enter" || event.key === " ") {
                              event.preventDefault();
                              openDoctorProfile(doctor.user_id);
                            }
                          }}
                        >
                          <td>
                            <div className={styles.avatarCell}>
                              {photoUrl ? (
                                <img
                                  src={photoUrl}
                                  alt={formatDoctorDisplayName(
                                    doctor.full_name,
                                  )}
                                  className={styles.avatar}
                                />
                              ) : (
                                <div
                                  className={styles.avatarFallback}
                                  aria-hidden="true"
                                >
                                  {getDoctorDisplayInitials(doctor.full_name)}
                                </div>
                              )}
                            </div>
                          </td>
                          <td>
                            <div className={styles.nameCell}>
                              <span className={styles.nameValue}>
                                {formatDoctorDisplayName(doctor.full_name)}
                              </span>
                            </div>
                          </td>
                          <td className={styles.licenseCell}>
                            {doctor.license_number}
                          </td>
                          <td>
                            <div className={styles.statusCell}>
                              <span
                                className={`${styles.statusBadge} ${getDoctorStatusToneClass(
                                  doctor,
                                )}`.trim()}
                              >
                                {formatAdminDoctorStatus(doctor)}
                              </span>
                            </div>
                          </td>
                          <td>{formatAdminDoctorFee(doctor)}</td>
                          <td>
                            {doctor.specialization_names.length > 0
                              ? doctor.specialization_names.join(", ")
                              : "Not added yet"}
                          </td>
                          <td
                            className={styles.actionsColumn}
                            onClick={(event) => event.stopPropagation()}
                            onKeyDown={(event) => event.stopPropagation()}
                          >
                            <div
                              className={styles.menuWrap}
                              ref={
                                actionMenuDoctorId === doctor.user_id
                                  ? actionMenuRef
                                  : null
                              }
                            >
                              <button
                                type="button"
                                className={styles.iconButton}
                                aria-haspopup="menu"
                                aria-expanded={
                                  actionMenuDoctorId === doctor.user_id
                                }
                                aria-label={`Open actions for ${formatDoctorDisplayName(
                                  doctor.full_name,
                                )}`}
                                onClick={() =>
                                  setActionMenuDoctorId((current) =>
                                    current === doctor.user_id
                                      ? null
                                      : doctor.user_id,
                                  )
                                }
                              >
                                <MoreIcon />
                              </button>

                              {actionMenuDoctorId === doctor.user_id
                                ? createPortal(
                                    <div
                                      ref={actionMenuPopupRef}
                                      className={`${styles.popupMenu} ${styles.popupMenuFloating}`.trim()}
                                      role="menu"
                                      aria-label={`Doctor actions for ${formatDoctorDisplayName(
                                        doctor.full_name,
                                      )}`}
                                      style={{
                                        top: actionMenuPosition?.top ?? 0,
                                        left: actionMenuPosition?.left ?? 0,
                                        visibility: actionMenuPosition
                                          ? "visible"
                                          : "hidden",
                                      }}
                                    >
                                      <button
                                        type="button"
                                        role="menuitem"
                                        className={styles.popupMenuItem}
                                        onClick={() => {
                                          setActionMenuDoctorId(null);
                                          openDoctorProfile(doctor.user_id);
                                        }}
                                      >
                                        Open review workspace
                                      </button>
                                      {!doctor.terminated ? (
                                        <button
                                          type="button"
                                          role="menuitem"
                                          className={`${styles.popupMenuItem} ${styles.popupMenuDanger}`.trim()}
                                          onClick={() => {
                                            setTerminateTarget(doctor);
                                            setTerminateReason("");
                                            setTerminateError(null);
                                            setActionMenuDoctorId(null);
                                          }}
                                        >
                                          Terminate Doctor
                                        </button>
                                      ) : null}
                                    </div>,
                                    document.body,
                                  )
                                : null}
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  : null}
              </tbody>
            </table>
          </div>

          <div className={styles.paginationBar}>
            <p className={styles.paginationMeta}>
              Page {roster.page} of{" "}
              {Math.max(1, Math.ceil(roster.total / roster.limit))}
            </p>
            <div className={styles.actionRow}>
              <button
                type="button"
                className={styles.secondaryButton}
                disabled={loading || refreshing || page <= 1}
                onClick={() => setPage((current) => Math.max(1, current - 1))}
              >
                Previous
              </button>
              <button
                type="button"
                className={styles.secondaryButton}
                disabled={loading || refreshing || !roster.has_more}
                onClick={() => setPage((current) => current + 1)}
              >
                Next
              </button>
            </div>
          </div>
        </section>
      </div>

      {terminateTarget ? (
        <div className={styles.modalOverlay} role="presentation">
          <div
            className={styles.modalCard}
            role="dialog"
            aria-modal="true"
            aria-labelledby="terminate-doctor-title"
          >
            <p className={styles.modalLabel}>Doctor access control</p>
            <h2 id="terminate-doctor-title" className={styles.sectionTitle}>
              Terminate {formatDoctorDisplayName(terminateTarget.full_name)}?
            </h2>
            <p className={styles.sectionBody}>
              This will remove the doctor from accepting patients and log the
              admin action.
            </p>

            <label className={styles.modalField}>
              <span className={styles.fieldLabel}>Termination reason</span>
              <textarea
                className={styles.modalTextArea}
                value={terminateReason}
                onChange={(event) => setTerminateReason(event.target.value)}
                placeholder="Document the reason for terminating doctor access."
                rows={5}
              />
            </label>

            {terminateError ? (
              <p className={styles.modalError} role="alert">
                {terminateError}
              </p>
            ) : null}

            <div className={styles.actionRow}>
              <button
                type="button"
                className={styles.secondaryButton}
                onClick={() => {
                  setTerminateTarget(null);
                  setTerminateReason("");
                  setTerminateError(null);
                }}
              >
                Cancel
              </button>
              <button
                type="button"
                className={styles.dangerButton}
                onClick={() => void handleTerminateDoctor()}
              >
                Confirm termination
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </main>
  );
}
