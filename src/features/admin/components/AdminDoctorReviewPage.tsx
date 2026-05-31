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
  formatAdminDoctorMissingFieldLabel,
  formatAdminDoctorStatus,
  getAdminDoctorDirectoryLabel,
  type AdminDoctorDetail,
  type AdminDoctorListItem,
  type AdminDoctorsResponse,
  type AdminDoctorRecord,
  type AdminDoctorVerificationStatus,
  type AdminDoctorView,
} from "@/src/features/admin/lib/adminDoctors";
import {
  buildDoctorAvailabilityBoard,
  buildDoctorReadinessAudit,
} from "@/src/features/admin/lib/adminDoctorReviewPage";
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
  initialDoctorRoster?: Extract<
    AdminDoctorsResponse,
    { items: unknown[] }
  > | null;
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

type HeroCtaNotice = {
  kind: "reminder_sent" | "approved";
  message: string;
};

type AboutItem = {
  icon: "email" | "fee" | "specialty" | "language" | "mode" | "directory" | "schedule" | "slot";
  label: string;
  value: string;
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

function AboutIcon({ kind }: { kind: AboutItem["icon"] }) {
  switch (kind) {
    case "email":
      return (
        <svg viewBox="0 0 24 24" aria-hidden="true" className={styles.icon}>
          <path
            d="M4 7.5h16v9H4zM4.5 8l7.5 5.25L19.5 8"
            fill="none"
            stroke="currentColor"
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth="1.6"
          />
        </svg>
      );
    case "fee":
      return (
        <svg viewBox="0 0 24 24" aria-hidden="true" className={styles.icon}>
          <path
            d="M8 7h7.5a3.5 3.5 0 1 1 0 7H8m0-7 8 10M8 7v10"
            fill="none"
            stroke="currentColor"
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth="1.6"
          />
        </svg>
      );
    case "specialty":
      return (
        <svg viewBox="0 0 24 24" aria-hidden="true" className={styles.icon}>
          <path
            d="m12 4 2.4 4.86 5.36.78-3.88 3.78.92 5.33L12 16.2l-4.8 2.55.92-5.33L4.24 9.64l5.36-.78Z"
            fill="none"
            stroke="currentColor"
            strokeLinejoin="round"
            strokeWidth="1.6"
          />
        </svg>
      );
    case "language":
      return (
        <svg viewBox="0 0 24 24" aria-hidden="true" className={styles.icon}>
          <path
            d="M4 6h9M8.5 6c0 5.5-2 9-4.5 12m3-5c1.5 2.5 3.5 4 6 5m5-10h2m-5 0h5m-3 0c0 4.4 1.2 7.8 3 10m-5.2-3h4.4"
            fill="none"
            stroke="currentColor"
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth="1.6"
          />
        </svg>
      );
    case "mode":
      return (
        <svg viewBox="0 0 24 24" aria-hidden="true" className={styles.icon}>
          <path
            d="M4 7.5h16v9H4zM9 19h6M12 16.5V19"
            fill="none"
            stroke="currentColor"
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth="1.6"
          />
        </svg>
      );
    case "directory":
      return (
        <svg viewBox="0 0 24 24" aria-hidden="true" className={styles.icon}>
          <path
            d="M12 20a8 8 0 1 0 0-16 8 8 0 0 0 0 16Zm0-11v3l2 2"
            fill="none"
            stroke="currentColor"
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth="1.6"
          />
        </svg>
      );
    case "schedule":
      return (
        <svg viewBox="0 0 24 24" aria-hidden="true" className={styles.icon}>
          <path
            d="M7 4v3M17 4v3M4.5 8.5h15M6 20h12a1.5 1.5 0 0 0 1.5-1.5V7A1.5 1.5 0 0 0 18 5.5H6A1.5 1.5 0 0 0 4.5 7v11.5A1.5 1.5 0 0 0 6 20Z"
            fill="none"
            stroke="currentColor"
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth="1.6"
          />
        </svg>
      );
    case "slot":
      return (
        <svg viewBox="0 0 24 24" aria-hidden="true" className={styles.icon}>
          <path
            d="M12 6v6l3.5 2M20 12a8 8 0 1 1-16 0 8 8 0 0 1 16 0Z"
            fill="none"
            stroke="currentColor"
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth="1.6"
          />
        </svg>
      );
    default:
      return null;
  }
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

function getReadinessToneClass(doctor: AdminDoctorRecord): string {
  if (doctor.readiness.ready_for_directory) {
    return styles.statusVerified;
  }

  if (doctor.verification_status === "rejected") {
    return styles.statusRejected;
  }

  return styles.statusPending;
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

function formatScheduleLocation(
  recurringAvailability: AdminDoctorDetail["recurring_availability"],
  doctor: AdminDoctorRecord,
): string {
  if (recurringAvailability?.location_label) {
    return recurringAvailability.location_label;
  }

  if (doctor.consultation_modes.length > 0) {
    return `${doctor.consultation_modes.map(formatModeLabel).join(", ")} consultations`;
  }

  return "Consult setup pending";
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
        </div>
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
  const [heroCtaError, setHeroCtaError] = useState<string | null>(null);
  const [heroCtaNotice, setHeroCtaNotice] = useState<HeroCtaNotice | null>(
    null,
  );
  const [selectedReadinessCheckIndex, setSelectedReadinessCheckIndex] =
    useState(0);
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
    sendReminder,
  } = useAdminDoctorDetail(selectedDoctorUserId ?? null);

  const metricItems = useMemo(
    () => [
      {
        label: "All Doctors",
        value: roster.summary.all,
        tone: styles.metricCardAll,
        detail:
          "Every doctor profile currently tracked in the admin directory.",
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
        detail:
          "Profiles approved and ready for directory visibility or bookings.",
        view: "verified" as AdminDoctorView,
      },
      {
        label: "Changes Requested",
        value: roster.summary.rejected,
        tone: styles.metricCardWarning,
        detail:
          "Profiles sent back with requested corrections or missing details.",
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
    setHeroCtaError(null);
    setHeroCtaNotice(null);
    setProfileHistoryOpen(false);
    setSelectedReadinessCheckIndex(0);
  }, [selectedDoctorUserId]);

  useEffect(() => {
    if (!heroCtaNotice) {
      return;
    }

    const timeoutId = window.setTimeout(
      () => {
        setHeroCtaNotice(null);
      },
      heroCtaNotice.kind === "reminder_sent" ? 2000 : 2400,
    );

    return () => window.clearTimeout(timeoutId);
  }, [heroCtaNotice]);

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

  async function handleHeroReminderClick() {
    setHeroCtaError(null);
    setHeroCtaNotice(null);

    try {
      await sendReminder();
      setHeroCtaNotice({
        kind: "reminder_sent",
        message: "Reminder Sent",
      });

      // Auto-reset after 2 seconds
      setTimeout(() => {
        setHeroCtaNotice(null);
      }, 2000);
    } catch (caughtError) {
      setHeroCtaError(
        caughtError instanceof Error
          ? caughtError.message
          : "Something went wrong while sending the reminder.",
      );
    }
  }

  async function handleHeroApproveDoctor() {
    setHeroCtaError(null);
    setHeroCtaNotice(null);

    try {
      await updateVerification("verified");
      setHeroCtaNotice({
        kind: "approved",
        message: "Doctor profile updated.",
      });
    } catch (caughtError) {
      setHeroCtaError(
        caughtError instanceof Error
          ? caughtError.message
          : "Something went wrong while approving this doctor.",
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

    const recurringAvailability = detailRecord.recurring_availability;
    const nextBookableSlot = detailRecord.available_slots[0] ?? null;
    const scheduleTimeZone = recurringAvailability?.timezone ?? "Asia/Kolkata";
    const bookingSchedule = recurringAvailability
      ? `${recurringAvailability.weekdays
          .map(formatWeekdayLabel)
          .join(
            ", ",
          )} • ${formatPlainTimeValue(recurringAvailability.start_time)} - ${formatPlainTimeValue(recurringAvailability.end_time)}`
      : "Not configured";
    const nextBookingSlotLabel = nextBookableSlot
      ? formatDateInTimeZone(nextBookableSlot.starts_at, scheduleTimeZone)
      : "No upcoming slot";
    const availabilityBoard = buildDoctorAvailabilityBoard(recurringAvailability);
    const readinessAudit = buildDoctorReadinessAudit(doctorDetail);
    const primarySpecialization =
      doctorDetail.specialization_names[0] ?? "General practice";
    const heroCredentials = `License ${doctorDetail.license_number} • ${doctorDetail.years_experience} years experience`;
    const practiceContext = formatScheduleLocation(
      recurringAvailability,
      doctorDetail,
    );
    const aboutItems: AboutItem[] = [
      {
        icon: "email",
        label: "Email address",
        value: doctorDetail.email ?? "Not added yet",
      },
      {
        icon: "fee",
        label: "Consultation charge",
        value: formatAdminDoctorFee(doctorDetail),
      },
      {
        icon: "specialty",
        label: "Specializations",
        value:
          doctorDetail.specialization_names.length > 0
            ? doctorDetail.specialization_names.join(", ")
            : "Not added yet",
      },
      {
        icon: "language",
        label: "Languages",
        value:
          doctorDetail.languages.length > 0
            ? doctorDetail.languages.join(", ")
            : "Not added yet",
      },
      {
        icon: "mode",
        label: "Consult modes",
        value:
          doctorDetail.consultation_modes.length > 0
            ? doctorDetail.consultation_modes.map(formatModeLabel).join(", ")
            : "Not added yet",
      },
      {
        icon: "directory",
        label: "Directory status",
        value: getAdminDoctorDirectoryLabel(doctorDetail),
      },
      {
        icon: "schedule",
        label: "Booking schedule",
        value: bookingSchedule,
      },
      {
        icon: "slot",
        label: "Next booking slot",
        value: nextBookingSlotLabel,
      },
    ];
    const selectedReadinessCheck =
      readinessAudit.checks[selectedReadinessCheckIndex] ??
      readinessAudit.checks[0] ??
      null;
    const readinessWheelStyle = {
      background: `conic-gradient(#4ade80 0deg ${
        (readinessAudit.completionPercent / 100) * 360
      }deg, rgba(255, 255, 255, 0.08) ${
        (readinessAudit.completionPercent / 100) * 360
      }deg 360deg)`,
    };
    const showHeroReminderCta =
      !doctorDetail.terminated && !doctorDetail.readiness.ready_for_directory;
    const showHeroApproveCta =
      !doctorDetail.terminated &&
      doctorDetail.readiness.ready_for_directory &&
      doctorDetail.verification_status !== "verified";
    const showHeroApprovedState =
      !doctorDetail.terminated &&
      doctorDetail.readiness.ready_for_directory &&
      doctorDetail.verification_status === "verified";
    const reminderTooltip =
      doctorDetail.readiness.missing_fields.length > 0
        ? `Remind the doctor to complete: ${doctorDetail.readiness.missing_fields
            .map(formatAdminDoctorMissingFieldLabel)
            .join(", ")}.`
        : "Remind the doctor that the profile is still incomplete.";
    const approveTooltip =
      "Approve this doctor now that the required profile details are complete.";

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

          <section className={`${styles.detailHero} ${styles.doctorProfileHero}`}>
            <div
              className={`${styles.detailHeroMain} ${styles.doctorProfileHeroMain}`}
            >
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

              <div
                className={`${styles.detailHeroCopy} ${styles.doctorProfileHeroCopy}`}
              >
                <p className={styles.sectionEyebrow}>Doctor profile summary</p>
                <div className={styles.doctorHeroIdentity}>
                  <div className={styles.doctorHeroTitleRow}>
                    <h1 className={styles.detailTitle}>
                      {formatDoctorDisplayName(doctorDetail.full_name)}
                    </h1>
                    <span className={styles.doctorSpecialtyBadge}>
                      {primarySpecialization}
                    </span>
                  </div>
                  <p className={styles.doctorHeroCredentials}>
                    {heroCredentials}
                  </p>
                  <p className={styles.doctorHeroPractice}>{practiceContext}</p>
                </div>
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

            <aside
              className={`${styles.detailHeroAside} ${styles.doctorHeroFeeCard}`}
            >
              <p className={styles.detailInfoLabel}>Consultation charge</p>
              <p className={styles.doctorHeroFeeValue}>
                {formatAdminDoctorFee(doctorDetail)}
              </p>
              <div className={styles.doctorHeroActionStack}>
                <span
                  className={`${styles.statusBadge} ${getReadinessToneClass(
                    doctorDetail,
                  )}`.trim()}
                >
                  {readinessAudit.statusLabel}
                </span>
                <span className={styles.neutralBadge}>{scheduleTimeZone}</span>
              </div>

              {showHeroReminderCta ? (
                <div className={styles.heroCtaCard}>
                  {heroCtaError ? (
                    <p className={styles.helperText} role="alert">
                      {heroCtaError}
                    </p>
                  ) : null}
                  <div className={styles.heroCtaActions}>
                    <div
                      className={styles.heroCtaTooltipWrap}
                      data-tooltip={reminderTooltip}
                    >
                      <button
                        type="button"
                        className={
                          heroCtaNotice?.kind === "reminder_sent"
                            ? `${styles.primaryButton} ${styles.successButton} ${styles.heroCtaTooltipButton}`.trim()
                            : `${styles.primaryButton} ${styles.heroCtaTooltipButton}`.trim()
                        }
                        disabled={actionPending}
                        onClick={() => void handleHeroReminderClick()}
                      >
                        {actionPending
                          ? "Sending..."
                          : heroCtaNotice?.kind === "reminder_sent"
                            ? "Reminder Sent"
                            : "Send reminder"}
                      </button>
                    </div>
                  </div>
                </div>
              ) : null}

              {showHeroApproveCta ? (
                <div className={styles.heroCtaCard}>
                  {heroCtaError ? (
                    <p className={styles.helperText} role="alert">
                      {heroCtaError}
                    </p>
                  ) : null}
                  <div className={styles.heroCtaActions}>
                    <div
                      className={styles.heroCtaTooltipWrap}
                      data-tooltip={approveTooltip}
                    >
                      <button
                        type="button"
                        className={
                          heroCtaNotice?.kind === "approved"
                            ? `${styles.primaryButton} ${styles.successButton} ${styles.heroCtaTooltipButton}`.trim()
                            : `${styles.primaryButton} ${styles.heroCtaTooltipButton}`.trim()
                        }
                        disabled={actionPending}
                        onClick={() => void handleHeroApproveDoctor()}
                      >
                        {actionPending
                          ? "Approving..."
                          : heroCtaNotice?.kind === "approved"
                            ? "Updated"
                            : "Approve doctor"}
                      </button>
                    </div>
                    {heroCtaNotice?.kind === "approved" ? (
                      <span className={styles.heroCtaSuccess}>
                        {heroCtaNotice.message}
                      </span>
                    ) : null}
                  </div>
                </div>
              ) : null}

              {showHeroApprovedState ? (
                <div className={styles.heroCtaCard}>
                  <span className={styles.heroCtaSuccess}>
                    Doctor profile updated.
                  </span>
                </div>
              ) : null}
            </aside>
          </section>

          {detailError ? (
            <div className={styles.errorBanner}>
              <p className={styles.noticeTitle}>Admin issue</p>
              <p className={styles.sectionBody}>{detailError}</p>
            </div>
          ) : null}

          <div className={styles.detailContentGrid}>
            <div className={styles.detailPrimaryColumn}>
              <section className={styles.panel}>
                <div className={styles.sectionHeader}>
                  <div>
                    <p className={styles.sectionEyebrow}>Doctor Availability</p>
                    <h2 className={styles.sectionTitle}>Availability</h2>
                    <p className={styles.sectionBody}>
                      Weekly booking schedule and the next patient-facing slot.
                    </p>
                  </div>
                </div>

                <article className={styles.availabilityBoard}>
                  <div className={styles.availabilityBoardHeader}>
                    <div className={styles.availabilityBoardLead}>
                      <p className={styles.detailInfoLabel}>
                        The next booking begins on
                      </p>
                      <p className={styles.availabilityBoardValue}>
                        {nextBookableSlot
                          ? formatDateInTimeZone(
                              nextBookableSlot.starts_at,
                              scheduleTimeZone,
                            )
                          : "No upcoming slot available"}
                      </p>
                      {nextBookableSlot ? (
                        <p className={styles.availabilityBoardMetaText}>
                          {formatTimeInTimeZone(
                            nextBookableSlot.starts_at,
                            scheduleTimeZone,
                          )}
                        </p>
                      ) : (
                        <p className={styles.availabilityBoardMetaText}>
                          A weekly schedule has not created any future bookable
                          slot yet.
                        </p>
                      )}
                    </div>
                    <div className={styles.availabilityBoardAside}>
                      <p className={styles.detailInfoLabel}>
                        Weekly booking schedule
                      </p>
                      <div className={styles.slotBadges}>
                        <span className={styles.neutralBadge}>
                          {scheduleTimeZone}
                        </span>
                        {recurringAvailability?.location_label ? (
                          <span className={styles.neutralBadge}>
                            {recurringAvailability.location_label}
                          </span>
                        ) : null}
                      </div>
                    </div>
                  </div>

                  <div className={styles.availabilityBoardGrid}>
                    {availabilityBoard.map((day) => (
                      <div
                        key={day.weekday}
                        className={`${styles.availabilityDayColumn} ${
                          day.isActive
                            ? styles.availabilityDayColumnActive
                            : styles.availabilityDayColumnMuted
                        }`.trim()}
                      >
                        <p className={styles.availabilityDayLabel}>
                          {day.label}
                        </p>
                        <div className={styles.availabilityDaySlots}>
                          {day.slots.length > 0 ? (
                            day.slots.map((slot) => (
                              <span
                                key={`${day.weekday}-${slot}`}
                                className={styles.availabilitySlotText}
                              >
                                {slot}
                              </span>
                            ))
                          ) : (
                            <span className={styles.availabilityDayEmpty}>
                              No slots
                            </span>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </article>
              </section>

              <section className={styles.panel}>
                <div className={styles.sectionHeader}>
                  <div>
                    <p className={styles.sectionEyebrow}>Profile overview</p>
                    <h2 className={styles.sectionTitle}>Doctor Bio</h2>
                    <p className={styles.sectionBody}>
                      Doctor summary currently shown across the admin review
                      workspace.
                    </p>
                  </div>
                </div>

                <p className={styles.detailBody}>
                  {doctorDetail.bio.trim() ||
                    "No doctor bio has been added yet."}
                </p>
              </section>

              <section className={styles.panel}>
                <div className={styles.sectionHeader}>
                  <div>
                    <p className={styles.sectionEyebrow}>Admin review</p>
                    <h2 className={styles.sectionTitle}>Review doctor profile</h2>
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
                          ? "Please provide a reason to confirm"
                          : "You may choose to add an optional reason."}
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
            </div>

            <div className={styles.detailSecondaryColumn}>
              <section className={styles.panel}>
                <div className={styles.sectionHeader}>
                  <div>
                    <h2 className={styles.sectionTitle}>About</h2>
                    <p className={styles.sectionBody}>
                      Patient-facing profile details and booking context.
                    </p>
                  </div>
                </div>

                <div className={styles.aboutRailList}>
                  {aboutItems.map((item) => (
                    <div key={item.label} className={styles.aboutRailItem}>
                      <span className={styles.aboutRailIcon} aria-hidden="true">
                        <AboutIcon kind={item.icon} />
                      </span>
                      <div className={styles.aboutRailContent}>
                        <p className={styles.aboutRailLabel}>{item.label}</p>
                        <p className={styles.aboutRailValue}>{item.value}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </section>

              <section className={styles.panel}>
                <div className={styles.sectionHeader}>
                  <div>
                    <p className={styles.sectionEyebrow}>Profile Readiness</p>
                    <h2 className={styles.sectionTitle}>
                      Directory and compliance audit
                    </h2>
                    <p className={styles.sectionBody}>
                      Approval should only happen when the profile is complete
                      enough for patient discovery and booking.
                    </p>
                  </div>
                </div>

                <div className={styles.readinessAuditCard}>
                  <div className={styles.readinessAuditLayout}>
                    <div className={styles.readinessAuditChecksColumn}>
                      <p className={styles.readinessSectionTitle}>
                        Profile Checkpoints
                      </p>
                      <div className={styles.readinessWheelButtons}>
                        {readinessAudit.checks.map((check, index) => (
                          <button
                            key={check.label}
                            type="button"
                            className={`${styles.readinessWheelButton} ${
                              index === selectedReadinessCheckIndex
                                ? styles.readinessWheelButtonActive
                                : ""
                            } ${check.passed
                              ? styles.readinessWheelButtonPassed
                              : styles.readinessWheelButtonPending}`.trim()}
                            onClick={() => setSelectedReadinessCheckIndex(index)}
                          >
                            {check.label}
                          </button>
                        ))}
                      </div>
                    </div>
                    <div className={styles.readinessAuditWheelColumn}>
                      <div className={styles.readinessWheelWrap}>
                        <div
                          className={styles.readinessWheel}
                          style={readinessWheelStyle}
                        >
                          <div className={styles.readinessWheelInner}>
                            <span className={styles.readinessWheelValue}>
                              {readinessAudit.completionPercent}%
                            </span>
                            <span className={styles.readinessWheelCaption}>
                              Ready
                            </span>
                          </div>
                        </div>
                      </div>
                      <span
                        className={`${styles.statusBadge} ${getReadinessToneClass(
                          doctorDetail,
                        )}`.trim()}
                      >
                        {readinessAudit.statusLabel}
                      </span>
                    </div>
                  </div>

                  {selectedReadinessCheck ? (
                    <div className={styles.readinessWheelDetail}>
                      <div className={styles.readinessWheelDetailHeader}>
                        <p className={styles.readinessCheckLabel}>
                          {selectedReadinessCheck.label}
                        </p>
                        <span
                          className={`${styles.readinessCheckStatus} ${
                            selectedReadinessCheck.passed
                              ? styles.readinessCheckStatusPassed
                              : styles.readinessCheckStatusPending
                          }`.trim()}
                        >
                          {selectedReadinessCheck.passed ? "Pass" : "Pending"}
                        </span>
                      </div>
                      <p className={styles.readinessCheckDetail}>
                        {selectedReadinessCheck.detail}
                      </p>
                    </div>
                  ) : null}

                  {readinessAudit.missingCount > 0 ? (
                    <div className={styles.readinessAttentionBlock}>
                      <p className={styles.readinessAttentionTitle}>
                        Needs attention
                      </p>
                      <div className={styles.missingFieldList}>
                        {readinessAudit.missingFieldLabels.map((field) => (
                          <span key={field} className={styles.warningPill}>
                            {field}
                          </span>
                        ))}
                      </div>
                    </div>
                  ) : null}
                </div>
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
                    activeView === metric.view
                      ? styles.metricCardOverviewActive
                      : ""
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
