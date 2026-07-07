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
import { useAdminHealerDetail } from "@/src/features/admin/hooks/useAdminHealerDetail";
import { useAdminHealers } from "@/src/features/admin/hooks/useAdminHealers";
import {
  formatAdminDateTime,
  formatAdminHealerFee,
  formatAdminHealerMissingFieldLabel,
  formatAdminHealerStatus,
  getAdminHealerDirectoryLabel,
  type AdminHealerDetail,
  type AdminHealerListItem,
  type AdminHealersResponse,
  type AdminHealerRecord,
  type AdminHealerView,
} from "@/src/features/admin/lib/adminHealers";
import {
  buildHealerAvailabilityBoard,
  buildHealerReadinessAudit,
} from "@/src/features/admin/lib/adminHealerReviewPage";
import {
  formatHealerDisplayName,
  getHealerDisplayInitials,
} from "@/src/shared/lib/healerName";
import { createHealerProfilePhotoProxyUrl } from "@/src/shared/lib/healerPhotos";

const sectionLabels: Record<AdminHealerView, string> = {
  all: "All Healers",
  pending: "Pending Reviews",
  verified: "Approved Healers",
  rejected: "Needs Changes",
  terminated: "Terminated",
};

type AdminHealerReviewPageProps = {
  selectedHealerUserId?: string | null;
  initialHealerRoster?: Extract<
    AdminHealersResponse,
    { items: unknown[] }
  > | null;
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
  icon:
    | "email"
    | "fee"
    | "specialty"
    | "language"
    | "education"
    | "mode"
    | "directory"
    | "schedule"
    | "slot";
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
    case "education":
      return (
        <svg viewBox="0 0 24 24" aria-hidden="true" className={styles.icon}>
          <path
            d="M2.5 9 12 4l9.5 5-9.5 5-9.5-5Z"
            fill="none"
            stroke="currentColor"
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth="1.6"
          />
          <path
            d="M6 11v4c0 1.5 2.7 2.5 6 2.5s6-1 6-2.5v-4"
            fill="none"
            stroke="currentColor"
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth="1.6"
          />
          <path
            d="M21.5 9v5"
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

function getHealerStatusToneClass(
  healer: Pick<AdminHealerListItem, "terminated" | "verification_status">,
): string {
  if (healer.terminated) {
    return styles.statusTerminated;
  }

  switch (healer.verification_status) {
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

function getReadinessToneClass(healer: AdminHealerRecord): string {
  if (healer.readiness.ready_for_directory) {
    return styles.statusVerified;
  }

  if (healer.verification_status === "rejected") {
    return styles.statusRejected;
  }

  return styles.statusPending;
}

function formatScheduleLocation(
  recurringAvailability: AdminHealerDetail["recurring_availability"],
  healer: AdminHealerRecord,
): string {
  if (recurringAvailability?.location_label) {
    return recurringAvailability.location_label;
  }

  if (healer.consultation_modes.length > 0) {
    return `${healer.consultation_modes.map(formatModeLabel).join(", ")} consultations`;
  }

  return "Consult setup pending";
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

function HealerDetailSkeleton() {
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

export default function AdminHealerReviewPage({
  selectedHealerUserId,
  initialHealerRoster = null,
}: AdminHealerReviewPageProps) {
  const router = useRouter();
  const [activeView, setActiveView] = useState<AdminHealerView>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [page, setPage] = useState(1);
  const [filterMenuOpen, setFilterMenuOpen] = useState(false);
  const [actionMenuHealerId, setActionMenuHealerId] = useState<string | null>(
    null,
  );
  const [terminateTarget, setTerminateTarget] =
    useState<AdminHealerListItem | null>(null);
  const [terminateReason, setTerminateReason] = useState("");
  const [terminateError, setTerminateError] = useState<string | null>(null);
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

  const { loading, refreshing, error, roster, terminateHealer } =
    useAdminHealers(
      {
        nextPath: "/admin?workspace=healers",
        status: activeView,
        search: deferredSearchQuery,
        page,
        limit: 12,
      },
      initialHealerRoster,
    );

  const {
    detail,
    loading: detailLoading,
    refreshing: detailRefreshing,
    error: detailError,
    actionPending,
    addNote,
    updateVerification,
    sendReminder,
  } = useAdminHealerDetail(selectedHealerUserId ?? null);

  const metricItems = useMemo(
    () => [
      {
        label: "All Healers",
        value: roster.summary.all,
        tone: styles.metricCardAll,
        detail:
          "Every healer profile currently tracked in the admin directory.",
        view: "all" as AdminHealerView,
      },
      {
        label: "Pending Healer Reviews",
        value: roster.summary.pending,
        tone: styles.metricCardPending,
        detail: "Healers currently waiting for an admin review decision.",
        view: "pending" as AdminHealerView,
      },
      {
        label: "Approved Healers",
        value: roster.summary.verified,
        tone: styles.metricCardApproved,
        detail:
          "Profiles approved and ready for directory visibility or bookings.",
        view: "verified" as AdminHealerView,
      },
      {
        label: "Changes Requested",
        value: roster.summary.rejected,
        tone: styles.metricCardWarning,
        detail:
          "Profiles sent back with requested corrections or missing details.",
        view: "rejected" as AdminHealerView,
      },
      {
        label: "Rejected Healers",
        value: roster.summary.terminated,
        tone: styles.metricCardRejected,
        detail: "Healer accounts currently blocked from accepting healie bookings.",
        view: "terminated" as AdminHealerView,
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
  const healerDetail = detail?.healer ?? null;
  const detailPhotoUrl = healerDetail
    ? createHealerProfilePhotoProxyUrl(
        healerDetail.slug,
        healerDetail.photo_path,
      )
    : null;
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
        setActionMenuHealerId(null);
      }
    }

    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  useLayoutEffect(() => {
    if (!actionMenuHealerId) {
      setActionMenuPosition(null);
      return;
    }

    updateActionMenuPosition();
  }, [actionMenuHealerId, updateActionMenuPosition]);

  useEffect(() => {
    if (!actionMenuHealerId) {
      return;
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setActionMenuHealerId(null);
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
  }, [actionMenuHealerId, updateActionMenuPosition]);

  useEffect(() => {
    setHeroCtaError(null);
    setHeroCtaNotice(null);
    setProfileHistoryOpen(false);
    setSelectedReadinessCheckIndex(0);
  }, [selectedHealerUserId]);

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

  function openHealerProfile(healerUserId: string) {
    router.push(`/admin/healers/${healerUserId}`);
  }

  function handleFilterSelect(view: AdminHealerView) {
    setActiveView(view);
    setFilterMenuOpen(false);
  }

  function handleMetricCardSelect(view: AdminHealerView) {
    handleFilterSelect(view);
    tableSectionRef.current?.scrollIntoView({
      behavior: "smooth",
      block: "start",
    });
  }

  async function handleTerminateHealer() {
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
      await terminateHealer(terminateTarget.user_id, reason);
      setTerminateTarget(null);
      setTerminateReason("");
      setActionMenuHealerId(null);
    } catch (caughtError) {
      setTerminateError(
        caughtError instanceof Error
          ? caughtError.message
          : "Something went wrong while terminating this healer.",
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

  async function handleHeroApproveHealer() {
    setHeroCtaError(null);
    setHeroCtaNotice(null);

    try {
      await updateVerification("verified");
      setHeroCtaNotice({
        kind: "approved",
        message: "Healer profile updated.",
      });
    } catch (caughtError) {
      setHeroCtaError(
        caughtError instanceof Error
          ? caughtError.message
          : "Something went wrong while approving this healer.",
      );
    }
  }

  if (selectedHealerUserId) {
    if (detailLoading && !healerDetail) {
      return (
        <main className={styles.shell}>
          <div className={styles.layout}>
            <HealerDetailSkeleton />
          </div>
        </main>
      );
    }

    if (!healerDetail) {
      return (
        <main className={styles.shell}>
          <div className={styles.layout}>
            <section className={styles.detailPlaceholder}>
              <p className={styles.sectionEyebrow}>Healer profile review</p>
              <h1 className={styles.sectionTitle}>Healer record unavailable</h1>
              <p className={styles.sectionBody}>
                {detailError ??
                  "We could not load this healer review record right now."}
              </p>
              <div className={styles.actionRow}>
                <button
                  type="button"
                  className={styles.secondaryButton}
                  onClick={() => router.push("/admin?workspace=healers")}
                >
                  Back to healer list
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
    const availabilityBoard = buildHealerAvailabilityBoard(
      recurringAvailability,
    );
    const readinessAudit = buildHealerReadinessAudit(healerDetail);
    const primarySpecialization =
      healerDetail.specialization_names[0] ?? "General practice";
    const licenseDisplay = healerDetail.license_number?.trim() || "Not provided";
    const salutationDisplay =
      healerDetail.salutation === "Dr" ? "Dr." : healerDetail.salutation;
    const heroCredentials = `Salutation: ${salutationDisplay} • License/RCI Number: ${licenseDisplay} • ${healerDetail.years_experience} years experience`;
    const practiceContext = formatScheduleLocation(
      recurringAvailability,
      healerDetail,
    );
    const aboutItems: AboutItem[] = [
      {
        icon: "email",
        label: "Email address",
        value: healerDetail.email ?? "Not added yet",
      },
      {
        icon: "fee",
        label: "Consultation charge",
        value: formatAdminHealerFee(healerDetail),
      },
      {
        icon: "specialty",
        label: "Expertise",
        value:
          healerDetail.specialization_names.length > 0
            ? healerDetail.specialization_names.join(", ")
            : "Not added yet",
      },
      {
        icon: "language",
        label: "Languages",
        value:
          healerDetail.languages.length > 0
            ? healerDetail.languages.join(", ")
            : "Not added yet",
      },
      {
        icon: "education",
        label: "Education",
        value:
          healerDetail.education && healerDetail.education.length > 0
            ? healerDetail.education.map((entry) => `${entry.degree} (${entry.school_college}, ${entry.passing_year})`).join("; ")
            : "Not added yet",
      },
      {
        icon: "mode",
        label: "Consult modes",
        value:
          healerDetail.consultation_modes.length > 0
            ? healerDetail.consultation_modes.map(formatModeLabel).join(", ")
            : "Not added yet",
      },
      {
        icon: "directory",
        label: "Directory status",
        value: getAdminHealerDirectoryLabel(healerDetail),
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
      !healerDetail.terminated && !healerDetail.readiness.ready_for_directory;
    const showHeroApproveCta =
      !healerDetail.terminated &&
      healerDetail.readiness.ready_for_directory &&
      healerDetail.verification_status !== "verified";
    const showHeroApprovedState =
      !healerDetail.terminated &&
      healerDetail.readiness.ready_for_directory &&
      healerDetail.verification_status === "verified";
    const reminderTooltip =
      healerDetail.readiness.missing_fields.length > 0
        ? `Remind the healer to complete: ${healerDetail.readiness.missing_fields
            .map(formatAdminHealerMissingFieldLabel)
            .join(", ")}.`
        : "Remind the healer that the profile is still incomplete.";
    const approveTooltip =
      "Approve this healer now that the required profile details are complete.";
    const reviewSummaryTitle = healerDetail.terminated
      ? "Healer access is disabled"
      : healerDetail.verification_status === "verified"
        ? "Healer already approved"
        : healerDetail.readiness.ready_for_directory
          ? "Ready for approval"
          : "Approval blocked";
    const reviewSummaryBody = healerDetail.terminated
      ? "Restore access before this healer can return to the directory."
      : healerDetail.verification_status === "verified"
        ? "This healer is already approved and visible for admin-reviewed booking flow."
        : healerDetail.readiness.ready_for_directory
          ? "This healer is ready to be approved for directory visibility and booking."
          : readinessAudit.summary;

    return (
      <main className={styles.shell}>
        <div className={styles.layout}>
          <div className={styles.detailTopbar}>
            <button
              type="button"
              className={styles.secondaryButton}
              onClick={() => router.push("/admin?workspace=healers")}
            >
              Back to healer list
            </button>
            {detailRefreshing ? (
              <span className={styles.refreshPill}>
                <span className={styles.refreshDot} aria-hidden="true" />
                Refreshing review record
              </span>
            ) : null}
          </div>

          <section
            className={`${styles.detailHero} ${styles.healerProfileHero}`}
          >
            <div
              className={`${styles.detailHeroMain} ${styles.healerProfileHeroMain}`}
            >
              <div className={styles.detailAvatarWrap}>
                {detailPhotoUrl ? (
                  <img
                    src={detailPhotoUrl}
                    alt={formatHealerDisplayName(
                      healerDetail.full_name,
                      "Healer",
                      healerDetail.salutation,
                    )}
                    className={styles.detailAvatar}
                  />
                ) : (
                  <div
                    className={styles.detailAvatarFallback}
                    aria-hidden="true"
                  >
                    {getHealerDisplayInitials(healerDetail.full_name)}
                  </div>
                )}
              </div>

              <div
                className={`${styles.detailHeroCopy} ${styles.healerProfileHeroCopy}`}
              >
                <p className={styles.sectionEyebrow}>Healer profile summary</p>
                <div className={styles.healerHeroIdentity}>
                  <div className={styles.healerHeroTitleRow}>
                    <h1 className={styles.detailTitle}>
                      {formatHealerDisplayName(
                        healerDetail.full_name,
                        "Healer",
                        healerDetail.salutation,
                      )}
                    </h1>
                    <span className={styles.healerSpecialtyBadge}>
                      {primarySpecialization}
                    </span>
                  </div>
                  <p className={styles.healerHeroCredentials}>
                    {heroCredentials}
                  </p>
                  <p className={styles.healerHeroPractice}>{practiceContext}</p>
                </div>
                <div className={styles.detailBadgeRow}>
                  <span
                    className={`${styles.statusBadge} ${getHealerStatusToneClass(
                      healerDetail,
                    )}`.trim()}
                  >
                    {formatAdminHealerStatus(healerDetail)}
                  </span>
                  <span className={styles.neutralBadge}>
                    {getAdminHealerDirectoryLabel(healerDetail)}
                  </span>
                  <span className={styles.neutralBadge}>
                    {healerDetail.is_accepting_healies
                      ? "Accepting healies"
                      : "Directory hidden"}
                  </span>
                </div>

                {healerDetail.admin_review_reason ? (
                  <div className={styles.inlineNotice}>
                    <p className={styles.noticeTitle}>Latest review feedback</p>
                    <p className={styles.helperText}>
                      {healerDetail.admin_review_reason}
                    </p>
                  </div>
                ) : null}
              </div>
            </div>

            <aside
              className={`${styles.detailHeroAside} ${styles.healerHeroFeeCard}`}
            >
              <p className={styles.detailInfoLabel}>Consultation charge</p>
              <p className={styles.healerHeroFeeValue}>
                {formatAdminHealerFee(healerDetail)}
              </p>
              <div className={styles.healerHeroActionStack}>
                <span
                  className={`${styles.statusBadge} ${getReadinessToneClass(
                    healerDetail,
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
                        onClick={() => void handleHeroApproveHealer()}
                      >
                        {actionPending
                          ? "Approving..."
                          : heroCtaNotice?.kind === "approved"
                            ? "Updated"
                            : "Approve healer"}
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
                    Healer profile updated.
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
                    <h2 className={styles.sectionTitle}>Healer Availability</h2>
                    <p className={styles.sectionBody}>
                      Quick view of the healer's weekly recurring availability.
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
                    <h2 className={styles.sectionTitle}>Healer Bio</h2>
                  </div>
                </div>

                <p className={styles.detailBody}>
                  {healerDetail.bio.trim() ||
                    "No healer bio has been added yet."}
                </p>
              </section>

              <section className={styles.panel}>
                <div className={styles.sectionHeader}>
                  <div>
                    <p className={styles.sectionEyebrow}>Admin review</p>
                    <h2 className={styles.sectionTitle}>
                      Review healer profile
                    </h2>
                  </div>
                </div>

                <div className={`${styles.formStack} ${styles.reviewDecisionCard}`.trim()}>
                  <div className={styles.reviewDecisionSummary}>
                    <p className={styles.detailInfoLabel}>Approval status</p>
                    <div className={styles.reviewDecisionTitleRow}>
                      <p className={styles.reviewDecisionTitle}>
                        {reviewSummaryTitle}
                      </p>
                      <span
                        className={`${styles.statusBadge} ${getReadinessToneClass(
                          healerDetail,
                        )}`.trim()}
                      >
                        {readinessAudit.statusLabel}
                      </span>
                    </div>
                    <p className={styles.reviewDecisionBody}>
                      {reviewSummaryBody}
                    </p>

                    <div className={styles.reviewDecisionMeta}>
                      <span className={styles.neutralBadge}>
                        {readinessAudit.completionPercent}% complete
                      </span>
                      {healerDetail.readiness.ready_for_directory ? (
                        <span className={styles.neutralBadge}>
                          No blocking profile gaps
                        </span>
                      ) : (
                        <span className={styles.neutralBadge}>
                          {readinessAudit.missingCount} item
                          {readinessAudit.missingCount === 1 ? "" : "s"} missing
                        </span>
                      )}
                      {healerDetail.readiness.ready_for_directory &&
                      healerDetail.readiness.missing_fields.includes("Photo") ? (
                        <span className={styles.warningPill} style={{ minHeight: "28px", fontSize: "0.62rem" }}>
                          Photo missing (optional reminder)
                        </span>
                      ) : null}
                    </div>
                  </div>

                  {heroCtaError ? (
                    <div className={styles.statusNotice}>
                      <p className={styles.noticeTitle}>Action issue</p>
                      <p className={styles.helperText}>{heroCtaError}</p>
                    </div>
                  ) : null}

                  {heroCtaNotice ? (
                    <div className={styles.successBanner}>
                      <p className={styles.noticeTitle}>Review updated</p>
                      <p className={styles.helperText}>{heroCtaNotice.message}</p>
                    </div>
                  ) : null}

                  <div className={styles.reviewDecisionCta}>
                    <div>
                      {healerDetail.terminated ? (
                        <p className={styles.reviewFooterBody}>
                          Restore this healer from the actions menu if they
                          should be considered again.
                        </p>
                      ) : healerDetail.verification_status === "verified" ? (
                        <button
                          type="button"
                          className={`${styles.primaryButton} ${styles.successButton}`.trim()}
                          disabled
                        >
                          Healer approved
                        </button>
                      ) : healerDetail.readiness.ready_for_directory ? (
                        <button
                          type="button"
                          className={styles.primaryButton}
                          disabled={actionPending}
                          onClick={() => void handleHeroApproveHealer()}
                        >
                          {actionPending ? "Approving..." : "Approve healer"}
                        </button>
                      ) : (
                        <p className={styles.reviewFooterBody}>
                          Approval is blocked until the missing profile details
                          are completed.
                        </p>
                      )}
                    </div>

                    <div className={styles.reviewDecisionSecondaryActions}>
                      {!healerDetail.terminated ? (
                        <button
                          type="button"
                          className={styles.secondaryButton}
                          disabled={actionPending}
                          onClick={() =>
                            setTerminateTarget({
                              user_id: healerDetail.user_id,
                              full_name: healerDetail.full_name,
                              slug: healerDetail.slug,
                              photo_path: healerDetail.photo_path,
                              salutation: healerDetail.salutation,
                              specialization: healerDetail.specialization,
                              license_number: healerDetail.license_number,
                              verification_status:
                                healerDetail.verification_status,
                              is_accepting_healies:
                                healerDetail.is_accepting_healies,
                              terminated: healerDetail.terminated,
                              admin_review_reason:
                                healerDetail.admin_review_reason,
                              specialization_names:
                                healerDetail.specialization_names,
                              readiness: healerDetail.readiness,
                              notes_missing_count:
                                healerDetail.performance.notes_missing_count,
                              overdue_follow_ups_count:
                                healerDetail.performance.overdue_follow_ups_count,
                              fee_amount: healerDetail.fee_amount,
                              fee_currency: healerDetail.fee_currency,
                            })
                          }
                        >
                          Restrict healer
                        </button>
                      ) : null}

                      {!healerDetail.terminated &&
                      !healerDetail.readiness.ready_for_directory ? (
                        <button
                          type="button"
                          className={styles.secondaryButton}
                          disabled={actionPending}
                          onClick={() => void handleHeroReminderClick()}
                        >
                          {actionPending ? "Sending..." : "Send reminder"}
                        </button>
                      ) : null}
                    </div>
                  </div>
                </div>
              </section>
            </div>

            <div className={styles.detailSecondaryColumn}>
              <section className={styles.panel}>
                <div className={styles.sectionHeader}>
                  <div>
                    <h2 className={styles.sectionTitle}>About</h2>
                    <p className={styles.sectionBody}>
                    Healie-facing profile details and booking context.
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
                      enough for healie discovery and booking.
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
                            } ${
                              check.passed
                                ? styles.readinessWheelButtonPassed
                                : styles.readinessWheelButtonPending
                            }`.trim()}
                            onClick={() =>
                              setSelectedReadinessCheckIndex(index)
                            }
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
                          healerDetail,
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
              aria-labelledby="healer-profile-history-title"
              onClick={(event) => event.stopPropagation()}
            >
              <div className={styles.sectionHeader}>
                <div>
                  <p className={styles.sectionEyebrow}>Audit</p>
                  <h2
                    id="healer-profile-history-title"
                    className={styles.sectionTitle}
                  >
                    Profile history
                  </h2>
                  <p className={styles.sectionBody}>
                    Admin actions related to this healer profile.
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
                    Actions taken on this healer record will appear here.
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

        {terminateTarget ? (
          <div className={styles.modalOverlay} role="presentation">
            <div
              className={styles.modalCard}
              role="dialog"
              aria-modal="true"
              aria-labelledby="terminate-healer-title"
            >
              <p className={styles.modalLabel}>Healer access control</p>
              <h2 id="terminate-healer-title" className={styles.sectionTitle}>
                Terminate {formatHealerDisplayName(
                  terminateTarget.full_name,
                  "Healer",
                  terminateTarget.salutation,
                )}?
              </h2>
              <p className={styles.sectionBody}>
                This will remove the healer from accepting healie bookings and log the
                admin action.
              </p>

              <label className={styles.modalField}>
                <span className={styles.fieldLabel}>Termination reason</span>
                <textarea
                  className={styles.modalTextArea}
                  value={terminateReason}
                  onChange={(event) => setTerminateReason(event.target.value)}
                  placeholder="Document the reason for terminating healer access."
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
                  onClick={() => void handleTerminateHealer()}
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
                <p className={styles.sectionEyebrow}>Healer directory</p>
                <h1 className={styles.sectionTitle}>All registered healers</h1>
                <p className={styles.sectionBody}>
                  Review healer readiness, verification state, and directory
                  visibility.
                </p>
              </div>
              <div className={styles.menuWrap} ref={filterMenuRef}>
                <button
                  type="button"
                  className={styles.iconButton}
                  aria-haspopup="menu"
                  aria-expanded={filterMenuOpen}
                  aria-label="Filter healers"
                  onClick={() => setFilterMenuOpen((open) => !open)}
                >
                  <FilterIcon />
                </button>

                {filterMenuOpen ? (
                  <div
                    className={styles.popupMenu}
                    role="menu"
                    aria-label="Healer filters"
                  >
                    {(
                      [
                        "all",
                        "pending",
                        "verified",
                        "rejected",
                        "terminated",
                      ] as AdminHealerView[]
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
                  placeholder="Search by healer name or License/RCI Number"
                  aria-label="Search healers by name or License/RCI Number"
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
                  <th>Healer</th>
                  <th>Name</th>
                  <th>License/RCI Number</th>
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
                      <AdminInlineLoader label="Loading healers" />
                    </td>
                  </tr>
                ) : null}

                {!showBlockingSkeleton && roster.items.length === 0 ? (
                  <tr>
                    <td colSpan={7} className={styles.emptyCell}>
                      No healers found for this filter.
                    </td>
                  </tr>
                ) : null}

                {!showBlockingSkeleton
                  ? roster.items.map((healer) => {
                      const photoUrl = createHealerProfilePhotoProxyUrl(
                        healer.slug,
                        healer.photo_path,
                      );

                      return (
                        <tr
                          key={healer.user_id}
                          className={styles.tableRow}
                          tabIndex={0}
                          onClick={() => openHealerProfile(healer.user_id)}
                          onKeyDown={(event) => {
                            if (event.key === "Enter" || event.key === " ") {
                              event.preventDefault();
                              openHealerProfile(healer.user_id);
                            }
                          }}
                        >
                          <td>
                            <div className={styles.avatarCell}>
                              {photoUrl ? (
                                <img
                                  src={photoUrl}
                                  alt={formatHealerDisplayName(
                                    healer.full_name,
                                    "Healer",
                                    healer.salutation,
                                  )}
                                  className={styles.avatar}
                                />
                              ) : (
                                <div
                                  className={styles.avatarFallback}
                                  aria-hidden="true"
                                >
                                  {getHealerDisplayInitials(healer.full_name)}
                                </div>
                              )}
                            </div>
                          </td>
                          <td>
                            <div className={styles.nameCell}>
                              <span className={styles.nameValue}>
                                {formatHealerDisplayName(
                                  healer.full_name,
                                  "Healer",
                                  healer.salutation,
                                )}
                              </span>
                            </div>
                          </td>
                          <td className={styles.licenseCell}>
                            {healer.license_number}
                          </td>
                          <td>
                            <div className={styles.statusCell}>
                              <span
                                className={`${styles.statusBadge} ${getHealerStatusToneClass(
                                  healer,
                                )}`.trim()}
                              >
                                {formatAdminHealerStatus(healer)}
                              </span>
                            </div>
                          </td>
                          <td>{formatAdminHealerFee(healer)}</td>
                          <td>
                            {healer.specialization_names.length > 0
                              ? healer.specialization_names.join(", ")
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
                                actionMenuHealerId === healer.user_id
                                  ? actionMenuRef
                                  : null
                              }
                            >
                              <button
                                type="button"
                                className={styles.iconButton}
                                aria-haspopup="menu"
                                aria-expanded={
                                  actionMenuHealerId === healer.user_id
                                }
                                aria-label={`Open actions for ${formatHealerDisplayName(
                                  healer.full_name,
                                  "Healer",
                                  healer.salutation,
                                )}`}
                                onClick={() =>
                                  setActionMenuHealerId((current) =>
                                    current === healer.user_id
                                      ? null
                                      : healer.user_id,
                                  )
                                }
                              >
                                <MoreIcon />
                              </button>

                              {actionMenuHealerId === healer.user_id
                                ? createPortal(
                                    <div
                                      ref={actionMenuPopupRef}
                                      className={`${styles.popupMenu} ${styles.popupMenuFloating}`.trim()}
                                      role="menu"
                                      aria-label={`Healer actions for ${formatHealerDisplayName(
                                        healer.full_name,
                                        "Healer",
                                        healer.salutation,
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
                                          setActionMenuHealerId(null);
                                          openHealerProfile(healer.user_id);
                                        }}
                                      >
                                        Open review workspace
                                      </button>
                                      {!healer.terminated ? (
                                        <button
                                          type="button"
                                          role="menuitem"
                                          className={`${styles.popupMenuItem} ${styles.popupMenuDanger}`.trim()}
                                          onClick={() => {
                                            setTerminateTarget(healer);
                                            setTerminateReason("");
                                            setTerminateError(null);
                                            setActionMenuHealerId(null);
                                          }}
                                        >
                                          Terminate Healer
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
              aria-labelledby="terminate-healer-title"
          >
            <p className={styles.modalLabel}>Healer access control</p>
              <h2 id="terminate-healer-title" className={styles.sectionTitle}>
              Terminate {formatHealerDisplayName(
                terminateTarget.full_name,
                "Healer",
                terminateTarget.salutation,
              )}?
            </h2>
            <p className={styles.sectionBody}>
              This will remove the healer from accepting healie bookings and log the
              admin action.
            </p>

            <label className={styles.modalField}>
              <span className={styles.fieldLabel}>Termination reason</span>
              <textarea
                className={styles.modalTextArea}
                value={terminateReason}
                onChange={(event) => setTerminateReason(event.target.value)}
                placeholder="Document the reason for terminating healer access."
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
                onClick={() => void handleTerminateHealer()}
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
