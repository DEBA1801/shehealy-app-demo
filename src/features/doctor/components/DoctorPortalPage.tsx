"use client";

import Link from "next/link";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";

import { DoctorPortalLoadingState } from "@/src/features/doctor/components/DoctorPortalStates";
import ProfilePhoto from "@/src/shared/components/ProfilePhoto";
import styles from "@/src/features/doctor/components/DoctorPortalPage.module.css";
import {
  getDoctorAppointmentQuickActions,
  getDoctorAppointmentStatusPresentation,
  type DoctorAppointmentStatusValue,
  type DoctorAppointmentStatusVariant,
} from "@/src/features/doctor/lib/doctorAppointmentStatus";
import type {
  DoctorDashboardData,
  DoctorDashboardScheduleAppointment,
} from "@/src/features/doctor/lib/doctorPortal";
import {
  clientAuthedFetchJson,
  getClientSession,
} from "@/src/shared/lib/clientSession";
import { formatDoctorDisplayName } from "@/src/shared/lib/doctorName";

type OverviewTabId = "schedule" | "patients";

type DoctorMeResponse =
  | {
      authenticated: true;
      user: {
        id: string;
        email: string | null;
        full_name: string | null;
      };
      profile_complete: boolean;
      profile: {
        slug: string;
        photo_path: string | null;
        photo_url: string | null;
        license_number: string;
        years_experience: number;
        bio: string;
        languages: string[];
        consultation_modes: string[];
        verification_status: string;
        is_accepting_patients: boolean;
        fee_amount: number | null;
        fee_currency: string | null;
        specializations: Array<{
          id: number;
          name: string;
          code: string;
          is_primary: boolean;
        }>;
      } | null;
      available_specializations: Array<{
        id: number;
        name: string;
        code: string;
      }>;
    }
  | {
      authenticated: false;
      error: string;
    };

function formatVerificationStatus(status: string): string {
  switch (status) {
    case "pending":
      return "Under review";
    case "verified":
      return "Approved";
    case "rejected":
      return "Needs changes";
    default:
      return status.replace(/_/g, " ");
  }
}

function getVerificationStatusClassName(status: string): string {
  switch (status) {
    case "pending":
      return styles.statusPending;
    case "verified":
      return styles.statusApproved;
    case "rejected":
      return styles.statusNeedsChanges;
    default:
      return "";
  }
}

function renderVerificationStatusIcon(status: string): ReactNode {
  switch (status) {
    case "verified":
      return (
        <svg viewBox="0 0 20 20" aria-hidden="true" focusable="false">
          <circle cx="10" cy="10" r="8" fill="currentColor" opacity="0.14" />
          <path
            d="M6.4 10.2 8.9 12.7 13.8 7.8"
            fill="none"
            stroke="currentColor"
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth="1.8"
          />
        </svg>
      );
    case "pending":
      return (
        <svg viewBox="0 0 20 20" aria-hidden="true" focusable="false">
          <circle
            cx="10"
            cy="10"
            r="7.2"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
          />
          <path
            d="M10 6.2v4.1l2.7 1.6"
            fill="none"
            stroke="currentColor"
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth="1.8"
          />
        </svg>
      );
    case "rejected":
      return (
        <svg viewBox="0 0 20 20" aria-hidden="true" focusable="false">
          <path
            d="M10 3.3 17 15.7H3L10 3.3Z"
            fill="none"
            stroke="currentColor"
            strokeLinejoin="round"
            strokeWidth="1.8"
          />
          <path
            d="M10 7.4v3.9M10 13.9h.01"
            fill="none"
            stroke="currentColor"
            strokeLinecap="round"
            strokeWidth="1.8"
          />
        </svg>
      );
    default:
      return null;
  }
}

function renderDashboardMetricIcon(
  kind: "consultations" | "notes" | "patients" | "followUps",
): ReactNode {
  switch (kind) {
    case "consultations":
      return (
        <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
          <rect
            x="4"
            y="5"
            width="16"
            height="15"
            rx="3"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
          />
          <path
            d="M8 3.5V7M16 3.5V7M4 10h16"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
          />
          <path
            d="M10.2 13.2H14.8M12.5 10.9V15.5"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
          />
        </svg>
      );
    case "notes":
      return (
        <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
          <path
            d="M7 4.5h7l4 4v11a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-13a2 2 0 0 1 2-2Z"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
          <path
            d="M14 4.5v4h4M9 13h6M9 16.5h4"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );
    case "patients":
      return (
        <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
          <circle
            cx="9"
            cy="9"
            r="3"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
          />
          <circle
            cx="17"
            cy="10.5"
            r="2.4"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
          />
          <path
            d="M4.5 19c.5-3 2.7-4.8 6-4.8s5.5 1.8 6 4.8"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
          />
          <path
            d="M15 18.8c.3-1.9 1.7-3.2 4-3.2 1.8 0 3.2.8 4 2.7"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
          />
        </svg>
      );
    case "followUps":
      return (
        <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
          <rect
            x="5"
            y="4"
            width="14"
            height="16"
            rx="3"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
          />
          <path
            d="M9 9h6M9 13h6M9 17h3.5"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
          />
          <path
            d="M8.5 2.8v2.4M15.5 2.8v2.4"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
          />
        </svg>
      );
    default:
      return null;
  }
}

function formatScheduleTime(value: string): string {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "Time pending";
  }

  return new Intl.DateTimeFormat("en-IN", {
    hour: "numeric",
    minute: "2-digit",
  }).format(date);
}

function formatScheduleDateTime(value: string): string {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "Date pending";
  }

  return new Intl.DateTimeFormat("en-IN", {
    weekday: "long",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(date);
}

function formatDurationLabel(durationMinutes: number | null): string {
  if (durationMinutes === null || durationMinutes <= 0) {
    return "Duration pending";
  }

  return `${durationMinutes} min`;
}

function getAppointmentStatusVariantClassName(
  variant: DoctorAppointmentStatusVariant,
): string {
  switch (variant) {
    case "pending":
      return styles.scheduleStatusPending;
    case "confirmed":
      return styles.scheduleStatusConfirmed;
    case "in_progress":
      return styles.scheduleStatusNeutral;
    case "completed":
      return styles.scheduleStatusConfirmed;
    case "cancelled":
    default:
      return styles.scheduleStatusCancelled;
  }
}

function getAppointmentStatusPresentation(
  appointment: DoctorDashboardScheduleAppointment,
): {
  label: string;
  className: string;
} {
  const presentation = getDoctorAppointmentStatusPresentation({
    status: appointment.status as DoctorAppointmentStatusValue,
    startsAt: appointment.starts_at,
    endsAt: appointment.ends_at,
  });

  return {
    label: presentation.label,
    className: getAppointmentStatusVariantClassName(presentation.variant),
  };
}

function getAppointmentTypeClassName(type: string): string {
  switch (type.toLowerCase()) {
    case "urgent":
      return styles.scheduleTypeUrgent;
    case "follow-up":
      return styles.scheduleTypeFollowUp;
    case "new patient":
      return styles.scheduleTypeNewPatient;
    default:
      return styles.scheduleTypeConsultation;
  }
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

function getPatientInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean).slice(0, 2);

  if (parts.length === 0) {
    return "SH";
  }

  return parts.map((part) => part[0]?.toUpperCase() ?? "").join("");
}

function getAppointmentTimestamp(
  appointment: DoctorDashboardScheduleAppointment,
): number {
  const timestamp = Date.parse(appointment.starts_at);
  return Number.isNaN(timestamp) ? 0 : timestamp;
}

function getNextSevenDayPatientAppointments(
  appointments: DoctorDashboardScheduleAppointment[],
): DoctorDashboardScheduleAppointment[] {
  const rowsByPatient = new Map<string, DoctorDashboardScheduleAppointment>();

  for (const appointment of [...appointments].sort(
    (left, right) =>
      getAppointmentTimestamp(left) - getAppointmentTimestamp(right),
  )) {
    if (!rowsByPatient.has(appointment.patient_user_id)) {
      rowsByPatient.set(appointment.patient_user_id, appointment);
    }
  }

  return [...rowsByPatient.values()];
}

export default function DoctorPortalPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [dashboardLoading, setDashboardLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [actionNotice, setActionNotice] = useState<string | null>(null);
  const [doctor, setDoctor] = useState<Extract<
    DoctorMeResponse,
    { authenticated: true }
  > | null>(null);
  const [dashboard, setDashboard] = useState<DoctorDashboardData | null>(null);
  const [activeOverviewTab, setActiveOverviewTab] =
    useState<OverviewTabId>("schedule");
  const [selectedScheduleAppointmentId, setSelectedScheduleAppointmentId] =
    useState<string | null>(null);
  const [pendingActionId, setPendingActionId] = useState<string | null>(null);

  async function loadDoctorProfile() {
    setError(null);
    const session = await getClientSession();

    if (!session?.access_token) {
      router.replace("/auth?type=doctor&next=%2Fdoctor");
      return null;
    }

    const response = await fetch("/api/doctor/me?view=dashboard", {
      headers: {
        Authorization: `Bearer ${session.access_token}`,
      },
    });

    const data = (await response.json()) as DoctorMeResponse;

    if (!response.ok || !data.authenticated) {
      throw new Error(
        !response.ok && "error" in data
          ? data.error
          : "Failed to load doctor profile.",
      );
    }

    if (!data.profile_complete) {
      router.replace("/auth?type=doctor&next=%2Fdoctor");
      return null;
    }

    return { accessToken: session.access_token, doctorData: data };
  }

  async function loadDashboardMetrics(accessToken: string) {
    const dashboardResponse = await fetch("/api/doctor/dashboard", {
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    });

    const dashboardData = (await dashboardResponse.json()) as
      | DoctorDashboardData
      | { error: string };

    if (!dashboardResponse.ok || "error" in dashboardData) {
      throw new Error(
        "error" in dashboardData
          ? dashboardData.error
          : "Failed to load doctor dashboard.",
      );
    }

    return dashboardData;
  }

  useEffect(() => {
    let active = true;

    async function loadDoctorPortalPage() {
      try {
        // Load profile first (fast, cached)
        setLoading(true);
        const profileResult = await loadDoctorProfile();

        if (!active || !profileResult) {
          return;
        }

        setDoctor(profileResult.doctorData);
        setLoading(false);

        // Load dashboard metrics in background (may be stale initially)
        setDashboardLoading(true);
        try {
          const dashboardData = await loadDashboardMetrics(
            profileResult.accessToken,
          );
          if (active) {
            setDashboard(dashboardData);
          }
        } catch (metricsError) {
          if (active) {
            console.error("Failed to load dashboard metrics:", metricsError);
            // Don't set error here - metrics loading failure is not critical
          }
        } finally {
          if (active) {
            setDashboardLoading(false);
          }
        }
      } catch (caughtError) {
        if (!active) {
          return;
        }

        setError(
          caughtError instanceof Error
            ? caughtError.message
            : "Something went wrong while loading the doctor portal.",
        );
        setLoading(false);
      }
    }

    void loadDoctorPortalPage();

    return () => {
      active = false;
    };
  }, [router]);

  useEffect(() => {
    setSelectedScheduleAppointmentId((current) => {
      const appointments = dashboard?.today_schedule ?? [];

      if (appointments.length === 0) {
        return null;
      }

      if (
        current &&
        appointments.some((appointment) => appointment.id === current)
      ) {
        return current;
      }

      return appointments[0]?.id ?? null;
    });
  }, [dashboard]);

  const verificationStatusLabel = doctor?.profile
    ? formatVerificationStatus(doctor.profile.verification_status)
    : "";
  const verificationStatusClassName = doctor?.profile
    ? getVerificationStatusClassName(doctor.profile.verification_status)
    : "";
  const doctorDisplayName = formatDoctorDisplayName(
    doctor?.user.full_name,
    "Doctor",
  );

  const todaySummary = useMemo(() => {
    if (!dashboard) {
      return "Loading your appointments.";
    }

    return [
      `${dashboard.today_consultations_count} Appointment${dashboard.today_consultations_count === 1 ? "" : "s"}`,
      `${dashboard.follow_ups_due_count} follow-up${dashboard.follow_ups_due_count === 1 ? "" : "s"} due`,
      `${dashboard.high_attention_patients_count} needing review today`,
    ].join(" • ");
  }, [dashboard]);

  const greetingMetrics = useMemo(
    () => [
      {
        id: "consultations",
        title: "Appointments",
        signal:
          (dashboard?.pending_consultations_count ?? 0) > 0
            ? `${dashboard?.pending_consultations_count ?? 0} pending`
            : "on track",
        value: dashboard?.confirmed_appointments_count ?? 0,
        description: "Total confirmed patient appointments",
        actionLabel: "Open schedule",
        href: "/doctor/appointments",
        toneClassName: styles.dashboardMetricConsultations,
        signalClassName:
          (dashboard?.pending_consultations_count ?? 0) > 0
            ? styles.dashboardMetricSignalAlert
            : styles.dashboardMetricSignalSoft,
        icon: renderDashboardMetricIcon("consultations"),
      },
      {
        id: "notes",
        title: "Pending notes",
        signal:
          (dashboard?.notes_pending_count ?? 0) > 0
            ? `${dashboard?.notes_pending_count ?? 0} open`
            : "up to date",
        value: dashboard?.notes_pending_count ?? 0,
        description:
          "Recent visits (past 7 days) awaiting your structured notes",
        actionLabel: "Finish notes",
        href: "/doctor/appointments?tab=today",
        toneClassName: styles.dashboardMetricNotes,
        signalClassName:
          (dashboard?.notes_pending_count ?? 0) > 0
            ? styles.dashboardMetricSignalAlert
            : styles.dashboardMetricSignalSuccess,
        icon: renderDashboardMetricIcon("notes"),
      },
      {
        id: "patients",
        title: "Active patients",
        signal:
          (dashboard?.high_attention_patients_count ?? 0) > 0
            ? `${dashboard?.high_attention_patients_count ?? 0} need review`
            : "stable",
        value: dashboard?.assigned_patients_count ?? 0,
        description: "Patients currently active in your care workspace",
        actionLabel: "Patient roster",
        href: "/doctor/patients",
        toneClassName: styles.dashboardMetricPatients,
        signalClassName:
          (dashboard?.high_attention_patients_count ?? 0) > 0
            ? styles.dashboardMetricSignalWarm
            : styles.dashboardMetricSignalSoft,
        icon: renderDashboardMetricIcon("patients"),
      },
      {
        id: "follow-ups",
        title: "Follow-ups due",
        signal:
          (dashboard?.follow_ups_due_count ?? 0) > 0
            ? `${dashboard?.follow_ups_due_count ?? 0} task${(dashboard?.follow_ups_due_count ?? 0) === 1 ? "" : "s"} due`
            : `${dashboard?.availability_count ?? 0} slots open`,
        value: dashboard?.follow_up_patients_due_count ?? 0,
        description: "Patients who currently have overdue follow-up tasks",
        actionLabel: "Review follow-ups",
        href: "/doctor/patients?filter=due_follow_up&sort=follow_up_due",
        toneClassName: styles.dashboardMetricFollowUps,
        signalClassName:
          (dashboard?.follow_ups_due_count ?? 0) > 0
            ? styles.dashboardMetricSignalAlert
            : styles.dashboardMetricSignalRose,
        icon: renderDashboardMetricIcon("followUps"),
      },
    ],
    [dashboard],
  );

  const todayScheduleAppointments = dashboard?.today_schedule ?? [];
  const upcomingScheduleAppointments = dashboard?.upcoming_schedule ?? [];
  const nextSevenDayPatientAppointments = useMemo(
    () =>
      getNextSevenDayPatientAppointments([
        ...todayScheduleAppointments,
        ...upcomingScheduleAppointments,
      ]),
    [todayScheduleAppointments, upcomingScheduleAppointments],
  );
  const overviewPatientRows = useMemo(
    () => nextSevenDayPatientAppointments.slice(0, 5),
    [nextSevenDayPatientAppointments],
  );

  const selectedTodayAppointment =
    useMemo<DoctorDashboardScheduleAppointment | null>(() => {
      if (todayScheduleAppointments.length === 0) {
        return null;
      }

      return (
        todayScheduleAppointments.find(
          (appointment) => appointment.id === selectedScheduleAppointmentId,
        ) ?? todayScheduleAppointments[0]
      );
    }, [selectedScheduleAppointmentId, todayScheduleAppointments]);

  const upcomingScheduleBody = useMemo(() => {
    if (upcomingScheduleAppointments.length > 0) {
      return "Your next booked appointments after today.";
    }

    return "No upcoming appointments are scheduled yet.";
  }, [upcomingScheduleAppointments.length]);

  async function updateAppointmentStatus(params: {
    appointmentId: string;
    actionId: string;
    nextStatus: DoctorAppointmentStatusValue;
    successMessage: string;
    confirmationMessage?: string;
  }) {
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
      await clientAuthedFetchJson(
        `/api/doctor/appointments/${params.appointmentId}`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
          },
          onMissingSession: () => {
            window.location.href = "/auth?type=doctor&next=%2Fdoctor";
          },
          defaultErrorMessage: "Failed to update appointment status.",
          body: JSON.stringify({
            status: params.nextStatus,
          }),
        },
      );

      // Refresh dashboard metrics after status update
      const session = await getClientSession();
      if (session?.access_token) {
        try {
          const dashboardData = await loadDashboardMetrics(
            session.access_token,
          );
          setDashboard(dashboardData);
        } catch (error) {
          console.error("Failed to refresh dashboard metrics:", error);
        }
      }
      setActionNotice(params.successMessage);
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
    <main className={styles.shell}>
      <div className={styles.layout}>
        {loading ? (
          <DoctorPortalLoadingState
            showHero
            metricCount={4}
            title="Loading doctor dashboard"
            body="Pulling together your appointments, follow-ups, and profile status."
          />
        ) : null}

        {!loading && error ? (
          <section className={`${styles.infoCard} ${styles.errorCard}`}>
            <h2 className={styles.sectionTitle}>Doctor portal issue</h2>
            <p className={styles.sectionBody}>{error}</p>
          </section>
        ) : null}

        {!loading && !error && actionNotice ? (
          <section className={`${styles.infoCard} ${styles.successCard}`}>
            <h2 className={styles.sectionTitle}>Appointment updated</h2>
            <p className={styles.sectionBody}>{actionNotice}</p>
          </section>
        ) : null}
        {!loading && !error && doctor?.profile ? (
          <>
            <section className={`${styles.hero} ${styles.dashboardHero}`}>
              <div className={styles.heroCopy}>
                <p className={styles.eyebrow}>Daily command center</p>
                <div className={styles.heroHeader}>
                  <div className={styles.heroTitleBlock}>
                    <div className={styles.doctorHeroNameRow}>
                      <ProfilePhoto
                        src={doctor.profile.photo_url}
                        alt={`${doctorDisplayName} profile photo`}
                        size="md"
                        className={styles.doctorHeroPhoto}
                      />
                      <h1
                        className={`${styles.title} ${styles.dashboardTitle}`}
                      >
                        Welcome back, {doctorDisplayName}
                      </h1>
                    </div>
                    {doctor.user.email ? (
                      <p className={styles.profileEmail}>
                        <span
                          className={styles.profileEmailIcon}
                          aria-hidden="true"
                        >
                          <svg viewBox="0 0 18 18" focusable="false">
                            <rect
                              x="2.25"
                              y="4.25"
                              width="13.5"
                              height="9.5"
                              rx="2.2"
                            />
                            <path d="M3.75 5.75 9 9.75l5.25-4" />
                          </svg>
                        </span>
                        <span>{doctor.user.email}</span>
                      </p>
                    ) : null}
                    <p className={`${styles.body} ${styles.dashboardBody}`}>
                      Here&apos;s what&apos;s happening with your patients
                      today.
                    </p>
                    <p className={styles.dashboardPulse}>{todaySummary}</p>
                  </div>
                  <span
                    className={`${styles.heroStatusBadge} ${verificationStatusClassName}`.trim()}
                  >
                    <span className={styles.statusBadgeIcon}>
                      {renderVerificationStatusIcon(
                        doctor.profile.verification_status,
                      )}
                    </span>
                    <span>{verificationStatusLabel}</span>
                  </span>
                </div>
              </div>

              <div className={styles.dashboardHeroMetrics}>
                {dashboard
                  ? greetingMetrics.map((metric) => (
                      <Link
                        key={metric.id}
                        href={metric.href}
                        className={`${styles.dashboardMetricCard} ${metric.toneClassName}`.trim()}
                      >
                        <div className={styles.dashboardMetricTopRow}>
                          <span className={styles.dashboardMetricIcon}>
                            {metric.icon}
                          </span>
                          <div className={styles.dashboardMetricHeading}>
                            <p className={styles.dashboardMetricTitle}>
                              {metric.title}
                            </p>
                            <p
                              className={`${styles.dashboardMetricSignal} ${metric.signalClassName}`.trim()}
                            >
                              {metric.signal}
                            </p>
                          </div>
                        </div>
                        <p className={styles.dashboardMetricValue}>
                          {metric.value}
                        </p>
                        <p className={styles.dashboardMetricDescription}>
                          {metric.description}
                        </p>
                        <div className={styles.dashboardMetricActionRow}>
                          <span className={styles.dashboardMetricActionLabel}>
                            {metric.actionLabel}
                          </span>
                          <span
                            className={styles.dashboardMetricArrow}
                            aria-hidden="true"
                          >
                            <svg viewBox="0 0 16 16" focusable="false">
                              <path
                                d="M4.5 11.5 11.5 4.5M6 4.5h5.5V10"
                                fill="none"
                                stroke="currentColor"
                                strokeWidth="1.6"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                              />
                            </svg>
                          </span>
                        </div>
                      </Link>
                    ))
                  : Array.from({ length: 4 }).map((_, index) => (
                      <div
                        key={`skeleton-${index}`}
                        className={`${styles.dashboardMetricCard} ${styles.dashboardMetricSkeleton}`.trim()}
                      >
                        <div className={styles.dashboardMetricTopRow}>
                          <span
                            className={`${styles.dashboardMetricIcon} ${styles.skeletonShimmer}`.trim()}
                            aria-hidden="true"
                          />
                          <div className={styles.dashboardMetricHeading}>
                            <p
                              className={`${styles.dashboardMetricTitle} ${styles.skeletonShimmer}`.trim()}
                            />
                            <p
                              className={`${styles.dashboardMetricSignal} ${styles.skeletonShimmer}`.trim()}
                            />
                          </div>
                        </div>
                        <p
                          className={`${styles.dashboardMetricValue} ${styles.skeletonShimmer}`.trim()}
                        />
                        <p
                          className={`${styles.dashboardMetricDescription} ${styles.skeletonShimmer}`.trim()}
                        />
                        <div className={styles.dashboardMetricActionRow}>
                          <span
                            className={`${styles.dashboardMetricActionLabel} ${styles.skeletonShimmer}`.trim()}
                          />
                        </div>
                      </div>
                    ))}
              </div>
            </section>

            <section
              id="doctor-overview-schedule"
              className={styles.overviewSection}
            >
              <div
                className={styles.overviewTabList}
                role="tablist"
                aria-label="Doctor overview sections"
              >
                {(
                  [
                    { id: "schedule", label: "Schedule" },
                    { id: "patients", label: "Patients" },
                  ] as const
                ).map((tab) => {
                  const isActive = activeOverviewTab === tab.id;

                  return (
                    <button
                      key={tab.id}
                      type="button"
                      role="tab"
                      aria-selected={isActive}
                      aria-controls={`doctor-overview-panel-${tab.id}`}
                      id={`doctor-overview-tab-${tab.id}`}
                      className={`${styles.overviewTab} ${isActive ? styles.overviewTabActive : ""}`.trim()}
                      onClick={() => setActiveOverviewTab(tab.id)}
                    >
                      {tab.label}
                    </button>
                  );
                })}
              </div>

              {activeOverviewTab === "schedule" ? (
                <div
                  id="doctor-overview-panel-schedule"
                  role="tabpanel"
                  aria-labelledby="doctor-overview-tab-schedule"
                  className={styles.scheduleOverviewGrid}
                >
                  <article
                    className={`${styles.panel} ${styles.scheduleOverviewPanel}`}
                  >
                    <div className={styles.schedulePanelHeader}>
                      <div>
                        <p className={styles.kicker}>Schedule</p>
                        <h2 className={styles.sectionTitle}>
                          Today&apos;s schedule
                        </h2>
                      </div>
                      <div className={styles.scheduleCountCard}>
                        <span className={styles.scheduleCountValue}>
                          {todayScheduleAppointments.length}
                        </span>
                        <span className={styles.scheduleCountLabel}>
                          appointment
                          {todayScheduleAppointments.length === 1
                            ? ""
                            : "s"}{" "}
                          today
                        </span>
                      </div>
                    </div>
                    <p
                      className={`${styles.sectionBody} ${styles.scheduleIntroText}`.trim()}
                    >
                      {todayScheduleAppointments.length > 0
                        ? `You have ${todayScheduleAppointments.length} appointment${todayScheduleAppointments.length === 1 ? "" : "s"} scheduled for today.`
                        : "Your schedule is open for today."}
                    </p>

                    <div className={styles.scheduleList}>
                      {todayScheduleAppointments.length > 0 ? (
                        todayScheduleAppointments.map((appointment) => {
                          const isSelected =
                            selectedTodayAppointment?.id === appointment.id;
                          const appointmentQuickActions =
                            getDoctorAppointmentQuickActions({
                              status:
                                appointment.status as DoctorAppointmentStatusValue,
                              startsAt: appointment.starts_at,
                              endsAt: appointment.ends_at,
                              canReschedule: appointment.can_reschedule,
                            });
                          const confirmAction = appointmentQuickActions.find(
                            (action) => action.id === "confirm",
                          );
                          const appointmentActionBusy =
                            pendingActionId === `${appointment.id}:confirm`;

                          return (
                            <article
                              key={appointment.id}
                              className={`${styles.scheduleAppointmentRow} ${isSelected ? styles.scheduleAppointmentRowSelected : ""}`.trim()}
                              onMouseEnter={() =>
                                setSelectedScheduleAppointmentId(appointment.id)
                              }
                            >
                              <button
                                type="button"
                                className={styles.scheduleAppointmentButton}
                                onClick={() =>
                                  setSelectedScheduleAppointmentId(
                                    appointment.id,
                                  )
                                }
                              >
                                <span
                                  className={styles.scheduleAvatar}
                                  aria-hidden="true"
                                >
                                  {appointment.patient_photo_url ? (
                                    <img
                                      className={styles.scheduleAvatarImage}
                                      src={appointment.patient_photo_url}
                                      alt=""
                                    />
                                  ) : (
                                    getPatientInitials(appointment.patient_name)
                                  )}
                                </span>
                                <span className={styles.scheduleIdentity}>
                                  <span className={styles.schedulePatientName}>
                                    {appointment.patient_name}
                                  </span>
                                  <span className={styles.schedulePatientMeta}>
                                    <span>
                                      {formatScheduleTime(
                                        appointment.starts_at,
                                      )}
                                    </span>
                                    <span aria-hidden="true">•</span>
                                    <span>
                                      {formatDurationLabel(
                                        appointment.duration_minutes,
                                      )}
                                    </span>
                                  </span>
                                </span>
                              </button>

                              <div className={styles.scheduleAppointmentSide}>
                                <span
                                  className={`${styles.scheduleTypeBadge} ${getAppointmentTypeClassName(appointment.appointment_type)}`.trim()}
                                >
                                  {appointment.appointment_type}
                                </span>
                                {appointment.payment_badge ? (
                                  <span
                                    className={`${styles.paymentBadge} ${getPaymentBadgeClassName(appointment.payment_badge.tone)}`.trim()}
                                  >
                                    {appointment.payment_badge.label}
                                  </span>
                                ) : null}
                                {confirmAction ? (
                                  <button
                                    type="button"
                                    className={styles.secondaryButton}
                                    disabled={appointmentActionBusy}
                                    onClick={() =>
                                      void updateAppointmentStatus({
                                        appointmentId: appointment.id,
                                        actionId: confirmAction.id,
                                        nextStatus: (confirmAction.nextStatus ??
                                          appointment.status) as DoctorAppointmentStatusValue,
                                        successMessage:
                                          "Appointment confirmed.",
                                      })
                                    }
                                  >
                                    {appointmentActionBusy
                                      ? "Updating..."
                                      : "Confirm"}
                                  </button>
                                ) : null}
                                <Link
                                  className={styles.scheduleViewLink}
                                  href={appointment.href}
                                  onFocus={() =>
                                    setSelectedScheduleAppointmentId(
                                      appointment.id,
                                    )
                                  }
                                >
                                  View
                                </Link>
                              </div>
                            </article>
                          );
                        })
                      ) : (
                        <article className={styles.scheduleEmptyState}>
                          <p className={styles.itemTitle}>
                            No appointments booked for today
                          </p>
                          <p className={styles.itemMeta}>
                            Fresh bookings and confirmed consultations will show
                            up here.
                          </p>
                        </article>
                      )}
                    </div>
                  </article>

                  <article
                    className={`${styles.panel} ${styles.scheduleOverviewPanel}`}
                  >
                    <div className={styles.schedulePanelHeader}>
                      <div>
                        <p className={styles.kicker}>Upcoming schedule</p>
                        <h2 className={styles.sectionTitle}>
                          Next appointments
                        </h2>
                      </div>
                    </div>
                    <p
                      className={`${styles.sectionBody} ${styles.scheduleIntroText}`.trim()}
                    >
                      {upcomingScheduleBody}
                    </p>

                    <div className={styles.upcomingScheduleList}>
                      {upcomingScheduleAppointments.length > 0 ? (
                        upcomingScheduleAppointments.map((appointment) => {
                          const appointmentStatus =
                            getAppointmentStatusPresentation(appointment);

                          return (
                            <Link
                              key={appointment.id}
                              href={appointment.href}
                              className={styles.upcomingScheduleRow}
                            >
                              <div className={styles.upcomingScheduleCopy}>
                                <h3 className={styles.itemTitle}>
                                  {appointment.patient_name}
                                </h3>
                                <p className={styles.itemMeta}>
                                  {formatScheduleDateTime(
                                    appointment.starts_at,
                                  )}
                                </p>
                              </div>
                              <div className={styles.upcomingScheduleTags}>
                                <span
                                  className={`${styles.scheduleStatusBadge} ${appointmentStatus.className}`.trim()}
                                >
                                  {appointmentStatus.label}
                                </span>
                                <span
                                  className={`${styles.scheduleTypeBadge} ${getAppointmentTypeClassName(appointment.appointment_type)}`.trim()}
                                >
                                  {appointment.appointment_type}
                                </span>
                                {appointment.payment_badge ? (
                                  <span
                                    className={`${styles.paymentBadge} ${getPaymentBadgeClassName(appointment.payment_badge.tone)}`.trim()}
                                  >
                                    {appointment.payment_badge.label}
                                  </span>
                                ) : null}
                              </div>
                            </Link>
                          );
                        })
                      ) : (
                        <article className={styles.scheduleEmptyState}>
                          <p className={styles.itemTitle}>
                            No upcoming appointments
                          </p>
                          <p className={styles.itemMeta}>
                            As new consultations are booked, they&apos;ll appear
                            in this panel.
                          </p>
                        </article>
                      )}
                    </div>
                  </article>
                </div>
              ) : (
                <article
                  id="doctor-overview-panel-patients"
                  role="tabpanel"
                  aria-labelledby="doctor-overview-tab-patients"
                  className={`${styles.panel} ${styles.overviewPatientPanel}`}
                >
                  <div className={styles.panelHeader}>
                    <div>
                      <p className={styles.kicker}>Patients</p>
                      <h2 className={styles.sectionTitle}>
                        Patients with upcoming appointments
                      </h2>
                      <p className={styles.sectionBody}>
                        {nextSevenDayPatientAppointments.length > 0
                          ? `Showing ${overviewPatientRows.length} of ${nextSevenDayPatientAppointments.length} patient${nextSevenDayPatientAppointments.length === 1 ? "" : "s"} with upcoming appointments.`
                          : "Patients with upcoming appointments will appear here."}
                      </p>
                    </div>
                    <Link
                      className={styles.secondaryButton}
                      href="/doctor/patients"
                    >
                      View all patients
                    </Link>
                  </div>

                  {overviewPatientRows.length > 0 ? (
                    <div
                      className={`${styles.patientTableWrap} ${styles.overviewPatientTableWrap}`}
                    >
                      <table
                        className={`${styles.patientTable} ${styles.overviewPatientTable}`}
                      >
                        <thead>
                          <tr>
                            <th>Patient</th>
                            <th>Appointment</th>
                            <th>Status</th>
                            <th>Type</th>
                            <th>Actions</th>
                          </tr>
                        </thead>
                        <tbody>
                          {overviewPatientRows.map((appointment) => {
                            const appointmentStatus =
                              getAppointmentStatusPresentation(appointment);
                            const appointmentQuickActions =
                              getDoctorAppointmentQuickActions({
                                status:
                                  appointment.status as DoctorAppointmentStatusValue,
                                startsAt: appointment.starts_at,
                                endsAt: appointment.ends_at,
                                canReschedule: appointment.can_reschedule,
                              });
                            const confirmAction = appointmentQuickActions.find(
                              (action) => action.id === "confirm",
                            );
                            const appointmentActionBusy =
                              pendingActionId === `${appointment.id}:confirm`;

                            return (
                              <tr key={appointment.patient_user_id}>
                                <td>
                                  <div className={styles.patientIdentityCell}>
                                    <span
                                      className={styles.patientAvatar}
                                      aria-hidden="true"
                                    >
                                      {appointment.patient_photo_url ? (
                                        <img
                                          className={styles.scheduleAvatarImage}
                                          src={appointment.patient_photo_url}
                                          alt=""
                                        />
                                      ) : (
                                        getPatientInitials(
                                          appointment.patient_name,
                                        )
                                      )}
                                    </span>
                                    <div className={styles.patientIdentityCopy}>
                                      <p className={styles.patientTableName}>
                                        {appointment.patient_name}
                                      </p>
                                      <p className={styles.patientTableMeta}>
                                        {formatScheduleTime(
                                          appointment.starts_at,
                                        )}
                                      </p>
                                    </div>
                                  </div>
                                </td>
                                <td>
                                  <p className={styles.patientTableValue}>
                                    {formatScheduleDateTime(
                                      appointment.starts_at,
                                    )}
                                  </p>
                                  <p className={styles.patientTableMeta}>
                                    {formatDurationLabel(
                                      appointment.duration_minutes,
                                    )}
                                  </p>
                                </td>
                                <td>
                                  <span
                                    className={`${styles.scheduleStatusBadge} ${appointmentStatus.className}`.trim()}
                                  >
                                    {appointmentStatus.label}
                                  </span>
                                </td>
                                <td>
                                  <div className={styles.upcomingScheduleTags}>
                                    <span
                                      className={`${styles.scheduleTypeBadge} ${getAppointmentTypeClassName(appointment.appointment_type)}`.trim()}
                                    >
                                      {appointment.appointment_type}
                                    </span>
                                    {appointment.payment_badge ? (
                                      <span
                                        className={`${styles.paymentBadge} ${getPaymentBadgeClassName(appointment.payment_badge.tone)}`.trim()}
                                      >
                                        {appointment.payment_badge.label}
                                      </span>
                                    ) : null}
                                  </div>
                                </td>
                                <td>
                                  <div className={styles.upcomingScheduleTags}>
                                    {confirmAction ? (
                                      <button
                                        type="button"
                                        className={styles.inlineLinkMuted}
                                        disabled={appointmentActionBusy}
                                        onClick={() =>
                                          void updateAppointmentStatus({
                                            appointmentId: appointment.id,
                                            actionId: confirmAction.id,
                                            nextStatus:
                                              (confirmAction.nextStatus ??
                                                appointment.status) as DoctorAppointmentStatusValue,
                                            successMessage:
                                              "Appointment confirmed.",
                                          })
                                        }
                                      >
                                        {appointmentActionBusy
                                          ? "Updating..."
                                          : "Confirm"}
                                      </button>
                                    ) : null}
                                    <Link
                                      className={styles.inlineLinkMuted}
                                      href={appointment.href}
                                    >
                                      Open appointment
                                    </Link>
                                  </div>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  ) : null}

                  {overviewPatientRows.length === 0 ? (
                    <article className={styles.emptyWorkflowItem}>
                      <p className={styles.itemTitle}>
                        No upcoming patient appointments
                      </p>
                      <p className={styles.itemMeta}>
                        The full roster is still available whenever you need to
                        review every patient under your care.
                      </p>
                    </article>
                  ) : null}
                </article>
              )}
            </section>
          </>
        ) : null}
      </div>
    </main>
  );
}
