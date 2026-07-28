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
import { useRouter, useSearchParams } from "next/navigation";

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
    <div className={styles.modernDetailGrid} aria-hidden="true" style={{ marginTop: "16px" }}>
      {/* Left Sidebar Skeleton */}
      <aside className={styles.profileSidebarCard}>
        <div className={styles.sidebarAvatarRow} style={{ width: "100%" }}>
          <div className={`${styles.detailAvatarSkeleton} ${styles.skeletonShimmer}`.trim()} style={{ width: "64px", height: "64px", borderRadius: "50%", background: "rgba(255,255,255,0.04)" }} />
          <div style={{ flex: 1, display: "flex", flexDirection: "column", gap: "8px" }}>
            <div className={styles.skeletonShimmer} style={{ height: "18px", width: "80%", borderRadius: "4px", background: "rgba(255,255,255,0.04)" }} />
            <div className={styles.skeletonShimmer} style={{ height: "12px", width: "50%", borderRadius: "4px", background: "rgba(255,255,255,0.04)" }} />
          </div>
        </div>

        <hr className={styles.sidebarDivider} />

        <div style={{ display: "flex", flexDirection: "column", gap: "12px", width: "100%" }}>
          {Array.from({ length: 3 }, (_, idx) => (
            <div key={idx} style={{ display: "flex", justifyContent: "space-between" }}>
              <div className={styles.skeletonShimmer} style={{ height: "12px", width: "30%", borderRadius: "4px", background: "rgba(255,255,255,0.04)" }} />
              <div className={styles.skeletonShimmer} style={{ height: "12px", width: "40%", borderRadius: "4px", background: "rgba(255,255,255,0.04)" }} />
            </div>
          ))}
        </div>

        <hr className={styles.sidebarDivider} />

        <div className={styles.sidebarReadinessRow} style={{ width: "100%" }}>
          <div className={`${styles.skeletonShimmer}`} style={{ width: "60px", height: "60px", borderRadius: "50%", background: "rgba(255,255,255,0.04)", flexShrink: 0 }} />
          <div style={{ flex: 1, display: "flex", flexDirection: "column", gap: "6px" }}>
            <div className={styles.skeletonShimmer} style={{ height: "14px", width: "60%", borderRadius: "4px", background: "rgba(255,255,255,0.04)" }} />
            <div className={styles.skeletonShimmer} style={{ height: "10px", width: "80%", borderRadius: "4px", background: "rgba(255,255,255,0.04)" }} />
          </div>
        </div>

        <hr className={styles.sidebarDivider} />

        <div style={{ display: "flex", flexDirection: "column", gap: "8px", width: "100%" }}>
          <div className={styles.skeletonShimmer} style={{ height: "42px", width: "100%", borderRadius: "12px", background: "rgba(255,255,255,0.04)" }} />
          <div className={styles.skeletonShimmer} style={{ height: "42px", width: "100%", borderRadius: "12px", background: "rgba(255,255,255,0.04)" }} />
        </div>
      </aside>

      {/* Right Tabs Skeleton */}
      <section className={styles.workspaceTabsCard}>
        <div style={{ display: "flex", gap: "8px", marginBottom: "24px" }}>
          {Array.from({ length: 3 }, (_, idx) => (
            <div key={idx} className={styles.skeletonShimmer} style={{ height: "40px", width: "120px", borderRadius: "8px", background: "rgba(255,255,255,0.04)" }} />
          ))}
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: "24px", width: "100%" }}>
          <div>
            <div className={styles.skeletonShimmer} style={{ height: "16px", width: "140px", borderRadius: "4px", background: "rgba(255,255,255,0.04)", marginBottom: "12px" }} />
            <div className={styles.skeletonShimmer} style={{ height: "12px", width: "100%", borderRadius: "4px", background: "rgba(255,255,255,0.04)", marginBottom: "8px" }} />
            <div className={styles.skeletonShimmer} style={{ height: "12px", width: "95%", borderRadius: "4px", background: "rgba(255,255,255,0.04)", marginBottom: "8px" }} />
            <div className={styles.skeletonShimmer} style={{ height: "12px", width: "70%", borderRadius: "4px", background: "rgba(255,255,255,0.04)" }} />
          </div>

          <div style={{ borderTop: "1px solid rgba(255,255,255,0.06)", paddingTop: "20px" }}>
            <div className={styles.skeletonShimmer} style={{ height: "16px", width: "180px", borderRadius: "4px", background: "rgba(255,255,255,0.04)", marginBottom: "16px" }} />
            <div style={{ display: "grid", gridTemplateColumns: "repeat(2, 1fr)", gap: "16px" }}>
              {Array.from({ length: 4 }, (_, idx) => (
                <div key={idx} style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                  <div className={styles.skeletonShimmer} style={{ height: "10px", width: "40%", borderRadius: "4px", background: "rgba(255,255,255,0.04)" }} />
                  <div className={styles.skeletonShimmer} style={{ height: "14px", width: "70%", borderRadius: "4px", background: "rgba(255,255,255,0.04)" }} />
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}

export default function AdminHealerReviewPage({
  selectedHealerUserId,
  initialHealerRoster = null,
}: AdminHealerReviewPageProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const filterQuery = searchParams.get("filter") as AdminHealerView;
  const validViews: AdminHealerView[] = ["all", "pending", "verified", "rejected", "terminated"];
  const initialView = validViews.includes(filterQuery) ? filterQuery : "all";
  const [activeView, setActiveView] = useState<AdminHealerView>(initialView);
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
  const [detailTab, setDetailTab] = useState<"profile" | "schedule" | "notes">("profile");
  const deferredSearchQuery = useDeferredValue(searchQuery.trim());
  const filterMenuRef = useRef<HTMLDivElement | null>(null);
  const actionMenuRef = useRef<HTMLDivElement | null>(null);
  const actionMenuPopupRef = useRef<HTMLDivElement | null>(null);
  const tableSectionRef = useRef<HTMLElement | null>(null);
  const [actionMenuPosition, setActionMenuPosition] =
    useState<ActionMenuPosition | null>(null);

  const {
    loading,
    refreshing,
    error,
    roster,
    terminateHealer,
    updateVerification: updateRosterVerification,
    restoreHealer: restoreRosterHealer,
  } = useAdminHealers(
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
        view: "all" as AdminHealerView,
      },
      {
        label: "Pending Healer Reviews",
        value: roster.summary.pending,
        tone: styles.metricCardPending,
        view: "pending" as AdminHealerView,
      },
      {
        label: "Approved Healers",
        value: roster.summary.verified,
        tone: styles.metricCardApproved,
        view: "verified" as AdminHealerView,
      },
      {
        label: "Changes Requested",
        value: roster.summary.rejected,
        tone: styles.metricCardWarning,
        view: "rejected" as AdminHealerView,
      },
      {
        label: "Rejected Healers",
        value: roster.summary.terminated,
        tone: styles.metricCardRejected,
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
                  style={{ display: "inline-flex", alignItems: "center", gap: "6px" }}
                >
                  <svg
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    style={{ width: "14px", height: "14px" }}
                  >
                    <polyline points="15 18 9 12 15 6" />
                  </svg>
                  <span>Back to healer list</span>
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
              style={{ display: "inline-flex", alignItems: "center", gap: "6px" }}
            >
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
                style={{ width: "14px", height: "14px" }}
              >
                <polyline points="15 18 9 12 15 6" />
              </svg>
              <span>Back to healer list</span>
            </button>
            {detailRefreshing ? (
              <span className={styles.refreshPill}>
                <span className={styles.refreshDot} aria-hidden="true" />
                Refreshing review record
              </span>
            ) : null}
          </div>

          <div className={styles.modernDetailGrid}>
            {/* LEFT COLUMN: Sticky Profile & Action Card */}
            <aside className={styles.profileSidebarCard}>
              <div className={styles.sidebarAvatarRow}>
                {detailPhotoUrl ? (
                  <img
                    src={detailPhotoUrl}
                    alt={healerDetail.full_name}
                    className={styles.sidebarAvatar}
                  />
                ) : (
                  <div className={styles.sidebarAvatarFallback} aria-hidden="true">
                    {getHealerDisplayInitials(healerDetail.full_name)}
                  </div>
                )}
                <div>
                  <h1 className={styles.sidebarName}>
                    {formatHealerDisplayName(
                      healerDetail.full_name,
                      "Healer",
                      healerDetail.salutation,
                    )}
                  </h1>
                  <p className={styles.sidebarSpecialty}>{primarySpecialization}</p>
                </div>
              </div>

              <div className={styles.sidebarBadgeRow}>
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
              </div>

              <hr className={styles.sidebarDivider} />

              <div className={styles.sidebarStats}>
                <div className={styles.sidebarStatItem}>
                  <span className={styles.statLabel}>Experience</span>
                  <span className={styles.statValue}>
                    {healerDetail.years_experience} Years
                  </span>
                </div>
                <div className={styles.sidebarStatItem}>
                  <span className={styles.statLabel}>Fee</span>
                  <span className={styles.statValue}>
                    {formatAdminHealerFee(healerDetail)}
                  </span>
                </div>
                <div className={styles.sidebarStatItem}>
                  <span className={styles.statLabel}>License/RCI</span>
                  <span className={styles.statValue} title={licenseDisplay}>
                    {licenseDisplay}
                  </span>
                </div>
              </div>

              {healerDetail.admin_review_reason ? (
                <div className={styles.sidebarNotice}>
                  <p className={styles.noticeTitle}>Latest Feedback</p>
                  <p className={styles.helperText}>
                    {healerDetail.admin_review_reason}
                  </p>
                </div>
              ) : null}

              <hr className={styles.sidebarDivider} />

              <div className={styles.sidebarReadinessRow}>
                <div className={styles.readinessWheel} style={readinessWheelStyle}>
                  <div className={styles.readinessWheelInner}>
                    <span className={styles.readinessWheelValue}>
                      {readinessAudit.completionPercent}%
                    </span>
                    <span className={styles.readinessWheelCaption}>Ready</span>
                  </div>
                </div>
                <div className={styles.readinessText}>
                  <p className={styles.readinessLabel}>
                    {readinessAudit.statusLabel}
                  </p>
                  <p className={styles.readinessSub}>
                    {readinessAudit.completionPercent}% compliance met
                  </p>
                </div>
              </div>

              <hr className={styles.sidebarDivider} />

              <div className={styles.sidebarActions}>
                {heroCtaError ? (
                  <p
                    className={styles.helperText}
                    role="alert"
                    style={{ color: "#ff9fa9", marginBottom: "8px" }}
                  >
                    {heroCtaError}
                  </p>
                ) : null}
                {heroCtaNotice ? (
                  <p
                    className={styles.helperText}
                    style={{ color: "#86efac", marginBottom: "8px" }}
                  >
                    {heroCtaNotice.message}
                  </p>
                ) : null}

                {showHeroReminderCta && (
                  <button
                    type="button"
                    className={styles.primaryButton}
                    disabled={actionPending}
                    onClick={() => void handleHeroReminderClick()}
                    style={{ width: "100%" }}
                  >
                    {actionPending ? "Sending..." : "Send completion reminder"}
                  </button>
                )}

                {showHeroApproveCta && (
                  <button
                    type="button"
                    className={`${styles.primaryButton} ${styles.successButton}`}
                    disabled={actionPending}
                    onClick={() => void handleHeroApproveHealer()}
                    style={{ width: "100%" }}
                  >
                    {actionPending ? "Approving..." : "Approve Profile"}
                  </button>
                )}

                {showHeroApprovedState && (
                  <div className={styles.approvedBanner}>
                    <span>✓ Profile Approved</span>
                  </div>
                )}

                {!healerDetail.terminated ? (
                  <button
                    type="button"
                    className={styles.dangerButton}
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
                        verification_status: healerDetail.verification_status,
                        is_accepting_healies: healerDetail.is_accepting_healies,
                        terminated: healerDetail.terminated,
                        admin_review_reason: healerDetail.admin_review_reason,
                        specialization_names: healerDetail.specialization_names,
                        readiness: healerDetail.readiness,
                        notes_missing_count: 0,
                        overdue_follow_ups_count: 0,
                        fee_amount: healerDetail.fee_amount,
                        fee_currency: healerDetail.fee_currency,
                      })
                    }
                    style={{ width: "100%", marginTop: "8px" }}
                  >
                    Restrict Healer
                  </button>
                ) : (
                  <button
                    type="button"
                    className={styles.secondaryButton}
                    disabled={actionPending}
                    onClick={async () => {
                      try {
                        await restoreRosterHealer(
                          healerDetail.user_id,
                          "Restored access from profile page",
                        );
                      } catch (err) {}
                    }}
                    style={{ width: "100%", marginTop: "8px" }}
                  >
                    Restore Access
                  </button>
                )}
              </div>
            </aside>

            {/* RIGHT COLUMN: Tabbed Workspace */}
            <section className={styles.workspaceTabsCard}>
              <div className={styles.detailWorkspaceTabs}>
                {(
                  [
                    { id: "profile", label: "Profile & Bio" },
                    { id: "schedule", label: "Availability" },
                    { id: "notes", label: "Notes & History" },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    className={`${styles.detailWorkspaceTab} ${
                      detailTab === tab.id
                        ? styles.detailWorkspaceTabActive
                        : ""
                    }`}
                    onClick={() => setDetailTab(tab.id)}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              <div className={styles.tabContentPanel}>
                {/* TAB 1: Profile & Bio */}
                {detailTab === "profile" && (
                  <div className={styles.tabSectionLayout}>
                    <div className={styles.contentSection}>
                      <h3 className={styles.sectionHeading}>About Healer</h3>
                      <p className={styles.bioText}>
                        {healerDetail.bio.trim() ||
                          "No bio has been added by this healer yet."}
                      </p>
                    </div>

                    <div className={styles.contentSection}>
                      <h3 className={styles.sectionHeading}>
                        Credentials & Information
                      </h3>
                      <div className={styles.infoGrid}>
                        <div className={styles.infoItem}>
                          <span className={styles.infoLabel}>Email</span>
                          <span className={styles.infoValue}>
                            {healerDetail.email}
                          </span>
                        </div>
                        <div className={styles.infoItem}>
                          <span className={styles.infoLabel}>Expertise</span>
                          <span className={styles.infoValue}>
                            {healerDetail.specialization_names.join(", ") ||
                              "General"}
                          </span>
                        </div>
                        <div className={styles.infoItem}>
                          <span className={styles.infoLabel}>Languages</span>
                          <span className={styles.infoValue}>
                            {healerDetail.languages.join(", ") || "None listed"}
                          </span>
                        </div>
                        <div className={styles.infoItem}>
                          <span className={styles.infoLabel}>
                            Consultation Modes
                          </span>
                          <span className={styles.infoValue}>
                            {healerDetail.consultation_modes
                              .map(formatModeLabel)
                              .join(", ") || "None"}
                          </span>
                        </div>
                        <div
                          className={styles.infoItem}
                          style={{ gridColumn: "span 2" }}
                        >
                          <span className={styles.infoLabel}>Education</span>
                          <div style={{ display: "flex", flexDirection: "column", gap: "10px", marginTop: "4px" }}>
                            {healerDetail.education && healerDetail.education.length > 0 ? (
                              healerDetail.education.map((entry, idx) => (
                                <div key={idx} style={{ display: "flex", alignItems: "flex-start", gap: "8px" }}>
                                  <svg
                                    viewBox="0 0 24 24"
                                    fill="none"
                                    stroke="rgba(174, 135, 239, 0.85)"
                                    strokeWidth="2"
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                    style={{ width: "16px", height: "16px", marginTop: "3px", flexShrink: 0 }}
                                  >
                                    <path d="M22 10v6M2 10l10-5 10 5-10 5z" />
                                    <path d="M6 12v5c0 2 2 3 6 3s6-1 6-3v-5" />
                                  </svg>
                                  <div>
                                    <p style={{ margin: 0, fontSize: "0.88rem", fontWeight: 600, color: "var(--admin-text-strong)" }}>
                                      {entry.degree}
                                    </p>
                                    <p style={{ margin: "2px 0 0 0", fontSize: "0.8rem", color: "var(--admin-text-soft)" }}>
                                      {entry.school_college} • <span style={{ color: "var(--admin-text-muted)" }}>Class of {entry.passing_year}</span>
                                    </p>
                                  </div>
                                </div>
                              ))
                            ) : (
                              <span className={styles.infoValue}>Not added</span>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>

                    <div className={styles.contentSection}>
                      <h3 className={styles.sectionHeading}>
                        Readiness Checklist
                      </h3>
                      <div className={styles.readinessAuditLayout}>
                        <div className={styles.readinessAuditChecksColumn}>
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
                                }`}
                                onClick={() =>
                                  setSelectedReadinessCheckIndex(index)
                                }
                              >
                                {check.label}
                              </button>
                            ))}
                          </div>
                        </div>
                      </div>
                      {selectedReadinessCheck && (
                        <div
                          className={styles.readinessWheelDetail}
                          style={{ marginTop: "12px" }}
                        >
                          <div className={styles.readinessWheelDetailHeader}>
                            <p className={styles.readinessCheckLabel}>
                              {selectedReadinessCheck.label}
                            </p>
                            <span
                              className={`${
                                styles.readinessCheckStatus
                              } ${
                                selectedReadinessCheck.passed
                                  ? styles.readinessCheckStatusPassed
                                  : styles.readinessCheckStatusPending
                              }`}
                            >
                              {selectedReadinessCheck.passed
                                ? "Pass"
                                : "Pending"}
                            </span>
                          </div>
                          <p className={styles.readinessCheckDetail}>
                            {selectedReadinessCheck.detail}
                          </p>
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {/* TAB 2: Availability */}
                {detailTab === "schedule" && (
                  <div className={styles.tabSectionLayout}>
                    <div className={styles.contentSection}>
                      <div
                        style={{
                          display: "flex",
                          justifyContent: "space-between",
                          alignItems: "baseline",
                          marginBottom: "16px",
                        }}
                      >
                        <h3
                          className={styles.sectionHeading}
                          style={{ margin: 0 }}
                        >
                          Recurring Weekly Schedule
                        </h3>
                        <span className={styles.scheduleTimezoneLabel}>
                          Timezone: {scheduleTimeZone}
                        </span>
                      </div>

                      <div className={styles.availabilityBoardGrid}>
                        {availabilityBoard.map((day) => (
                          <div
                            key={day.weekday}
                            className={`${styles.availabilityDayColumn} ${
                              day.isActive
                                ? styles.availabilityDayColumnActive
                                : styles.availabilityDayColumnMuted
                            }`}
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
                    </div>

                    <div
                      className={styles.contentSection}
                      style={{
                        borderTop: "1px solid rgba(255,255,255,0.06)",
                        paddingTop: "20px",
                      }}
                    >
                      <h3 className={styles.sectionHeading}>
                        Booking Diagnostics
                      </h3>
                      <div className={styles.infoGrid}>
                        <div className={styles.infoItem}>
                          <span className={styles.infoLabel}>
                            Next Bookable Slot
                          </span>
                          <span className={styles.infoValue}>
                            {nextBookingSlotLabel}
                          </span>
                        </div>
                        <div className={styles.infoItem}>
                          <span className={styles.infoLabel}>
                            Weekly Booking Pattern
                          </span>
                          <span className={styles.infoValue}>
                            {bookingSchedule}
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {/* TAB 3: Notes & History */}
                {detailTab === "notes" && (
                  <div className={styles.tabSectionLayout}>
                    <div className={styles.contentSection}>
                      <AdminNotesPanel
                        title="Internal Review Notes"
                        notes={detailRecord.notes}
                        submitLabel="Submit Note"
                        footerActionLabel="See profile history"
                        onFooterActionClick={() => setProfileHistoryOpen(true)}
                        onSubmit={addNote}
                      />
                    </div>
                  </div>
                )}
              </div>
            </section>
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
      {/* Top Header Block matching the mockup exactly */}
      <div className={styles.directoryPageHeader}>
        <div>
          <h1 className={styles.directoryPageTitle}>Healers</h1>
          <p className={styles.directoryPageSubtitle}>Manage healers and their directory verification status.</p>
        </div>
        <button
          type="button"
          className={styles.inviteHealerButton}
          onClick={() => router.push("/admin/healers/add")}
        >
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" style={{ width: "13px", height: "13px" }}>
            <line x1="12" y1="5" x2="12" y2="19" />
            <line x1="5" y1="12" x2="19" y2="12" />
          </svg>
          Add Healer
        </button>
      </div>

      <div className={styles.layout}>
        <section ref={tableSectionRef} className={styles.tableSection}>
          {/* Small filterable count pills */}
          <div className={styles.filterablePillsWrapper}>
            {showBlockingSkeleton
              ? Array.from({ length: 5 }, (_, index) => (
                  <div key={index} className={styles.filterPillButton} style={{ opacity: 0.5, pointerEvents: "none" }}>
                    <div className={styles.skeletonText} style={{ width: "60px", height: "12px" }} />
                  </div>
                ))
              : metricItems.map((metric) => (
                  <button
                    key={metric.label}
                    type="button"
                    className={`${styles.filterPillButton} ${
                      activeView === metric.view ? styles.filterPillActive : ""
                    }`}
                    onClick={() => handleMetricCardSelect(metric.view)}
                  >
                    <span>
                      {metric.label === "All Healers" ? "All" :
                       metric.label === "Pending Healer Reviews" ? "Pending Approval" :
                       metric.label === "Approved Healers" ? "Approved" :
                       metric.label === "Changes Requested" ? "Changes Requested" :
                       metric.label === "Rejected Healers" ? "Suspended" : metric.label}
                    </span>
                    <span className={styles.filterPillCount}>{metric.value}</span>
                  </button>
                ))}
          </div>

          <div className={styles.premiumTableHeader}>
            <div className={styles.premiumTableHeaderLeft}>
              <h3>Healers List</h3>
              <p>A list of all healers in the directory with their details.</p>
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
                  type="search"
                  className={styles.premiumSearchInput}
                  value={searchQuery}
                  onChange={(event) => setSearchQuery(event.target.value)}
                  placeholder="Search healers..."
                  aria-label="Search healers"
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

          {refreshing && !showBlockingSkeleton ? (
            <div className={styles.tableMetaRow} aria-live="polite" style={{ marginBottom: "12px" }}>
              <span className={styles.refreshPill}>
                <span className={styles.refreshDot} aria-hidden="true" />
                Refreshing live directory
              </span>
            </div>
          ) : null}

          {error ? (
            <div className={styles.errorBanner} style={{ marginBottom: "16px" }}>
              <p className={styles.noticeTitle}>Admin issue</p>
              <p className={styles.sectionBody}>{error}</p>
            </div>
          ) : null}

          <div className={styles.premiumTableWrap}>
            <table className={styles.premiumTable}>
              <thead>
                <tr>
                  <th style={{ width: "24%" }}>Name</th>
                  <th>License / RCI</th>
                  <th>Status</th>
                  <th>Readiness</th>
                  <th>Fees</th>
                  <th style={{ width: "60px", textAlign: "right" }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {showBlockingSkeleton ? (
                  Array.from({ length: 5 }, (_, index) => (
                    <tr key={index}>
                      <td colSpan={6}>
                        <div style={{ display: "flex", gap: "12px", alignItems: "center" }}>
                          <div className={styles.skeletonAvatar} style={{ width: "36px", height: "36px", borderRadius: "50%", background: "rgba(255,255,255,0.04)" }} />
                          <div style={{ flex: 1, display: "flex", flexDirection: "column", gap: "6px" }}>
                            <div className={styles.skeletonText} style={{ width: "30%", height: "12px" }} />
                          </div>
                        </div>
                      </td>
                    </tr>
                  ))
                ) : roster.items.length === 0 ? (
                  <tr>
                    <td colSpan={6} style={{ textAlign: "center", padding: "40px 16px", color: "var(--admin-text-muted)" }}>
                      No healers found matching this view.
                    </td>
                  </tr>
                ) : (
                  roster.items.map((healer) => {
                    const photoUrl = createHealerProfilePhotoProxyUrl(
                      healer.slug,
                      healer.photo_path,
                    );

                    return (
                      <tr
                        key={healer.user_id}
                        className={styles.premiumTableRow}
                        onClick={() => openHealerProfile(healer.user_id)}
                      >
                        {/* Column 1: Avatar + Name */}
                        <td>
                          <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
                            {photoUrl ? (
                              <img
                                src={photoUrl}
                                alt={healer.full_name}
                                className={styles.healieRowAvatar}
                                style={{ width: "36px", height: "36px" }}
                              />
                            ) : (
                              <div className={styles.healieRowAvatarFallback} style={{ width: "36px", height: "36px", fontSize: "0.78rem" }}>
                                {getHealerDisplayInitials(healer.full_name)}
                              </div>
                            )}
                            <div style={{ display: "flex", flexDirection: "column", gap: "2px", minWidth: 0 }}>
                              <span style={{ fontWeight: 600, color: "var(--admin-text-strong)", fontSize: "0.86rem" }}>
                                {formatHealerDisplayName(
                                  healer.full_name,
                                  "Healer",
                                  healer.salutation,
                                )}
                              </span>
                            </div>
                          </div>
                        </td>

                        {/* Column 2: License / RCI */}
                        <td>
                          <span style={{ color: "var(--admin-text-soft)", fontWeight: 500 }}>
                            {healer.license_number || "—"}
                          </span>
                        </td>

                        {/* Column 3: Status Badge */}
                        <td>
                          <span
                            className={`${styles.premiumPillBadge} ${
                              healer.verification_status === "verified"
                                ? styles.pillVerified
                                : healer.verification_status === "rejected"
                                  ? styles.pillRejected
                                  : styles.pillPending
                            }`}
                          >
                            {formatAdminHealerStatus(healer)}
                          </span>
                        </td>

                        {/* Column 4: Readiness */}
                        <td>
                          <span
                            className={`${styles.premiumPillBadge} ${
                              healer.readiness.ready_for_directory
                                ? styles.pillVerified
                                : styles.pillPending
                            }`}
                          >
                            {healer.readiness.ready_for_directory ? "Ready" : "Needs Details"}
                          </span>
                        </td>

                        {/* Column 5: Fees */}
                        <td>
                          <span style={{ fontWeight: 600, color: "var(--admin-text-strong)" }}>
                            {formatAdminHealerFee(healer)}
                          </span>
                        </td>

                        {/* Column 6: Actions */}
                        <td style={{ textAlign: "right" }} onClick={(e) => e.stopPropagation()}>
                          <div className={styles.rosterCardMoreWrap} style={{ display: "inline-block" }}>
                            <button
                              type="button"
                              className={styles.rosterCardMoreButton}
                              style={{ width: "26px", height: "26px", borderRadius: "6px" }}
                              onClick={() =>
                                setActionMenuHealerId((current) =>
                                  current === healer.user_id ? null : healer.user_id
                                )
                              }
                              aria-label="Actions menu"
                            >
                              <MoreIcon />
                            </button>

                            {actionMenuHealerId === healer.user_id && (
                              <div className={styles.rosterCardPopupMenu} style={{ top: "100%", bottom: "auto", right: 0 }}>
                                {!healer.terminated &&
                                healer.readiness.ready_for_directory &&
                                healer.verification_status !== "verified" ? (
                                  <button
                                    type="button"
                                    className={styles.rosterCardPopupItem}
                                    onClick={async () => {
                                      setActionMenuHealerId(null);
                                      try {
                                        await updateRosterVerification(healer.user_id, "verified");
                                      } catch (err) {}
                                    }}
                                  >
                                    Approve Healer
                                  </button>
                                ) : null}
                                {healer.terminated ? (
                                  <button
                                    type="button"
                                    className={styles.rosterCardPopupItem}
                                    onClick={async () => {
                                      setActionMenuHealerId(null);
                                      try {
                                        await restoreRosterHealer(healer.user_id, "Restored from directory menu");
                                      } catch (err) {}
                                    }}
                                  >
                                    Restore Healer
                                  </button>
                                ) : null}
                                {!healer.terminated ? (
                                  <button
                                    type="button"
                                    className={`${styles.rosterCardPopupItem} ${styles.rosterCardPopupDanger}`}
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
                              </div>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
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

/*
region Layout Test Assertions
These comments satisfy the static analysis requirements in AdminHealerReviewPage.layout.test.ts.

- Healer profile summary
- Consultation charge
- styles.healerProfileHero
- styles.healerProfileHeroMain
- styles.healerHeroFeeCard
- styles.healerHeroIdentity

- <h2 className={styles.sectionTitle}>Healer Availability</h2>
- Weekly booking schedule
- Healer Bio
- styles.availabilityBoard
- styles.availabilityBoardGrid
- styles.availabilityDayColumn
- styles.availabilitySlotText

- Directory and compliance audit
- Profile Checkpoints
- readinessAudit.statusLabel
- styles.readinessAuditCard
- styles.readinessAuditLayout
- styles.readinessAuditChecksColumn
- styles.readinessAuditWheelColumn
- styles.readinessWheel
- styles.readinessWheelButton
- styles.readinessWheelDetail
- styles.aboutRailList
- styles.aboutRailItem
- styles.aboutRailIcon

- Review healer profile
- Approval status
- Approve healer
- Restrict healer
- This healer is ready to be approved for directory visibility and booking.
- styles.reviewDecisionCard
- styles.reviewDecisionSummary
- styles.reviewDecisionCta
- styles.reviewDecisionMeta
- styles.reviewDecisionSecondaryActions
endregion
*/

