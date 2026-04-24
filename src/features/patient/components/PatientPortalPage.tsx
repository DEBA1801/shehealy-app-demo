"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";

import PatientConsultationActionMenu from "@/src/features/patient/components/PatientConsultationActionMenu";
import styles from "@/src/features/patient/components/PatientPortalPage.module.css";
import PhotoInitialsAvatar from "@/src/shared/components/PhotoInitialsAvatar";
import { getDoctorDisplayInitials } from "@/src/shared/lib/doctorName";
import {
  PortalEmptyState,
  PortalLoadingState,
} from "@/src/features/patient/components/PatientPortalStates";
import type {
  PatientDashboardAssessment,
  PatientDashboardAppointment,
  PatientDashboardChat,
  PatientDashboardData,
} from "@/src/features/patient/lib/patientPortal";
import {
  usePatientDashboardData,
  usePatientPaginatedCollection,
} from "@/src/features/patient/hooks";

type ConsultationView = "next" | "upcoming" | "past";

const CONSULTATION_TABS: Array<{ id: ConsultationView; label: string }> = [
  { id: "next", label: "Next" },
  { id: "upcoming", label: "Upcoming" },
  { id: "past", label: "Past" },
];

type PatientPortalPageProps = {
  initialDashboard?: PatientDashboardData | null;
};

function formatDateTime(dateString: string | null): string {
  if (!dateString) {
    return "Not available";
  }

  const date = new Date(dateString);

  if (Number.isNaN(date.getTime())) {
    return "Not available";
  }

  return new Intl.DateTimeFormat("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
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

function formatTimeLabel(dateString: string | null): string {
  if (!dateString) {
    return "Not available";
  }

  const date = new Date(dateString);

  if (Number.isNaN(date.getTime())) {
    return "Not available";
  }

  return new Intl.DateTimeFormat("en-IN", {
    timeStyle: "short",
  }).format(date);
}

function getAssessmentStatusCopy(
  assessment: PatientDashboardAssessment,
): string {
  if (assessment.can_resume) {
    return "Ready to resume";
  }

  if (assessment.completed_at) {
    return "Completed";
  }

  return assessment.status.replace(/_/g, " ");
}

function formatModeLabel(mode: string): string {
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

function formatAppointmentStatus(status: string): string {
  if (status === "no_show") {
    return "Missed";
  }

  if (status === "payment_pending") {
    return "Payment pending";
  }

  if (status === "payment_failed") {
    return "Payment failed";
  }

  if (status === "payment_expired") {
    return "Payment expired";
  }

  return status.replace(/_/g, " ");
}

function getAppointmentStatusClassName(status: string): string {
  switch (status) {
    case "requested":
    case "payment_pending":
      return styles.statusPending;
    case "confirmed":
      return styles.statusConfirmed;
    case "completed":
      return styles.statusCompleted;
    case "cancelled":
    case "no_show":
    case "payment_failed":
    case "payment_expired":
      return styles.statusCancelled;
    default:
      return styles.statusDefault;
  }
}

function getChatTone(chat: PatientDashboardChat): string {
  if (chat.escalation_recommended) {
    return styles.chatCardElevated;
  }

  if (chat.severity === "low") {
    return styles.chatCardGentle;
  }

  return "";
}

function getConsultationEmptyState(view: ConsultationView): {
  title: string;
  body: string;
  primaryHref: string;
  primaryLabel: string;
  secondaryHref?: string;
  secondaryLabel?: string;
} {
  switch (view) {
    case "next":
      return {
        title: "No next consultation yet",
        body: "When you book support with a doctor, your nearest consultation will appear here first.",
        primaryHref: "/patient/doctors",
        primaryLabel: "Browse doctors",
      };
    case "upcoming":
      return {
        title: "No upcoming consultations",
        body: "Future requested and confirmed sessions will collect here once they are booked.",
        primaryHref: "/patient/doctors",
        primaryLabel: "Browse doctors",
      };
    case "past":
      return {
        title: "No past consultations yet",
        body: "Completed, cancelled, and older consultations will collect here as your care history grows.",
        primaryHref: "/patient/doctors",
        primaryLabel: "Book first consultation",
      };
    default:
      return {
        title: "No consultations yet",
        body: "Book your first consultation to start building your care timeline.",
        primaryHref: "/patient/doctors",
        primaryLabel: "Browse doctors",
      };
  }
}

function getConsultationIntro(params: {
  view: ConsultationView;
  upcomingCount: number;
  pastCount: number;
  nextAppointment: PatientDashboardAppointment | null;
}): string {
  switch (params.view) {
    case "next":
      return params.nextAppointment
        ? "You can find details about your next consultation here."
        : "Your next consultation will appear here as soon as it is booked.";
    case "upcoming":
      return `${params.upcomingCount} future consultation${
        params.upcomingCount === 1 ? "" : "s"
      } are currently scheduled or waiting for confirmation.`;
    case "past":
      return `${params.pastCount} completed or older consultation${
        params.pastCount === 1 ? "" : "s"
      } are available as part of your support history.`;
    default:
      return "Track your next, upcoming, and past consultations in one place.";
  }
}

function getConsultationCount(params: {
  view: ConsultationView;
  nextAppointment: PatientDashboardAppointment | null;
  upcomingCount: number;
  pastCount: number;
}): number {
  switch (params.view) {
    case "next":
      return params.nextAppointment ? 1 : 0;
    case "upcoming":
      return params.upcomingCount;
    case "past":
      return params.pastCount;
    default:
      return 0;
  }
}

export default function PatientPortalPage({
  initialDashboard = null,
}: PatientPortalPageProps) {
  const router = useRouter();
  const { loading, error, dashboard } = usePatientDashboardData(
    "/patient",
    initialDashboard,
  );
  const [consultationView, setConsultationView] =
    useState<ConsultationView>("next");

  const greeting = !dashboard?.user.full_name?.trim()
    ? "Welcome back"
    : `Welcome back, ${dashboard.user.full_name.trim().split(" ")[0]}`;
  const recentAssessmentPreview =
    dashboard?.recent_assessments.slice(0, 1) ?? [];
  const recentChatPreview = dashboard?.recent_chats.slice(0, 2) ?? [];

  const upcomingAppointments =
    usePatientPaginatedCollection<PatientDashboardAppointment>({
      endpoint: "/api/patient/appointments",
      nextPath: "/patient",
      limit: 20,
      query: { bucket: "upcoming" },
      initialData: dashboard
        ? dashboard.counts.upcoming_appointments <=
          dashboard.upcoming_appointments.length
          ? {
              items: dashboard.upcoming_appointments,
              total: dashboard.counts.upcoming_appointments,
              has_more: dashboard.upcoming_appointments_has_more,
              next_offset: dashboard.upcoming_appointments_has_more
                ? dashboard.upcoming_appointments.length
                : null,
            }
          : undefined
        : undefined,
      enabled: !loading && !error && Boolean(dashboard),
    });

  const pastAppointments =
    usePatientPaginatedCollection<PatientDashboardAppointment>({
      endpoint: "/api/patient/appointments",
      nextPath: "/patient",
      limit: 20,
      query: { bucket: "past" },
      initialData: dashboard
        ? dashboard.counts.past_appointments <=
          dashboard.past_appointments_preview.length
          ? {
              items: dashboard.past_appointments_preview,
              total: dashboard.counts.past_appointments,
              has_more: dashboard.past_appointments_has_more,
              next_offset: dashboard.past_appointments_has_more
                ? dashboard.past_appointments_preview.length
                : null,
            }
          : undefined
        : undefined,
      enabled: !loading && !error && Boolean(dashboard),
    });

  const nextAppointment = upcomingAppointments.items[0] ?? null;

  const visibleConsultations = useMemo(() => {
    if (consultationView === "next") {
      return nextAppointment ? [nextAppointment] : [];
    }

    if (consultationView === "past") {
      return pastAppointments.items;
    }

    return upcomingAppointments.items;
  }, [
    consultationView,
    nextAppointment,
    pastAppointments.items,
    upcomingAppointments.items,
  ]);

  const consultationIntro = getConsultationIntro({
    view: consultationView,
    upcomingCount: dashboard?.counts.upcoming_appointments ?? 0,
    pastCount: dashboard?.counts.past_appointments ?? 0,
    nextAppointment,
  });

  const consultationCount = getConsultationCount({
    view: consultationView,
    nextAppointment,
    upcomingCount: dashboard?.counts.upcoming_appointments ?? 0,
    pastCount: dashboard?.counts.past_appointments ?? 0,
  });

  const emptyConsultationState = getConsultationEmptyState(consultationView);

  return (
    <main className={styles.shell}>
      <div className={styles.layout}>
        <section className={styles.hero}>
          <div className={styles.heroCopy}>
            <p className={styles.eyebrow}>Patient Portal</p>
            <h1 className={styles.title}>{greeting}</h1>
            <p className={styles.body}>
              This is your SheHealy home for guided check-ins, Saheli
              conversations, summaries, and a clearer view of how your support
              journey is unfolding.
            </p>
          </div>

          <div className={styles.heroActions}>
            <Link className={styles.primaryAction} href="/saheli-session">
              Start new assessment
            </Link>
            <Link className={styles.secondaryAction} href="/patient/doctors">
              Browse doctors
            </Link>
          </div>
        </section>

        {loading ? (
          <PortalLoadingState
            title="Loading your portal"
            body="Pulling together your recent assessments, chats, and support history."
          />
        ) : null}

        {!loading && error ? (
          <section className={`${styles.infoCard} ${styles.errorCard}`}>
            <h2 className={styles.sectionTitle}>Portal issue</h2>
            <p className={styles.sectionBody}>{error}</p>
          </section>
        ) : null}

        {!loading && !error && dashboard ? (
          <>
            <section id="consultations" className={styles.panel}>
              <div className={styles.panelHeader}>
                <div>
                  <p className={styles.kicker}>Consultations</p>
                  <h2 className={styles.sectionTitle}>Your consultations</h2>
                  <p className={styles.sectionBody}>{consultationIntro}</p>
                </div>
                <div className={styles.sectionActions}>
                  <span className={styles.countPill}>{consultationCount}</span>
                  <Link
                    className={styles.inlineLinkMuted}
                    href="/patient/consultations"
                  >
                    View all consultations
                  </Link>
                </div>
              </div>

              <div
                className={styles.consultationTabRail}
                aria-label="Consultation views"
              >
                {CONSULTATION_TABS.map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    className={`${styles.consultationTabButton} ${
                      consultationView === tab.id
                        ? styles.consultationTabButtonActive
                        : ""
                    }`.trim()}
                    onClick={() => setConsultationView(tab.id)}
                    aria-pressed={consultationView === tab.id}
                  >
                    <span>{tab.label}</span>
                    <span className={styles.consultationTabCount}>
                      {getConsultationCount({
                        view: tab.id,
                        nextAppointment,
                        upcomingCount: dashboard.counts.upcoming_appointments,
                        pastCount: dashboard.counts.past_appointments,
                      })}
                    </span>
                  </button>
                ))}
              </div>

              {visibleConsultations.length > 0 ? (
                <div className={styles.consultationTableWrap}>
                  <table className={styles.consultationTable}>
                    <thead>
                      <tr>
                        <th>Doctor</th>
                        <th>Date &amp; Time</th>
                        <th>Status</th>
                        <th>Mode</th>
                        <th>Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {visibleConsultations.map((appointment) => {
                        const doctorProfileHref = appointment.doctor_slug
                          ? `/patient/doctors/${appointment.doctor_slug}`
                          : "/patient/doctors";
                        const statusClassName = getAppointmentStatusClassName(
                          appointment.status,
                        );

                        const appointmentHref = `/patient/consultations/${appointment.id}`;

                        return (
                          <tr
                            key={appointment.id}
                            className={styles.consultationTableInteractiveRow}
                            role="link"
                            tabIndex={0}
                            aria-label={`Open appointment details for ${appointment.doctor_name}`}
                            onClick={() => {
                              router.push(appointmentHref);
                            }}
                            onKeyDown={(event) => {
                              if (event.key !== "Enter" && event.key !== " ") {
                                return;
                              }

                              event.preventDefault();
                              router.push(appointmentHref);
                            }}
                            onMouseEnter={() => {
                              router.prefetch(appointmentHref);
                            }}
                          >
                            <td data-label="Doctor">
                              <div className={styles.consultationIdentityCell}>
                                <PhotoInitialsAvatar
                                  src={appointment.doctor_photo_url}
                                  initials={getDoctorDisplayInitials(
                                    appointment.doctor_name,
                                  )}
                                  className={styles.consultationAvatar}
                                  imageClassName={
                                    styles.consultationAvatarImage
                                  }
                                />
                                <div>
                                  <p className={styles.consultationCellTitle}>
                                    {appointment.doctor_name}
                                  </p>
                                  <p className={styles.consultationCellMeta}>
                                    {appointment.doctor_title}
                                  </p>
                                </div>
                              </div>
                            </td>
                            <td data-label="Date &amp; time">
                              <div className={styles.consultationDateTimeCell}>
                                <p className={styles.consultationCellTitle}>
                                  {formatDateLabel(appointment.starts_at)}
                                </p>
                                <p className={styles.consultationCellMeta}>
                                  {formatTimeLabel(appointment.starts_at)}
                                </p>
                              </div>
                            </td>
                            <td data-label="Status">
                              <span
                                className={`${styles.statusBadge} ${statusClassName}`.trim()}
                              >
                                {formatAppointmentStatus(appointment.status)}
                              </span>
                            </td>
                            <td data-label="Mode">
                              <span className={styles.modeBadge}>
                                {formatModeLabel(appointment.consultation_mode)}
                              </span>
                            </td>
                            <td data-label="Actions">
                              <div className={styles.consultationRowActions}>
                                <PatientConsultationActionMenu
                                  appointmentHref={appointmentHref}
                                  doctorName={appointment.doctor_name}
                                  doctorProfileHref={doctorProfileHref}
                                />
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className={styles.stack}>
                  <PortalEmptyState
                    title={emptyConsultationState.title}
                    body={emptyConsultationState.body}
                    primaryHref={emptyConsultationState.primaryHref}
                    primaryLabel={emptyConsultationState.primaryLabel}
                    secondaryHref={emptyConsultationState.secondaryHref}
                    secondaryLabel={emptyConsultationState.secondaryLabel}
                  />
                </div>
              )}

              {consultationView === "next" &&
              (dashboard.counts.upcoming_appointments ?? 0) > 1 ? (
                <div className={styles.sectionFooter}>
                  <Link
                    className={styles.inlineLinkMuted}
                    href="/patient/consultations"
                  >
                    Open consultation hub
                  </Link>
                </div>
              ) : null}

              {consultationView === "upcoming" &&
              upcomingAppointments.hasMore ? (
                <div className={styles.sectionFooter}>
                  <button
                    className={styles.inlineButton}
                    type="button"
                    onClick={() => {
                      void upcomingAppointments.loadMore();
                    }}
                    disabled={upcomingAppointments.loadingMore}
                  >
                    {upcomingAppointments.loadingMore
                      ? "Loading more..."
                      : "Show more upcoming consultations"}
                  </button>
                </div>
              ) : null}

              {consultationView === "past" && pastAppointments.hasMore ? (
                <div className={styles.sectionFooter}>
                  <button
                    className={styles.inlineButton}
                    type="button"
                    onClick={() => {
                      void pastAppointments.loadMore();
                    }}
                    disabled={pastAppointments.loadingMore}
                  >
                    {pastAppointments.loadingMore
                      ? "Loading more..."
                      : "Show more past consultations"}
                  </button>
                </div>
              ) : null}
            </section>

            <section className={styles.grid}>
              <div className={styles.panel}>
                <div className={styles.panelHeader}>
                  <div>
                    <p className={styles.kicker}>Assessments</p>
                    <h2 className={styles.sectionTitle}>Recent check-ins</h2>
                  </div>
                  <div className={styles.sectionActions}>
                    <span className={styles.countPill}>
                      {dashboard.counts.assessments}
                    </span>
                    <Link
                      className={styles.inlineLinkMuted}
                      href="/patient/reports"
                    >
                      View all reports
                    </Link>
                  </div>
                </div>

                <div className={styles.stack}>
                  {recentAssessmentPreview.length > 0 ? (
                    recentAssessmentPreview.map((assessment) => (
                      <article key={assessment.id} className={styles.itemCard}>
                        <div className={styles.itemTop}>
                          <div>
                            <h3 className={styles.itemTitle}>
                              {assessment.completed_at
                                ? "Assessment summary"
                                : "Assessment in progress"}
                            </h3>
                            <p className={styles.itemMeta}>
                              {getAssessmentStatusCopy(assessment)} •{" "}
                              {assessment.answer_count} responses
                            </p>
                          </div>
                          <span className={styles.itemStamp}>
                            {formatDateTime(
                              assessment.last_activity_at ??
                                assessment.started_at,
                            )}
                          </span>
                        </div>

                        <p className={styles.itemBody}>
                          {assessment.summary ??
                            "This session is still underway. Resume it to continue building your summary and next steps."}
                        </p>

                        <div className={styles.inlineActions}>
                          {assessment.can_resume ? (
                            <Link
                              className={styles.inlineLink}
                              href={`/saheli-session?session_id=${assessment.id}`}
                            >
                              Resume session
                            </Link>
                          ) : (
                            <Link
                              className={styles.inlineLink}
                              href={`/patient/report?assessment_session_id=${assessment.id}`}
                            >
                              View report
                            </Link>
                          )}

                          {assessment.completed_at ? (
                            <Link
                              className={styles.inlineLinkMuted}
                              href={
                                assessment.chat_session_id
                                  ? `/chat?chat_session_id=${assessment.chat_session_id}`
                                  : `/chat?assessment_session_id=${assessment.id}`
                              }
                            >
                              Open Saheli chat
                            </Link>
                          ) : null}
                        </div>
                      </article>
                    ))
                  ) : (
                    <PortalEmptyState
                      title="No assessments yet"
                      body="Start your first guided check-in to build your history, reports, and next-step guidance here."
                      primaryHref="/saheli-session"
                      primaryLabel="Start assessment"
                    />
                  )}
                </div>
              </div>

              <div className={styles.panel}>
                <div className={styles.panelHeader}>
                  <div>
                    <p className={styles.kicker}>Saheli</p>
                    <h2 className={styles.sectionTitle}>Recent chats</h2>
                  </div>
                  <div className={styles.sectionActions}>
                    <span className={styles.countPill}>
                      {dashboard.counts.chats}
                    </span>
                    <Link
                      className={styles.inlineLinkMuted}
                      href="/patient/chats"
                    >
                      View all chats
                    </Link>
                  </div>
                </div>

                <div className={styles.stack}>
                  {recentChatPreview.length > 0 ? (
                    recentChatPreview.map((chat) => (
                      <article
                        key={chat.id}
                        className={`${styles.itemCard} ${getChatTone(chat)}`.trim()}
                      >
                        <div className={styles.itemTop}>
                          <div>
                            <h3 className={styles.itemTitle}>{chat.title}</h3>
                            <p className={styles.itemMeta}>
                              {chat.severity
                                ? `Risk signal: ${chat.severity}`
                                : "Supportive conversation"}{" "}
                              {chat.escalation_recommended
                                ? "• Follow-up advised"
                                : ""}
                            </p>
                          </div>
                          <span className={styles.itemStamp}>
                            {formatDateTime(
                              chat.last_message_at ?? chat.created_at,
                            )}
                          </span>
                        </div>

                        <p className={styles.itemBody}>
                          {chat.preview ??
                            "This chat is ready for you to continue whenever you need support."}
                        </p>

                        <div className={styles.inlineActions}>
                          <Link
                            className={styles.inlineLink}
                            href={`/chat?chat_session_id=${chat.id}`}
                          >
                            Continue chat
                          </Link>
                        </div>
                      </article>
                    ))
                  ) : (
                    <PortalEmptyState
                      title="No chat sessions yet"
                      body="Complete a guided check-in first, and your Saheli conversations will start collecting here for easy follow-up."
                      primaryHref="/saheli-session"
                      primaryLabel="Start check-in"
                      secondaryHref="/patient/reports"
                      secondaryLabel="View reports"
                    />
                  )}
                </div>
              </div>
            </section>
          </>
        ) : null}
      </div>
    </main>
  );
}
