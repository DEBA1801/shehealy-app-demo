"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  useCallback,
  useDeferredValue,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { createPortal } from "react-dom";

import { DoctorPortalLoadingState } from "@/src/features/doctor/components/DoctorPortalStates";
import styles from "@/src/features/doctor/components/DoctorAppointmentsPage.module.css";
import {
  getDoctorAppointmentQuickActions,
  getDoctorAppointmentStatusPresentation,
  type DoctorAppointmentStatusValue,
  type DoctorAppointmentStatusVariant,
} from "@/src/features/doctor/lib/doctorAppointmentStatus";
import { hasInitialAppointmentsData } from "@/src/features/doctor/lib/doctorPortalInitialState";
import type {
  DoctorConsultationDetail,
  DoctorAppointmentsIndexResponse,
  DoctorDashboardScheduleAppointment,
} from "@/src/features/doctor/lib/doctorPortal";
import PhotoInitialsAvatar from "@/src/shared/components/PhotoInitialsAvatar";
import { clientAuthedFetchJson } from "@/src/shared/lib/clientSession";

type AppointmentTabId =
  | "all"
  | "upcoming"
  | "today"
  | "past"
  | "completed"
  | "cancelled";
type ConsultationModeFilter =
  | "all"
  | DoctorDashboardScheduleAppointment["consultation_mode"];

type DoctorAppointmentsPageProps = {
  initialAppointmentsData?: DoctorAppointmentsIndexResponse | null;
};

const APPOINTMENT_TABS: Array<{ id: AppointmentTabId; label: string }> = [
  { id: "today", label: "Today" },
  { id: "upcoming", label: "Upcoming" },
  { id: "completed", label: "Completed" },
  { id: "cancelled", label: "Cancelled" },
  { id: "past", label: "Past" },
  { id: "all", label: "All Appointments" },
];
const ACTION_MENU_WIDTH = 256;
const ACTION_MENU_ESTIMATED_HEIGHT = 290;
const ACTION_MENU_GAP = 10;
const ACTION_MENU_VIEWPORT_PADDING = 16;

type ActionMenuPosition = {
  top: number;
  left: number;
};

function getTimestampMs(value: string | null | undefined): number {
  if (!value) {
    return Number.NaN;
  }

  return new Date(value).getTime();
}

function isSameLocalDay(value: string, reference = new Date()): boolean {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return false;
  }

  return (
    date.getFullYear() === reference.getFullYear() &&
    date.getMonth() === reference.getMonth() &&
    date.getDate() === reference.getDate()
  );
}

function getAppointmentScheduleCutoffMs(
  appointment: Pick<DoctorDashboardScheduleAppointment, "starts_at" | "ends_at">,
): number {
  const endsAt = getTimestampMs(appointment.ends_at);

  if (Number.isFinite(endsAt)) {
    return endsAt;
  }

  return getTimestampMs(appointment.starts_at);
}

function formatDateLabel(value: string): string {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "Date pending";
  }

  return new Intl.DateTimeFormat("en-IN", {
    year: "numeric",
    month: "short",
    day: "numeric",
  }).format(date);
}

function formatTimeLabel(value: string): string {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "Time pending";
  }

  return new Intl.DateTimeFormat("en-IN", {
    hour: "numeric",
    minute: "2-digit",
  }).format(date);
}

function formatDurationLabel(durationMinutes: number | null): string {
  if (durationMinutes === null || durationMinutes <= 0) {
    return "Pending";
  }

  return `${durationMinutes} min`;
}

function formatModeLabel(
  mode: DoctorDashboardScheduleAppointment["consultation_mode"],
): string {
  switch (mode) {
    case "voice":
      return "Voice";
    case "video":
      return "Video";
    case "chat":
      return "Chat";
    case "in_person":
      return "In person";
    default:
      return mode;
  }
}

function getPatientInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean).slice(0, 2);

  if (parts.length === 0) {
    return "SH";
  }

  return parts.map((part) => part[0]?.toUpperCase() ?? "").join("");
}

function getStatusClassName(variant: DoctorAppointmentStatusVariant): string {
  switch (variant) {
    case "pending":
      return styles.statusPending;
    case "confirmed":
      return styles.statusConfirmed;
    case "in_progress":
      return styles.statusInProgress;
    case "completed":
      return styles.statusCompleted;
    case "cancelled":
    default:
      return styles.statusCancelled;
  }
}

function getAppointmentStatusDisplay(
  appointment: DoctorDashboardScheduleAppointment,
): {
  label: string;
  description: string;
  className: string;
} {
  const presentation = getDoctorAppointmentStatusPresentation({
    status: appointment.status as DoctorAppointmentStatusValue,
    startsAt: appointment.starts_at,
    endsAt: appointment.ends_at,
  });

  return {
    label: presentation.label,
    description: presentation.description,
    className: getStatusClassName(presentation.variant),
  };
}

function getPaymentBadgeClassName(
  tone: NonNullable<
    DoctorDashboardScheduleAppointment["payment_badge"]
  >["tone"],
): string {
  switch (tone) {
    case "success":
      return styles.paymentBadgeSuccess;
    case "pending":
      return styles.paymentBadgePending;
    case "danger":
      return styles.paymentBadgeDanger;
    case "muted":
    default:
      return styles.paymentBadgeMuted;
  }
}

function matchesAppointmentTab(
  appointment: DoctorDashboardScheduleAppointment,
  tabId: AppointmentTabId,
): boolean {
  switch (tabId) {
    case "upcoming":
      return (
        appointment.status !== "completed" &&
        appointment.status !== "cancelled" &&
        appointment.status !== "no_show" &&
        getAppointmentScheduleCutoffMs(appointment) >= Date.now()
      );
    case "today":
      return isSameLocalDay(appointment.starts_at);
    case "past":
      return getAppointmentScheduleCutoffMs(appointment) < Date.now();
    case "completed":
      return appointment.status === "completed";
    case "cancelled":
      return (
        appointment.status === "cancelled" || appointment.status === "no_show"
      );
    case "all":
    default:
      return true;
  }
}

function sortVisibleAppointments(
  appointments: DoctorDashboardScheduleAppointment[],
  tabId: AppointmentTabId,
): DoctorDashboardScheduleAppointment[] {
  const now = Date.now();

  return [...appointments].sort((left, right) => {
    const leftStartsAt = getTimestampMs(left.starts_at);
    const rightStartsAt = getTimestampMs(right.starts_at);

    if (tabId === "completed" || tabId === "cancelled" || tabId === "past") {
      return rightStartsAt - leftStartsAt;
    }

    if (tabId === "all") {
      const leftIsFuture = leftStartsAt >= now;
      const rightIsFuture = rightStartsAt >= now;

      if (leftIsFuture !== rightIsFuture) {
        return leftIsFuture ? -1 : 1;
      }

      return leftIsFuture
        ? leftStartsAt - rightStartsAt
        : rightStartsAt - leftStartsAt;
    }

    return leftStartsAt - rightStartsAt;
  });
}

function getPanelCopy(tabId: AppointmentTabId): {
  title: string;
  body: string;
} {
  switch (tabId) {
    case "upcoming":
      return {
        title: "Upcoming appointments",
        body: "Track consultations that are still ahead or currently in progress today.",
      };
    case "today":
      return {
        title: "Today's appointments",
        body: "Focus on the consultations that need your attention today.",
      };
    case "past":
      return {
        title: "Past appointments",
        body: "Review consultations that have already taken place or moved behind the current time.",
      };
    case "completed":
      return {
        title: "Completed appointments",
        body: "Review finished consultations and keep documentation easy to revisit.",
      };
    case "cancelled":
      return {
        title: "Cancelled appointments",
        body: "Keep an eye on cancelled or no-show visits across the clinic schedule.",
      };
    case "all":
    default:
      return {
        title: "All appointments",
        body: "View and manage every scheduled consultation from one focused workspace.",
      };
  }
}

function getEmptyStateCopy(tabId: AppointmentTabId): {
  title: string;
  body: string;
} {
  switch (tabId) {
    case "upcoming":
      return {
        title: "No upcoming appointments",
        body: "Consultations that have not passed their scheduled end time will show up here once they are booked.",
      };
    case "today":
      return {
        title: "Nothing scheduled for today",
        body: "Today’s consultations will appear here as soon as they are confirmed or requested.",
      };
    case "past":
      return {
        title: "No past appointments yet",
        body: "Once appointments move behind the current time, they will collect here for reference.",
      };
    case "completed":
      return {
        title: "No completed appointments yet",
        body: "Completed consultations will populate this view as visits are wrapped up.",
      };
    case "cancelled":
      return {
        title: "No cancelled appointments",
        body: "Cancelled and no-show visits will surface here if anything changes.",
      };
    case "all":
    default:
      return {
        title: "No appointments yet",
        body: "Once consultations are booked, they will collect here for quick review.",
      };
  }
}

function escapeCsvValue(value: string): string {
  if (value.includes(",") || value.includes('"') || value.includes("\n")) {
    return `"${value.replace(/"/g, '""')}"`;
  }

  return value;
}

export default function DoctorAppointmentsPage({
  initialAppointmentsData = null,
}: DoctorAppointmentsPageProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [loading, setLoading] = useState(
    !hasInitialAppointmentsData(initialAppointmentsData),
  );
  const [error, setError] = useState<string | null>(null);
  const [actionNotice, setActionNotice] = useState<string | null>(null);
  const [appointmentsData, setAppointmentsData] =
    useState<DoctorAppointmentsIndexResponse | null>(initialAppointmentsData);
  const [activeTab, setActiveTab] = useState<AppointmentTabId>("upcoming");
  const [searchTerm, setSearchTerm] = useState("");
  const [filterOpen, setFilterOpen] = useState(false);
  const [modeFilter, setModeFilter] = useState<ConsultationModeFilter>("all");
  const [typeFilter, setTypeFilter] = useState("all");
  const [openActionMenuId, setOpenActionMenuId] = useState<string | null>(null);
  const [actionMenuPosition, setActionMenuPosition] =
    useState<ActionMenuPosition | null>(null);
  const [pendingActionId, setPendingActionId] = useState<string | null>(null);
  const actionMenuTriggerRef = useRef<HTMLDivElement | null>(null);
  const actionMenuPopupRef = useRef<HTMLDivElement | null>(null);
  const deferredSearchTerm = useDeferredValue(searchTerm.trim().toLowerCase());
  const successNotice = searchParams.get("notice") === "rescheduled";

  const updateActionMenuPosition = useCallback(() => {
    const trigger = actionMenuTriggerRef.current;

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

  const fetchAppointmentsData = useCallback(
    () =>
      clientAuthedFetchJson<DoctorAppointmentsIndexResponse>(
        "/api/doctor/appointments",
        {
          cache: "no-store",
          onMissingSession: () => {
            window.location.href =
              "/auth?type=doctor&next=%2Fdoctor%2Fappointments";
          },
          defaultErrorMessage: "Failed to load the doctor appointments page.",
        },
      ),
    [],
  );

  useEffect(() => {
    if (hasInitialAppointmentsData(initialAppointmentsData)) {
      return;
    }

    let active = true;

    async function loadAppointmentsPage() {
      setLoading(true);
      setError(null);

      try {
        const data = await fetchAppointmentsData();

        if (!active) {
          return;
        }

        setAppointmentsData(data);
      } catch (caughtError) {
        if (!active) {
          return;
        }

        setError(
          caughtError instanceof Error
            ? caughtError.message
            : "Something went wrong while loading the doctor appointments page.",
        );
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    void loadAppointmentsPage();

    return () => {
      active = false;
    };
  }, [fetchAppointmentsData, initialAppointmentsData]);

  useEffect(() => {
    if (!successNotice) {
      return;
    }

    let active = true;

    async function refreshAfterReschedule() {
      try {
        const data = await fetchAppointmentsData();

        if (!active) {
          return;
        }

        setAppointmentsData(data);
      } catch (caughtError) {
        if (!active) {
          return;
        }

        setError(
          caughtError instanceof Error
            ? caughtError.message
            : "Something went wrong while refreshing the rescheduled appointment.",
        );
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    void refreshAfterReschedule();

    return () => {
      active = false;
    };
  }, [fetchAppointmentsData, successNotice]);

  useEffect(() => {
    const requestedTab = searchParams.get("tab");

    if (
      requestedTab === "all" ||
      requestedTab === "upcoming" ||
      requestedTab === "today" ||
      requestedTab === "past" ||
      requestedTab === "completed" ||
      requestedTab === "cancelled"
    ) {
      setActiveTab(requestedTab);
    }
  }, [searchParams]);

  useEffect(() => {
    function handlePointerDown(event: MouseEvent) {
      if (!actionMenuTriggerRef.current && !actionMenuPopupRef.current) {
        return;
      }

      const target = event.target as Node;

      if (
        !actionMenuTriggerRef.current?.contains(target) &&
        !actionMenuPopupRef.current?.contains(target)
      ) {
        setOpenActionMenuId(null);
      }
    }

    function handleEscape(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setOpenActionMenuId(null);
      }
    }

    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("keydown", handleEscape);

    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("keydown", handleEscape);
    };
  }, []);

  useLayoutEffect(() => {
    if (!openActionMenuId) {
      setActionMenuPosition(null);
      return;
    }

    updateActionMenuPosition();

    window.addEventListener("resize", updateActionMenuPosition);
    window.addEventListener("scroll", updateActionMenuPosition, true);

    return () => {
      window.removeEventListener("resize", updateActionMenuPosition);
      window.removeEventListener("scroll", updateActionMenuPosition, true);
    };
  }, [openActionMenuId, updateActionMenuPosition]);

  const doctorName = appointmentsData?.doctor_name ?? "Dr. SheHealy";
  const appointments = appointmentsData?.appointments ?? [];
  const modeOptions = Array.from(
    new Set(appointments.map((appointment) => appointment.consultation_mode)),
  );
  const typeOptions = Array.from(
    new Set(appointments.map((appointment) => appointment.appointment_type)),
  ).sort((left, right) => left.localeCompare(right));
  const visibleAppointments = sortVisibleAppointments(
    appointments.filter((appointment) => {
      const displayStatus = getAppointmentStatusDisplay(appointment);
      const matchesSearch =
        deferredSearchTerm.length === 0 ||
        appointment.patient_name.toLowerCase().includes(deferredSearchTerm) ||
        doctorName.toLowerCase().includes(deferredSearchTerm) ||
        appointment.appointment_type
          .toLowerCase()
          .includes(deferredSearchTerm) ||
        formatModeLabel(appointment.consultation_mode)
          .toLowerCase()
          .includes(deferredSearchTerm) ||
        displayStatus.label.toLowerCase().includes(deferredSearchTerm);

      const matchesMode =
        modeFilter === "all" || appointment.consultation_mode === modeFilter;
      const matchesType =
        typeFilter === "all" || appointment.appointment_type === typeFilter;

      return (
        matchesAppointmentTab(appointment, activeTab) &&
        matchesSearch &&
        matchesMode &&
        matchesType
      );
    }),
    activeTab,
  );
  const panelCopy = getPanelCopy(activeTab);
  const emptyStateCopy = getEmptyStateCopy(activeTab);
  const tabCounts = {
    all: appointments.filter((appointment) =>
      matchesAppointmentTab(appointment, "all"),
    ).length,
    upcoming: appointments.filter((appointment) =>
      matchesAppointmentTab(appointment, "upcoming"),
    ).length,
    today: appointments.filter((appointment) =>
      matchesAppointmentTab(appointment, "today"),
    ).length,
    past: appointments.filter((appointment) =>
      matchesAppointmentTab(appointment, "past"),
    ).length,
    completed: appointments.filter((appointment) =>
      matchesAppointmentTab(appointment, "completed"),
    ).length,
    cancelled: appointments.filter((appointment) =>
      matchesAppointmentTab(appointment, "cancelled"),
    ).length,
  } satisfies Record<AppointmentTabId, number>;

  function getTabCount(tabId: AppointmentTabId): number {
    return tabCounts[tabId];
  }

  function downloadVisibleAppointments(): void {
    if (visibleAppointments.length === 0) {
      return;
    }

    const rows = [
      [
        "Patient",
        "Doctor",
        "Date",
        "Time",
        "Status",
        "Type",
        "Mode",
        "Duration",
        "Link",
      ].join(","),
      ...visibleAppointments.map((appointment) => {
        const displayStatus = getAppointmentStatusDisplay(appointment);

        return [
          escapeCsvValue(appointment.patient_name),
          escapeCsvValue(doctorName),
          escapeCsvValue(formatDateLabel(appointment.starts_at)),
          escapeCsvValue(formatTimeLabel(appointment.starts_at)),
          escapeCsvValue(displayStatus.label),
          escapeCsvValue(appointment.appointment_type),
          escapeCsvValue(formatModeLabel(appointment.consultation_mode)),
          escapeCsvValue(formatDurationLabel(appointment.duration_minutes)),
          escapeCsvValue(appointment.href),
        ].join(",");
      }),
    ];

    const blob = new Blob([rows.join("\n")], {
      type: "text/csv;charset=utf-8;",
    });
    const downloadUrl = window.URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = downloadUrl;
    link.download = `doctor-appointments-${activeTab}.csv`;
    document.body.append(link);
    link.click();
    link.remove();
    window.URL.revokeObjectURL(downloadUrl);
  }

  function dismissSuccessNotice(): void {
    const params = new URLSearchParams(searchParams.toString());
    params.delete("notice");
    const nextUrl =
      params.size > 0 ? `${pathname}?${params.toString()}` : pathname;
    router.replace(nextUrl);
  }

  async function updateAppointmentStatus(params: {
    appointmentId: string;
    actionId: string;
    nextStatus: DoctorAppointmentStatusValue;
    successMessage: string;
    confirmationMessage?: string;
  }): Promise<void> {
    if (
      params.confirmationMessage &&
      !window.confirm(params.confirmationMessage)
    ) {
      return;
    }

    setPendingActionId(`${params.appointmentId}:${params.actionId}`);
    setError(null);
    setActionNotice(null);

    try {
      const updatedDetail =
        await clientAuthedFetchJson<DoctorConsultationDetail>(
          `/api/doctor/appointments/${params.appointmentId}`,
          {
            method: "PATCH",
            headers: {
              "Content-Type": "application/json",
            },
            onMissingSession: () => {
              window.location.href =
                "/auth?type=doctor&next=%2Fdoctor%2Fappointments";
            },
            defaultErrorMessage: "Failed to update appointment status.",
            body: JSON.stringify({
              status: params.nextStatus,
            }),
          },
        );

      setAppointmentsData((current) => {
        if (!current) {
          return current;
        }

        return {
          ...current,
          appointments: current.appointments.map((appointment) =>
            appointment.id === params.appointmentId
              ? {
                  ...appointment,
                  status: updatedDetail.appointment.status,
                  can_reschedule: updatedDetail.appointment.can_reschedule,
                }
              : appointment,
          ),
        };
      });
      setActionNotice(params.successMessage);
      setOpenActionMenuId(null);
    } catch (caughtError) {
      setError(
        caughtError instanceof Error
          ? caughtError.message
          : "Something went wrong while updating the appointment.",
      );
    } finally {
      setPendingActionId(null);
    }
  }

  return (
    <main className={styles.page}>
      <section className={styles.hero}>
        <div className={styles.heroCopy}>
          <h1 className={styles.title}>Appointments</h1>
          <p className={styles.subtitle}>
            Manage your clinic&apos;s appointments and schedules.
          </p>
        </div>
      </section>

      {successNotice ? (
        <section className={styles.successNotice} aria-live="polite">
          <div>
            <h2 className={styles.successNoticeTitle}>
              Appointment rescheduled
            </h2>
            <p className={styles.successNoticeBody}>
              The appointment was updated successfully and the schedule is now
              refreshed.
            </p>
          </div>
          <button
            type="button"
            className={styles.successNoticeDismiss}
            onClick={dismissSuccessNotice}
            aria-label="Dismiss success notice"
          >
            <svg viewBox="0 0 20 20" focusable="false">
              <path d="m5 5 10 10M15 5 5 15" />
            </svg>
          </button>
        </section>
      ) : null}

      {actionNotice ? (
        <section className={styles.successNotice} aria-live="polite">
          <div>
            <h2 className={styles.successNoticeTitle}>Appointment updated</h2>
            <p className={styles.successNoticeBody}>{actionNotice}</p>
          </div>
          <button
            type="button"
            className={styles.successNoticeDismiss}
            onClick={() => setActionNotice(null)}
            aria-label="Dismiss appointment update notice"
          >
            <svg viewBox="0 0 20 20" focusable="false">
              <path d="m5 5 10 10M15 5 5 15" />
            </svg>
          </button>
        </section>
      ) : null}

      <section className={styles.tabRail} aria-label="Appointment views">
        {APPOINTMENT_TABS.map((tab) => (
          <button
            key={tab.id}
            type="button"
            className={`${styles.tabButton} ${activeTab === tab.id ? styles.tabButtonActive : ""}`.trim()}
            onClick={() => setActiveTab(tab.id)}
          >
            <span>{tab.label}</span>
            <span className={styles.tabCount}>{getTabCount(tab.id)}</span>
          </button>
        ))}
      </section>

      {loading ? (
        <DoctorPortalLoadingState
          title="Loading appointments"
          body="Pulling together the latest doctor appointments and schedule views."
        />
      ) : null}

      {!loading && error ? (
        <section className={styles.errorCard}>
          <h2 className={styles.panelTitle}>Appointments unavailable</h2>
          <p className={styles.panelBody}>{error}</p>
        </section>
      ) : null}

      {!loading && !error ? (
        <section className={styles.panel}>
          <div className={styles.panelHeader}>
            <div className={styles.panelTitleBlock}>
              <h2 className={styles.panelTitle}>{panelCopy.title}</h2>
              <p className={styles.panelBody}>{panelCopy.body}</p>
            </div>

            <div className={styles.panelControls}>
              <label className={styles.searchField}>
                <span className={styles.searchIcon} aria-hidden="true">
                  <svg viewBox="0 0 20 20" focusable="false">
                    <circle cx="8.5" cy="8.5" r="5.75" />
                    <path d="m13 13 4.25 4.25" />
                  </svg>
                </span>
                <input
                  className={styles.searchInput}
                  type="search"
                  value={searchTerm}
                  onChange={(event) => setSearchTerm(event.target.value)}
                  placeholder="Search appointments..."
                  aria-label="Search appointments"
                />
              </label>

              <button
                type="button"
                className={`${styles.iconButton} ${filterOpen ? styles.iconButtonActive : ""}`.trim()}
                onClick={() => setFilterOpen((current) => !current)}
                aria-pressed={filterOpen}
                aria-label="Toggle appointment filters"
              >
                <svg viewBox="0 0 20 20" focusable="false">
                  <path d="M3.5 4.5h13l-4.75 5.5v4.25l-3.5 1.75V10L3.5 4.5Z" />
                </svg>
              </button>

              <button
                type="button"
                className={styles.iconButton}
                onClick={downloadVisibleAppointments}
                aria-label="Export visible appointments"
                disabled={visibleAppointments.length === 0}
              >
                <svg viewBox="0 0 20 20" focusable="false">
                  <path d="M10 3.5v8.75M6.75 9.75 10 13l3.25-3.25" />
                  <path d="M4 15.5h12" />
                </svg>
              </button>
            </div>
          </div>

          {filterOpen ? (
            <div className={styles.filterTray}>
              <label className={styles.filterField}>
                <span className={styles.filterLabel}>Consultation mode</span>
                <select
                  className={styles.filterSelect}
                  value={modeFilter}
                  onChange={(event) =>
                    setModeFilter(event.target.value as ConsultationModeFilter)
                  }
                >
                  <option value="all">All modes</option>
                  {modeOptions.map((mode) => (
                    <option key={mode} value={mode}>
                      {formatModeLabel(mode)}
                    </option>
                  ))}
                </select>
              </label>

              <label className={styles.filterField}>
                <span className={styles.filterLabel}>Appointment type</span>
                <select
                  className={styles.filterSelect}
                  value={typeFilter}
                  onChange={(event) => setTypeFilter(event.target.value)}
                >
                  <option value="all">All types</option>
                  {typeOptions.map((type) => (
                    <option key={type} value={type}>
                      {type}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          ) : null}

          <div className={styles.panelMetaRow}>
            <p className={styles.resultCount}>
              Showing {visibleAppointments.length} appointment
              {visibleAppointments.length === 1 ? "" : "s"}
            </p>
            <p className={styles.doctorMeta}>{doctorName}</p>
          </div>

          {visibleAppointments.length > 0 ? (
            <div className={styles.tableWrap}>
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th>Patient</th>
                    <th>Doctor</th>
                    <th>Date &amp; Time</th>
                    <th>Status</th>
                    <th>Type</th>
                    <th>Payment</th>
                    <th>Duration</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {visibleAppointments.map((appointment) => {
                    const displayStatus =
                      getAppointmentStatusDisplay(appointment);
                    const appointmentQuickActions =
                      getDoctorAppointmentQuickActions({
                        status:
                          appointment.status as DoctorAppointmentStatusValue,
                        startsAt: appointment.starts_at,
                        endsAt: appointment.ends_at,
                        canReschedule: appointment.can_reschedule,
                      });
                    const actionMenuOpen = openActionMenuId === appointment.id;
                    const appointmentActionBusy =
                      pendingActionId !== null &&
                      pendingActionId.startsWith(`${appointment.id}:`);
                    const inlineConfirmAction = appointmentQuickActions.find(
                      (action) => action.id === "confirm",
                    );

                    return (
                      <tr
                        key={appointment.id}
                        className={styles.clickableRow}
                        onClick={(event) => {
                          const target = event.target as HTMLElement;
                          if (
                            !target.closest(`.${styles.rowActions}`) &&
                            !target.closest("button")
                          ) {
                            router.push(appointment.href);
                          }
                        }}
                      >
                        <td>
                          <div className={styles.identityCell}>
                            <PhotoInitialsAvatar
                              src={appointment.patient_photo_url}
                              initials={getPatientInitials(
                                appointment.patient_name,
                              )}
                              className={styles.avatar}
                              imageClassName={styles.avatarImage}
                            />
                            <div>
                              <p className={styles.cellTitle}>
                                {appointment.patient_name}
                              </p>
                              <p className={styles.cellMeta}>
                                {formatModeLabel(appointment.consultation_mode)}
                              </p>
                            </div>
                          </div>
                        </td>
                        <td>
                          <p className={styles.cellTitle}>{doctorName}</p>
                        </td>
                        <td>
                          <p className={styles.cellTitle}>
                            {formatDateLabel(appointment.starts_at)}
                          </p>
                          <p className={styles.cellMeta}>
                            {formatTimeLabel(appointment.starts_at)}
                          </p>
                        </td>
                        <td>
                          <span
                            className={`${styles.statusBadge} ${displayStatus.className}`.trim()}
                            title={displayStatus.description}
                          >
                            {displayStatus.label}
                          </span>
                        </td>
                        <td>
                          <span className={styles.typeBadge}>
                            {appointment.appointment_type}
                          </span>
                        </td>
                        <td>
                          {appointment.payment_badge ? (
                            <span
                              className={`${styles.paymentBadge} ${getPaymentBadgeClassName(appointment.payment_badge.tone)}`.trim()}
                            >
                              {appointment.payment_badge.label}
                            </span>
                          ) : null}
                        </td>
                        <td>
                          <p className={styles.cellTitle}>
                            {formatDurationLabel(appointment.duration_minutes)}
                          </p>
                        </td>
                        <td>
                          <div className={styles.rowActions}>
                            {inlineConfirmAction ? (
                              <button
                                type="button"
                                className={styles.quickActionButton}
                                disabled={appointmentActionBusy}
                                onClick={() =>
                                  void updateAppointmentStatus({
                                    appointmentId: appointment.id,
                                    actionId: inlineConfirmAction.id,
                                    nextStatus:
                                      (inlineConfirmAction.nextStatus ??
                                        appointment.status) as DoctorAppointmentStatusValue,
                                    successMessage: "Appointment confirmed.",
                                  })
                                }
                              >
                                {appointmentActionBusy
                                  ? "Updating..."
                                  : "Confirm"}
                              </button>
                            ) : null}
                            <div
                              className={styles.actionMenuWrap}
                              ref={actionMenuOpen ? actionMenuTriggerRef : null}
                            >
                              <button
                                type="button"
                                className={styles.actionButton}
                                aria-label={`Open actions for ${appointment.patient_name}`}
                                aria-expanded={actionMenuOpen}
                                onClick={() =>
                                  setOpenActionMenuId((current) =>
                                    current === appointment.id
                                      ? null
                                      : appointment.id,
                                  )
                                }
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

                              {actionMenuOpen
                                ? createPortal(
                                    <div
                                      ref={actionMenuPopupRef}
                                      className={styles.actionMenu}
                                      role="menu"
                                      aria-label="Appointment actions"
                                      style={{
                                        top: actionMenuPosition?.top ?? 0,
                                        left: actionMenuPosition?.left ?? 0,
                                        visibility: actionMenuPosition
                                          ? "visible"
                                          : "hidden",
                                      }}
                                    >
                                      <p className={styles.actionMenuTitle}>
                                        Actions
                                      </p>

                                      <Link
                                        href={appointment.href}
                                        className={styles.actionMenuItem}
                                        onClick={() =>
                                          setOpenActionMenuId(null)
                                        }
                                      >
                                        View details
                                      </Link>

                                      {appointmentQuickActions.some(
                                        (action) => action.id === "open_notes",
                                      ) ? (
                                        <Link
                                          href={`${appointment.href}?mode=edit`}
                                          className={styles.actionMenuItem}
                                          onClick={() =>
                                            setOpenActionMenuId(null)
                                          }
                                        >
                                          Open consultation notes
                                        </Link>
                                      ) : null}

                                      {appointmentQuickActions.some(
                                        (action) => action.id === "reschedule",
                                      ) ? (
                                        <Link
                                          href={`/doctor/appointments/${appointment.id}/reschedule`}
                                          className={styles.actionMenuItem}
                                          onClick={() =>
                                            setOpenActionMenuId(null)
                                          }
                                        >
                                          Reschedule
                                        </Link>
                                      ) : null}

                                      {appointmentQuickActions
                                        .filter(
                                          (action) =>
                                            action.id === "cancel" ||
                                            action.id === "mark_unattended",
                                        )
                                        .map((action) => (
                                          <button
                                            key={action.id}
                                            type="button"
                                            className={`${styles.actionMenuItem} ${styles.actionMenuDestructive}`.trim()}
                                            disabled={appointmentActionBusy}
                                            onClick={() =>
                                              void updateAppointmentStatus({
                                                appointmentId: appointment.id,
                                                actionId: action.id,
                                                nextStatus:
                                                  (action.nextStatus ??
                                                    appointment.status) as DoctorAppointmentStatusValue,
                                                successMessage:
                                                  action.id === "cancel"
                                                    ? "Appointment cancelled."
                                                    : "Appointment marked as unattended.",
                                                confirmationMessage:
                                                  action.id === "cancel"
                                                    ? "Cancel this appointment?"
                                                    : "Mark this appointment as unattended?",
                                              })
                                            }
                                          >
                                            {action.label}
                                          </button>
                                        ))}
                                    </div>,
                                    document.body,
                                  )
                                : null}
                            </div>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : (
            <div className={styles.emptyState}>
              <h3 className={styles.emptyTitle}>{emptyStateCopy.title}</h3>
              <p className={styles.emptyBody}>{emptyStateCopy.body}</p>
            </div>
          )}
        </section>
      ) : null}
    </main>
  );
}
