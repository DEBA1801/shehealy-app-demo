"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";

import HealieConsultationActionMenu from "@/src/features/healie/components/HealieConsultationActionMenu";
import styles from "@/src/features/healie/components/HealiePortalPage.module.css";
import PhotoInitialsAvatar from "@/src/shared/components/PhotoInitialsAvatar";
import { getHealerDisplayInitials } from "@/src/shared/lib/healerName";
import {
  PortalEmptyState,
  PortalLoadingState,
} from "@/src/features/healie/components/HealiePortalStates";
import type {
  HealieDashboardAssessment,
  HealieDashboardAppointment,
  HealieDashboardChat,
  HealieDashboardData,
} from "@/src/features/healie/lib/healiePortal";
import {
  useHealieDashboardData,
  useHealiePaginatedCollection,
} from "@/src/features/healie/hooks";

type ConsultationView = "next" | "upcoming" | "past";

const CONSULTATION_TABS: Array<{ id: ConsultationView; label: string }> = [
  { id: "next", label: "Next" },
  { id: "upcoming", label: "Upcoming" },
  { id: "past", label: "Past" },
];

type HealiePortalPageProps = {
  initialDashboard?: HealieDashboardData | null;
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
  assessment: HealieDashboardAssessment,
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

function getChatTone(chat: HealieDashboardChat): string {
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
        body: "When you book support with a healer, your nearest consultation will appear here first.",
        primaryHref: "/healie/healers",
        primaryLabel: "Browse healers",
      };
    case "upcoming":
      return {
        title: "No upcoming consultations",
        body: "Future requested and confirmed sessions will collect here once they are booked.",
        primaryHref: "/healie/healers",
        primaryLabel: "Browse healers",
      };
    case "past":
      return {
        title: "No past consultations yet",
        body: "Completed, cancelled, and older consultations will collect here as your care history grows.",
        primaryHref: "/healie/healers",
        primaryLabel: "Book first consultation",
      };
    default:
      return {
        title: "No consultations yet",
        body: "Book your first consultation to start building your care timeline.",
        primaryHref: "/healie/healers",
        primaryLabel: "Browse healers",
      };
  }
}

function getConsultationIntro(params: {
  view: ConsultationView;
  upcomingCount: number;
  pastCount: number;
  nextAppointment: HealieDashboardAppointment | null;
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
  nextAppointment: HealieDashboardAppointment | null;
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

export default function HealiePortalPage({
  initialDashboard = null,
}: HealiePortalPageProps) {
  const router = useRouter();
  const { loading, error, dashboard } = useHealieDashboardData(
    "/healie",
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
    useHealiePaginatedCollection<HealieDashboardAppointment>({
      endpoint: "/api/healie/appointments",
      nextPath: "/healie",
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
    useHealiePaginatedCollection<HealieDashboardAppointment>({
      endpoint: "/api/healie/appointments",
      nextPath: "/healie",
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

  const wellnessPulseInfo = useMemo(() => {
    if (!dashboard) {
      return {
        text: "Loading your status...",
        type: "loading",
      };
    }

    const activeAssessment = dashboard.recent_assessments.find((a) => a.can_resume);
    if (activeAssessment) {
      return {
        text: "You have an assessment in progress. Resume it to continue building your wellness summary.",
        type: "assessment",
      };
    }

    if (nextAppointment) {
      const startsAt = new Date(nextAppointment.starts_at);
      const isToday = startsAt.toDateString() === new Date().toDateString();
      if (isToday) {
        return {
          text: `You have a consultation scheduled today with ${nextAppointment.healer_name} at ${formatTimeLabel(nextAppointment.starts_at)}.`,
          type: "consultation",
        };
      }
    }

    return {
      text: "Your wellness journey is looking stable. Take an assessment or start a chat if you need support.",
      type: "stable",
    };
  }, [dashboard, nextAppointment]);

  return (
    <main className={styles.shell}>
      <div className={styles.layout}>
        <section className={`${styles.hero} ${styles.dashboardHeroClean}`}>
          <div className={styles.heroCopy}>
            <p className={styles.eyebrow}>Your Wellness Hub</p>
            <h1 className={`${styles.title} ${styles.dashboardTitle}`}>
              {greeting}
            </h1>
            <p className={`${styles.body} ${styles.dashboardBody}`}>
              Here is your wellness overview and next steps for today.
            </p>
            <div className={styles.dashboardPulse}>
              <span
                className={`${styles.pulseDot} ${
                  wellnessPulseInfo.type === "assessment"
                    ? styles.pulseDotWarning
                    : wellnessPulseInfo.type === "consultation"
                      ? styles.pulseDotInfo
                      : styles.pulseDotSuccess
                }`}
              />
              <span>{wellnessPulseInfo.text}</span>
            </div>
          </div>

          <div className={styles.heroActions}>
            <Link className={styles.primaryAction} href="/eiva-session">
              Start new assessment
            </Link>
            <Link className={styles.secondaryAction} href="/healie/healers">
              Browse healers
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
                    href="/healie/consultations"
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
                <div className={styles.consultationsList}>
                  {visibleConsultations.map((appointment) => {
                    const healerProfileHref = appointment.healer_slug
                      ? `/healie/healers/${appointment.healer_slug}`
                      : "/healie/healers";
                    const statusClassName = getAppointmentStatusClassName(
                      appointment.status,
                    );
                    const appointmentHref = `/healie/consultations/${appointment.id}`;

                    let dayNum = "--";
                    let monthName = "---";
                    if (appointment.starts_at) {
                      const dateObj = new Date(appointment.starts_at);
                      if (!Number.isNaN(dateObj.getTime())) {
                        dayNum = dateObj.getDate().toString();
                        monthName = dateObj.toLocaleDateString("en-IN", { month: "short" }).toUpperCase();
                      }
                    }

                    return (
                      <div
                        key={appointment.id}
                        className={styles.consultationCard}
                        role="link"
                        tabIndex={0}
                        aria-label={`Open appointment details for ${appointment.healer_name}`}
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
                        <div className={styles.consultationCardLeft}>
                          <div className={styles.calendarBadge}>
                            <span className={styles.calendarMonth}>{monthName}</span>
                            <span className={styles.calendarDay}>{dayNum}</span>
                          </div>

                          <div className={styles.consultationHealerInfo}>
                            <PhotoInitialsAvatar
                              src={appointment.healer_photo_url}
                              initials={getHealerDisplayInitials(
                                appointment.healer_name,
                              )}
                              className={styles.consultationAvatar}
                              imageClassName={
                                styles.consultationAvatarImage
                              }
                            />
                            <div className={styles.healerMetaTexts}>
                              <p className={styles.consultationHealerName}>
                                {appointment.healer_name}
                              </p>
                              <p className={styles.consultationHealerTitle}>
                                {appointment.healer_title}
                              </p>
                            </div>
                          </div>
                        </div>

                        <div className={styles.consultationCardRight}>
                          <div className={styles.consultationTimeMode}>
                            <div className={styles.timeLabelWrap}>
                              <svg className={styles.cardSmallIcon} viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg">
                                <circle cx="8" cy="8" r="6" stroke="currentColor" strokeWidth="1.5"/>
                                <path d="M8 4.5V8.5L10.5 10" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/>
                              </svg>
                              <span>{formatTimeLabel(appointment.starts_at)}</span>
                            </div>
                            <span className={styles.modeBadge}>
                              {formatModeLabel(appointment.consultation_mode)}
                            </span>
                          </div>

                          <div className={styles.consultationStatusActions}>
                            <span
                              className={`${styles.statusBadge} ${statusClassName}`.trim()}
                            >
                              {formatAppointmentStatus(appointment.status)}
                            </span>
                            <div className={styles.consultationRowActions}>
                              <HealieConsultationActionMenu
                                appointmentHref={appointmentHref}
                                healerName={appointment.healer_name}
                                healerProfileHref={healerProfileHref}
                              />
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })}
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
                    href="/healie/consultations"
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
                      href="/healie/reports"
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
                          <div className={styles.cardHeaderWithStatus}>
                            <div className={styles.cardStatusIndicatorWrap}>
                              {assessment.can_resume ? (
                                <span className={styles.pulsingIndicator} />
                              ) : (
                                <span className={styles.completedIndicator} />
                              )}
                              <h3 className={styles.itemTitle}>
                                {assessment.completed_at
                                  ? "Assessment summary"
                                  : "Assessment in progress"}
                              </h3>
                            </div>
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

                        <blockquote className={styles.itemSummaryQuote}>
                          <p className={`${styles.itemBody} ${styles.lineClamp3}`}>
                            {assessment.summary ??
                              "This session is still underway. Resume it to continue building your summary and next steps."}
                          </p>
                        </blockquote>

                        <div className={styles.inlineActions}>
                          {assessment.can_resume ? (
                            <Link
                              className={styles.inlineLink}
                              href={`/eiva-session?session_id=${assessment.id}`}
                            >
                              Resume session
                            </Link>
                          ) : (
                            <Link
                              className={styles.inlineLink}
                              href={`/healie/report?assessment_session_id=${assessment.id}`}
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
                              Open Eiva chat
                            </Link>
                          ) : null}
                        </div>
                      </article>
                    ))
                  ) : (
                    <PortalEmptyState
                      title="No assessments yet"
                      body="Start your first guided check-in to build your history, reports, and next-step guidance here."
                      primaryHref="/Eiva-session"
                      primaryLabel="Start assessment"
                    />
                  )}
                </div>
              </div>

              <div className={styles.panel}>
                <div className={styles.panelHeader}>
                  <div>
                    <p className={styles.kicker}>Eiva</p>
                    <h2 className={styles.sectionTitle}>Recent chats</h2>
                  </div>
                  <div className={styles.sectionActions}>
                    <span className={styles.countPill}>
                      {dashboard.counts.chats}
                    </span>
                    <Link
                      className={styles.inlineLinkMuted}
                      href="/healie/chats"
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
                          <div className={styles.cardHeaderWithStatus}>
                            <div className={styles.cardStatusIndicatorWrap}>
                              {chat.escalation_recommended ? (
                                <span className={styles.alertIndicator} />
                              ) : (
                                <span className={styles.chatIndicator} />
                              )}
                              <h3 className={styles.itemTitle}>{chat.title}</h3>
                            </div>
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

                        <div className={styles.itemSummaryQuote}>
                          <p className={`${styles.itemBody} ${styles.lineClamp2}`}>
                            {chat.preview ??
                              "This chat is ready for you to continue whenever you need support."}
                          </p>
                        </div>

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
                      body="Complete a guided check-in first, and your Eiva conversations will start collecting here for easy follow-up."
                      primaryHref="/eiva-session"
                      primaryLabel="Start check-in"
                      secondaryHref="/healie/reports"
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
