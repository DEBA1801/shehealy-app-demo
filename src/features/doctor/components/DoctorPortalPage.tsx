'use client';

import Link from 'next/link';
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { useRouter } from 'next/navigation';

import { DoctorPortalLoadingState } from '@/src/features/doctor/components/DoctorPortalStates';
import styles from '@/src/features/doctor/components/DoctorPortalPage.module.css';
import type {
  DoctorDashboardData,
  DoctorDashboardScheduleAppointment,
} from '@/src/features/doctor/lib/doctorPortal';
import { getClientSession } from '@/src/shared/lib/clientSession';
import { formatDoctorDisplayName } from '@/src/shared/lib/doctorName';

type OverviewTabId = 'schedule' | 'patients' | 'tasks' | 'stats';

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
    case 'pending':
      return 'Under review';
    case 'verified':
      return 'Approved';
    case 'rejected':
      return 'Needs changes';
    default:
      return status.replace(/_/g, ' ');
  }
}

function getVerificationStatusClassName(status: string): string {
  switch (status) {
    case 'pending':
      return styles.statusPending;
    case 'verified':
      return styles.statusApproved;
    case 'rejected':
      return styles.statusNeedsChanges;
    default:
      return '';
  }
}

function renderVerificationStatusIcon(status: string): ReactNode {
  switch (status) {
    case 'verified':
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
    case 'pending':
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
    case 'rejected':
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

function renderDashboardMetricIcon(kind: 'consultations' | 'notes' | 'patients' | 'followUps'): ReactNode {
  switch (kind) {
    case 'consultations':
      return (
        <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
          <rect x="4" y="5" width="16" height="15" rx="3" fill="none" stroke="currentColor" strokeWidth="1.8" />
          <path d="M8 3.5V7M16 3.5V7M4 10h16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
          <path d="M10.2 13.2H14.8M12.5 10.9V15.5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
        </svg>
      );
    case 'notes':
      return (
        <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
          <path d="M7 4.5h7l4 4v11a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-13a2 2 0 0 1 2-2Z" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
          <path d="M14 4.5v4h4M9 13h6M9 16.5h4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case 'patients':
      return (
        <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
          <circle cx="9" cy="9" r="3" fill="none" stroke="currentColor" strokeWidth="1.8" />
          <circle cx="17" cy="10.5" r="2.4" fill="none" stroke="currentColor" strokeWidth="1.8" />
          <path d="M4.5 19c.5-3 2.7-4.8 6-4.8s5.5 1.8 6 4.8" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
          <path d="M15 18.8c.3-1.9 1.7-3.2 4-3.2 1.8 0 3.2.8 4 2.7" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
        </svg>
      );
    case 'followUps':
      return (
        <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
          <rect x="5" y="4" width="14" height="16" rx="3" fill="none" stroke="currentColor" strokeWidth="1.8" />
          <path d="M9 9h6M9 13h6M9 17h3.5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
          <path d="M8.5 2.8v2.4M15.5 2.8v2.4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
        </svg>
      );
    default:
      return null;
  }
}

function formatScheduleTime(value: string): string {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return 'Time pending';
  }

  return new Intl.DateTimeFormat('en-IN', {
    hour: 'numeric',
    minute: '2-digit',
  }).format(date);
}

function formatScheduleDateTime(value: string): string {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return 'Date pending';
  }

  return new Intl.DateTimeFormat('en-IN', {
    weekday: 'long',
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(date);
}

function formatDurationLabel(durationMinutes: number | null): string {
  if (durationMinutes === null || durationMinutes <= 0) {
    return 'Duration pending';
  }

  return `${durationMinutes} min`;
}

function formatAppointmentStatusLabel(status: string): string {
  switch (status) {
    case 'requested':
      return 'Pending';
    case 'confirmed':
      return 'Confirmed';
    case 'completed':
      return 'Completed';
    case 'cancelled':
      return 'Cancelled';
    case 'no_show':
      return 'Unattended';
    default:
      return status.replace(/_/g, ' ');
  }
}

function getAppointmentStatusClassName(status: string): string {
  switch (status) {
    case 'confirmed':
    case 'completed':
      return styles.scheduleStatusConfirmed;
    case 'requested':
      return styles.scheduleStatusPending;
    case 'cancelled':
    case 'no_show':
      return styles.scheduleStatusCancelled;
    default:
      return styles.scheduleStatusNeutral;
  }
}

function getAppointmentTypeClassName(type: string): string {
  switch (type.toLowerCase()) {
    case 'urgent':
      return styles.scheduleTypeUrgent;
    case 'follow-up':
      return styles.scheduleTypeFollowUp;
    case 'new patient':
      return styles.scheduleTypeNewPatient;
    default:
      return styles.scheduleTypeConsultation;
  }
}

function getPatientInitials(name: string): string {
  const parts = name
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2);

  if (parts.length === 0) {
    return 'SH';
  }

  return parts.map((part) => part[0]?.toUpperCase() ?? '').join('');
}

function getOverviewPlaceholderCopy(tab: OverviewTabId): {
  title: string;
  body: string;
} {
  switch (tab) {
    case 'patients':
      return {
        title: 'Patients workspace is next',
        body: 'The tab is in place so we can wire the patient-specific panel in the next pass without reshaping this overview.',
      };
    case 'tasks':
      return {
        title: 'Tasks tab scaffolded',
        body: 'Task workflows are parked for now, but the tab system is ready for the upcoming implementation.',
      };
    case 'stats':
      return {
        title: 'Stats tab scaffolded',
        body: 'Performance and schedule analytics can slot into this tab later without touching the new schedule layout.',
      };
    default:
      return {
        title: 'Schedule overview',
        body: 'Today and upcoming consultations will appear here.',
      };
  }
}

export default function DoctorPortalPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [doctor, setDoctor] = useState<Extract<DoctorMeResponse, { authenticated: true }> | null>(
    null
  );
  const [dashboard, setDashboard] = useState<DoctorDashboardData | null>(null);
  const [activeOverviewTab, setActiveOverviewTab] = useState<OverviewTabId>('schedule');
  const [selectedScheduleAppointmentId, setSelectedScheduleAppointmentId] = useState<string | null>(
    null
  );

  useEffect(() => {
    let active = true;

    async function loadDoctorPortal() {
      setLoading(true);
      setError(null);

      try {
        const session = await getClientSession();

        if (!session?.access_token) {
          router.replace('/auth?type=doctor&next=%2Fdoctor');
          return;
        }
        const accessToken = session.access_token;

        const [response, dashboardResponse] = await Promise.all([
          fetch('/api/doctor/me?view=dashboard', {
            headers: {
              Authorization: `Bearer ${accessToken}`,
            },
          }),
          fetch('/api/doctor/dashboard', {
            headers: {
              Authorization: `Bearer ${accessToken}`,
            },
          }),
        ]);

        const [data, dashboardData] = await Promise.all([
          response.json() as Promise<DoctorMeResponse>,
          dashboardResponse.json() as Promise<DoctorDashboardData | { error: string }>,
        ]);

        if (!active) {
          return;
        }

        if (!response.ok || !data.authenticated) {
          throw new Error(
            !response.ok && 'error' in data ? data.error : 'Failed to load doctor portal.'
          );
        }

        if (!data.profile_complete) {
          router.replace('/auth?type=doctor&next=%2Fdoctor');
          return;
        }
        setDoctor(data);

        if (!dashboardResponse.ok || 'error' in dashboardData) {
          throw new Error(
            'error' in dashboardData ? dashboardData.error : 'Failed to load doctor dashboard.'
          );
        }

        setDashboard(dashboardData);

      } catch (caughtError) {
        if (!active) {
          return;
        }

        setError(
          caughtError instanceof Error
            ? caughtError.message
            : 'Something went wrong while loading the doctor portal.'
        );
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    void loadDoctorPortal();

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

      if (current && appointments.some((appointment) => appointment.id === current)) {
        return current;
      }

      return appointments[0]?.id ?? null;
    });
  }, [dashboard]);

  const verificationStatusLabel = doctor?.profile
    ? formatVerificationStatus(doctor.profile.verification_status)
    : '';
  const verificationStatusClassName = doctor?.profile
    ? getVerificationStatusClassName(doctor.profile.verification_status)
    : '';

  const todaySummary = useMemo(() => {
    if (!dashboard) {
      return 'Loading your appointments.';
    }

    return [
      `${dashboard.today_consultations_count} Appointment${dashboard.today_consultations_count === 1 ? '' : 's'}`,
      `${dashboard.follow_ups_due_count} follow-up${dashboard.follow_ups_due_count === 1 ? '' : 's'} due`,
      `${dashboard.high_attention_patients_count} needing review today`,
    ].join(' • ');
  }, [dashboard]);

  const greetingMetrics = useMemo(
    () => [
      {
        id: 'consultations',
        title: 'Appointments',
        signal:
          (dashboard?.pending_consultations_count ?? 0) > 0
            ? `${dashboard?.pending_consultations_count ?? 0} pending`
            : 'on track',
        value: dashboard?.today_consultations_count ?? 0,
        description: "Today's scheduled patient appointments",
        actionLabel: 'Open schedule',
        href: '/doctor/appointments',
        toneClassName: styles.dashboardMetricConsultations,
        signalClassName:
          (dashboard?.pending_consultations_count ?? 0) > 0
            ? styles.dashboardMetricSignalAlert
            : styles.dashboardMetricSignalSoft,
        icon: renderDashboardMetricIcon('consultations'),
      },
      {
        id: 'notes',
        title: 'Pending notes',
        signal:
          (dashboard?.notes_pending_count ?? 0) > 0
            ? `${dashboard?.notes_pending_count ?? 0} open`
            : 'up to date',
        value: dashboard?.notes_pending_count ?? 0,
        description: 'Visits still waiting on structured documentation',
        actionLabel: 'Finish notes',
        href: '/doctor/appointments?tab=today',
        toneClassName: styles.dashboardMetricNotes,
        signalClassName:
          (dashboard?.notes_pending_count ?? 0) > 0
            ? styles.dashboardMetricSignalAlert
            : styles.dashboardMetricSignalSuccess,
        icon: renderDashboardMetricIcon('notes'),
      },
      {
        id: 'patients',
        title: 'Active patients',
        signal:
          (dashboard?.high_attention_patients_count ?? 0) > 0
            ? `${dashboard?.high_attention_patients_count ?? 0} need review`
            : 'stable',
        value: dashboard?.assigned_patients_count ?? 0,
        description: 'Patients currently active in your care workspace',
        actionLabel: 'Patient roster',
        href: '/doctor/patients',
        toneClassName: styles.dashboardMetricPatients,
        signalClassName:
          (dashboard?.high_attention_patients_count ?? 0) > 0
            ? styles.dashboardMetricSignalWarm
            : styles.dashboardMetricSignalSoft,
        icon: renderDashboardMetricIcon('patients'),
      },
      {
        id: 'follow-ups',
        title: 'Follow-ups due',
        signal:
          (dashboard?.follow_ups_due_count ?? 0) > 0
            ? `${dashboard?.follow_ups_due_count ?? 0} task${(dashboard?.follow_ups_due_count ?? 0) === 1 ? '' : 's'} due`
            : `${dashboard?.availability_count ?? 0} slots open`,
        value: dashboard?.follow_up_patients_due_count ?? 0,
        description: 'Patients who currently have overdue follow-up tasks',
        actionLabel: 'Review follow-ups',
        href: '/doctor/patients?filter=due_follow_up&sort=follow_up_due',
        toneClassName: styles.dashboardMetricFollowUps,
        signalClassName:
          (dashboard?.follow_ups_due_count ?? 0) > 0
            ? styles.dashboardMetricSignalAlert
            : styles.dashboardMetricSignalRose,
        icon: renderDashboardMetricIcon('followUps'),
      },
    ],
    [dashboard]
  );

  const todayScheduleAppointments = dashboard?.today_schedule ?? [];
  const upcomingScheduleAppointments = dashboard?.upcoming_schedule ?? [];

  const selectedTodayAppointment = useMemo<DoctorDashboardScheduleAppointment | null>(() => {
    if (todayScheduleAppointments.length === 0) {
      return null;
    }

    return (
      todayScheduleAppointments.find(
        (appointment) => appointment.id === selectedScheduleAppointmentId
      ) ?? todayScheduleAppointments[0]
    );
  }, [selectedScheduleAppointmentId, todayScheduleAppointments]);

  const upcomingScheduleBody = useMemo(() => {
    if (upcomingScheduleAppointments.length > 0) {
      return 'Appointments lined up for the next 7 days.';
    }

    return 'No appointments are scheduled for the next 7 days yet.';
  }, [upcomingScheduleAppointments.length]);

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
        {!loading && !error && doctor?.profile ? (
          <>
            <section className={`${styles.hero} ${styles.dashboardHero}`}>
              <div className={styles.heroCopy}>
                <p className={styles.eyebrow}>Daily command center</p>
                <div className={styles.heroHeader}>
                  <div className={styles.heroTitleBlock}>
                    <h1 className={`${styles.title} ${styles.dashboardTitle}`}>
                      Welcome back, {formatDoctorDisplayName(doctor.user.full_name, 'Doctor')}
                    </h1>
                    {doctor.user.email ? (
                      <p className={styles.profileEmail}>
                        <span className={styles.profileEmailIcon} aria-hidden="true">
                          <svg viewBox="0 0 18 18" focusable="false">
                            <rect x="2.25" y="4.25" width="13.5" height="9.5" rx="2.2" />
                            <path d="M3.75 5.75 9 9.75l5.25-4" />
                          </svg>
                        </span>
                        <span>{doctor.user.email}</span>
                      </p>
                    ) : null}
                    <p className={`${styles.body} ${styles.dashboardBody}`}>
                      Here&apos;s what&apos;s happening with your patients today.
                    </p>
                    <p className={styles.dashboardPulse}>{todaySummary}</p>
                  </div>
                  <span
                    className={`${styles.heroStatusBadge} ${verificationStatusClassName}`.trim()}
                  >
                    <span className={styles.statusBadgeIcon}>
                      {renderVerificationStatusIcon(doctor.profile.verification_status)}
                    </span>
                    <span>{verificationStatusLabel}</span>
                  </span>
                </div>
              </div>

              <div className={styles.dashboardHeroMetrics}>
                {greetingMetrics.map((metric) => (
                  <Link
                    key={metric.id}
                    href={metric.href}
                    className={`${styles.dashboardMetricCard} ${metric.toneClassName}`.trim()}
                  >
                    <div className={styles.dashboardMetricTopRow}>
                      <span className={styles.dashboardMetricIcon}>{metric.icon}</span>
                      <div className={styles.dashboardMetricHeading}>
                        <p className={styles.dashboardMetricTitle}>{metric.title}</p>
                        <p className={`${styles.dashboardMetricSignal} ${metric.signalClassName}`.trim()}>
                          {metric.signal}
                        </p>
                      </div>
                    </div>
                    <p className={styles.dashboardMetricValue}>{metric.value}</p>
                    <p className={styles.dashboardMetricDescription}>{metric.description}</p>
                    <div className={styles.dashboardMetricActionRow}>
                      <span className={styles.dashboardMetricActionLabel}>{metric.actionLabel}</span>
                      <span className={styles.dashboardMetricArrow} aria-hidden="true">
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
                ))}
              </div>
            </section>

            <section id="doctor-overview-schedule" className={styles.overviewSection}>
              <div className={styles.overviewTabList} role="tablist" aria-label="Doctor overview sections">
                {([
                  { id: 'schedule', label: 'Schedule' },
                  { id: 'patients', label: 'Patients' },
                  { id: 'tasks', label: 'Tasks' },
                  { id: 'stats', label: 'Stats' },
                ] as const).map((tab) => {
                  const isActive = activeOverviewTab === tab.id;

                  return (
                    <button
                      key={tab.id}
                      type="button"
                      role="tab"
                      aria-selected={isActive}
                      aria-controls={`doctor-overview-panel-${tab.id}`}
                      id={`doctor-overview-tab-${tab.id}`}
                      className={`${styles.overviewTab} ${isActive ? styles.overviewTabActive : ''}`.trim()}
                      onClick={() => setActiveOverviewTab(tab.id)}
                    >
                      {tab.label}
                    </button>
                  );
                })}
              </div>

              {activeOverviewTab === 'schedule' ? (
                <div
                  id="doctor-overview-panel-schedule"
                  role="tabpanel"
                  aria-labelledby="doctor-overview-tab-schedule"
                  className={styles.scheduleOverviewGrid}
                >
                  <article className={`${styles.panel} ${styles.scheduleOverviewPanel}`}>
                    <div className={styles.schedulePanelHeader}>
                      <div>
                        <p className={styles.kicker}>Schedule</p>
                        <h2 className={styles.sectionTitle}>Today&apos;s schedule</h2>
                      </div>
                      <div className={styles.scheduleCountCard}>
                        <span className={styles.scheduleCountValue}>
                          {todayScheduleAppointments.length}
                        </span>
                        <span className={styles.scheduleCountLabel}>
                          appointment{todayScheduleAppointments.length === 1 ? '' : 's'} today
                        </span>
                      </div>
                    </div>
                    <p className={`${styles.sectionBody} ${styles.scheduleIntroText}`.trim()}>
                      {todayScheduleAppointments.length > 0
                        ? `You have ${todayScheduleAppointments.length} appointment${todayScheduleAppointments.length === 1 ? '' : 's'} scheduled for today.`
                        : 'Your schedule is open for today.'}
                    </p>

                    <div className={styles.scheduleList}>
                      {todayScheduleAppointments.length > 0 ? (
                        todayScheduleAppointments.map((appointment) => {
                          const isSelected = selectedTodayAppointment?.id === appointment.id;

                          return (
                            <article
                              key={appointment.id}
                              className={`${styles.scheduleAppointmentRow} ${isSelected ? styles.scheduleAppointmentRowSelected : ''}`.trim()}
                              onMouseEnter={() => setSelectedScheduleAppointmentId(appointment.id)}
                            >
                              <button
                                type="button"
                                className={styles.scheduleAppointmentButton}
                                onClick={() => setSelectedScheduleAppointmentId(appointment.id)}
                              >
                                <span className={styles.scheduleAvatar} aria-hidden="true">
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
                                    <span>{formatScheduleTime(appointment.starts_at)}</span>
                                    <span aria-hidden="true">•</span>
                                    <span>
                                      {formatDurationLabel(appointment.duration_minutes)}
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
                                <Link
                                  className={styles.scheduleViewLink}
                                  href={appointment.href}
                                  onFocus={() => setSelectedScheduleAppointmentId(appointment.id)}
                                >
                                  View
                                </Link>
                              </div>
                            </article>
                          );
                        })
                      ) : (
                        <article className={styles.scheduleEmptyState}>
                          <p className={styles.itemTitle}>No appointments booked for today</p>
                          <p className={styles.itemMeta}>
                            Fresh bookings and confirmed consultations will show up here.
                          </p>
                        </article>
                      )}
                    </div>
                  </article>

                  <article className={`${styles.panel} ${styles.scheduleOverviewPanel}`}>
                    <div className={styles.schedulePanelHeader}>
                      <div>
                        <p className={styles.kicker}>Upcoming schedule</p>
                        <h2 className={styles.sectionTitle}>Next 7 days</h2>
                      </div>
                    </div>
                    <p className={`${styles.sectionBody} ${styles.scheduleIntroText}`.trim()}>{upcomingScheduleBody}</p>

                    <div className={styles.upcomingScheduleList}>
                      {upcomingScheduleAppointments.length > 0 ? (
                        upcomingScheduleAppointments.map((appointment) => (
                          <article key={appointment.id} className={styles.upcomingScheduleRow}>
                            <div className={styles.upcomingScheduleCopy}>
                              <h3 className={styles.itemTitle}>{appointment.patient_name}</h3>
                              <p className={styles.itemMeta}>
                                {formatScheduleDateTime(appointment.starts_at)}
                              </p>
                            </div>
                            <div className={styles.upcomingScheduleTags}>
                              <span
                                className={`${styles.scheduleStatusBadge} ${getAppointmentStatusClassName(appointment.status)}`.trim()}
                              >
                                {formatAppointmentStatusLabel(appointment.status)}
                              </span>
                              <span
                                className={`${styles.scheduleTypeBadge} ${getAppointmentTypeClassName(appointment.appointment_type)}`.trim()}
                              >
                                {appointment.appointment_type}
                              </span>
                            </div>
                          </article>
                        ))
                      ) : (
                        <article className={styles.scheduleEmptyState}>
                          <p className={styles.itemTitle}>No appointments in the next 7 days</p>
                          <p className={styles.itemMeta}>
                            As new consultations are booked for this week, they&apos;ll appear in this panel.
                          </p>
                        </article>
                      )}
                    </div>
                  </article>
                </div>
              ) : (
                <article
                  id={`doctor-overview-panel-${activeOverviewTab}`}
                  role="tabpanel"
                  aria-labelledby={`doctor-overview-tab-${activeOverviewTab}`}
                  className={`${styles.panel} ${styles.overviewPlaceholderPanel}`}
                >
                  <div className={styles.panelHeader}>
                    <div>
                      <p className={styles.kicker}>Overview tabs</p>
                      <h2 className={styles.sectionTitle}>
                        {getOverviewPlaceholderCopy(activeOverviewTab).title}
                      </h2>
                    </div>
                  </div>
                  <p className={styles.sectionBody}>
                    {getOverviewPlaceholderCopy(activeOverviewTab).body}
                  </p>
                </article>
              )}
            </section>
          </>
        ) : null}
      </div>
    </main>
  );
}
