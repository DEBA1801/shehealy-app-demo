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
  HealieConsultationsIndexData,
  HealieDashboardAppointment,
} from "@/src/features/healie/lib/healiePortal";
import {
  useHealieConsultationsIndexData,
  useHealiePaginatedCollection,
} from "@/src/features/healie/hooks";

type ConsultationView = "next" | "upcoming" | "past";

const CONSULTATION_TABS: Array<{ id: ConsultationView; label: string }> = [
  { id: "next", label: "Next" },
  { id: "upcoming", label: "Upcoming" },
  { id: "past", label: "Past" },
];

type HealieConsultationsIndexPageProps = {
  initialConsultations?: HealieConsultationsIndexData | null;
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
        body: "Once you book support with a healer, your nearest consultation will stay pinned here for quick access.",
        primaryHref: "/healie/healers",
        primaryLabel: "Browse healers",
      };
    case "upcoming":
      return {
        title: "No upcoming consultations",
        body: "Future requested and confirmed sessions will collect here as soon as they are booked.",
        primaryHref: "/healie/healers",
        primaryLabel: "Browse healers",
      };
    case "past":
      return {
        title: "No past consultations yet",
        body: "Completed, cancelled, and older consultations will stay here as your care history grows.",
        primaryHref: "/healie/healers",
        primaryLabel: "Book first consultation",
      };
    default:
      return {
        title: "No consultations yet",
        body: "Book your first consultation to start building your care history.",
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
        ? "Your closest upcoming consultation. Select it below to join the video session or view notes."
        : "No next consultation booked yet.";
    case "upcoming":
      return `You have ${params.upcomingCount} upcoming session${
        params.upcomingCount === 1 ? "" : "s"
      } currently scheduled or pending.`;
    case "past":
      return `You have completed ${params.pastCount} session${
        params.pastCount === 1 ? "" : "s"
      } in your care history.`;
    default:
      return "Review your care history and manage appointments.";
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

export default function HealieConsultationsIndexPage({
  initialConsultations = null,
}: HealieConsultationsIndexPageProps) {
  const router = useRouter();
  const [consultationView, setConsultationView] =
    useState<ConsultationView>("next");
  const {
    loading: consultationsLoading,
    error: consultationsError,
    consultations,
  } = useHealieConsultationsIndexData(
    "/healie/consultations",
    12,
    initialConsultations,
  );
  const upcomingAppointments =
    useHealiePaginatedCollection<HealieDashboardAppointment>({
      endpoint: "/api/healie/appointments",
      nextPath: "/healie/consultations",
      limit: 12,
      query: { bucket: "upcoming" },
      initialData: consultations?.upcoming_appointments,
      skipInitialFetchWhenSeeded: true,
      enabled:
        !consultationsLoading && !consultationsError && Boolean(consultations),
    });
  const pastAppointments =
    useHealiePaginatedCollection<HealieDashboardAppointment>({
      endpoint: "/api/healie/appointments",
      nextPath: "/healie/consultations",
      limit: 12,
      query: { bucket: "past" },
      initialData: consultations?.past_appointments,
      skipInitialFetchWhenSeeded: true,
      enabled:
        !consultationsLoading && !consultationsError && Boolean(consultations),
    });
  const loading =
    consultationsLoading ||
    (Boolean(consultations) &&
      (upcomingAppointments.loading || pastAppointments.loading));
  const error =
    consultationsError ?? upcomingAppointments.error ?? pastAppointments.error;
  const nextAppointment = upcomingAppointments.items[0] ?? null;
  const totalAppointments = upcomingAppointments.total + pastAppointments.total;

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
    upcomingCount: upcomingAppointments.total,
    pastCount: pastAppointments.total,
    nextAppointment,
  });

  const consultationCount = getConsultationCount({
    view: consultationView,
    nextAppointment,
    upcomingCount: upcomingAppointments.total,
    pastCount: pastAppointments.total,
  });

  const emptyConsultationState = getConsultationEmptyState(consultationView);

  return (
    <main className={styles.shell}>
      <div className={styles.layout}>
        <section className={`${styles.hero} ${styles.dashboardHeroClean}`}>
          <div className={styles.heroCopy}>
            <p className={styles.eyebrow}>Consultations</p>
            <h1 className={styles.title}>Your Consultation Hub</h1>
            <p className={styles.body}>
              Manage your healer appointments, view prescriptions, and join secure telehealth sessions.
            </p>
          </div>

          <div className={styles.heroActions}>
            <Link className={styles.primaryAction} href="/healie/healers">
              Book another consultation
            </Link>
            <Link className={styles.secondaryAction} href="/healie">
              Back to dashboard
            </Link>
          </div>
        </section>

        {loading ? (
          <PortalLoadingState
            title="Loading consultations"
            body="Pulling together your upcoming bookings and past healer visits."
          />
        ) : null}

        {!loading && error ? (
          <section className={`${styles.infoCard} ${styles.errorCard}`}>
            <h2 className={styles.sectionTitle}>Consultations issue</h2>
            <p className={styles.sectionBody}>{error}</p>
          </section>
        ) : null}

        {!loading && !error ? (
          <>
            <section className={styles.summaryCardGrid}>
              {/* Card 1: Next Session */}
              <article className={styles.summaryMetricCard}>
                <div className={styles.metricCardHeader}>
                  <p className={styles.kicker}>Next Session</p>
                  {nextAppointment && (
                    <span className={styles.livePulseDot} />
                  )}
                </div>
                {nextAppointment ? (
                  <div className={styles.metricCardContent}>
                    <h2 className={styles.nextSessionTime}>
                      {formatTimeLabel(nextAppointment.starts_at)}
                    </h2>
                    <p className={styles.nextSessionDate}>
                      {formatDateLabel(nextAppointment.starts_at)}
                    </p>
                    <p className={styles.nextSessionHealer}>
                      {nextAppointment.healer_name} • {formatModeLabel(nextAppointment.consultation_mode)}
                    </p>
                    <Link
                      href={`/healie/consultations/${nextAppointment.id}`}
                      className={styles.metricCardAction}
                    >
                      View Details
                    </Link>
                  </div>
                ) : (
                  <div className={styles.metricCardContent}>
                    <h2 className={styles.summaryMetricValue}>None</h2>
                    <p className={styles.metricCardDescription}>
                      No upcoming sessions scheduled.
                    </p>
                    <Link href="/healie/healers" className={styles.metricCardAction}>
                      Book Now
                    </Link>
                  </div>
                )}
              </article>

              {/* Card 2: Upcoming Count */}
              <article className={styles.summaryMetricCard}>
                <p className={styles.kicker}>Upcoming Sessions</p>
                <div className={styles.metricCardContent}>
                  <h2 className={styles.summaryMetricValue}>
                    {upcomingAppointments.total}
                  </h2>
                  <p className={styles.metricCardDescription}>
                    {upcomingAppointments.total > 0
                      ? `${upcomingAppointments.total} active booking${upcomingAppointments.total === 1 ? "" : "s"} scheduled.`
                      : "No future consultations booked."}
                  </p>
                </div>
              </article>

              {/* Card 3: Completed History */}
              <article className={styles.summaryMetricCard}>
                <p className={styles.kicker}>Completed Care</p>
                <div className={styles.metricCardContent}>
                  <h2 className={styles.summaryMetricValue}>
                    {pastAppointments.total}
                  </h2>
                  <p className={styles.metricCardDescription}>
                    {pastAppointments.total > 0
                      ? `${pastAppointments.total} completed session${pastAppointments.total === 1 ? "" : "s"} in your file.`
                      : "No completed care history yet."}
                  </p>
                </div>
              </article>
            </section>

            <section className={styles.secondaryGrid}>
              <section className={styles.panel}>
                <div className={styles.panelHeader}>
                  <div>
                    <p className={styles.kicker}>Browse</p>
                    <h2 className={styles.sectionTitle}>
                      Your Consultation timeline
                    </h2>
                    <p className={styles.sectionBody}>{consultationIntro}</p>
                  </div>
                  <span className={styles.countPill}>{consultationCount}</span>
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
                          upcomingCount: upcomingAppointments.total,
                          pastCount: pastAppointments.total,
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
                          <th>Healer</th>
                          <th>Date &amp; Time</th>
                          <th>Status</th>
                          <th>Mode</th>
                          <th>Actions</th>
                        </tr>
                      </thead>
                      <tbody>
                        {visibleConsultations.map((appointment) => {
                          const healerProfileHref = appointment.healer_slug
                            ? `/healie/healers/${appointment.healer_slug}`
                            : "/healie/healers";
                          const statusClassName =
                            getAppointmentStatusClassName(appointment.status);
                          const appointmentHref = `/healie/consultations/${appointment.id}`;

                          return (
                            <tr
                              key={appointment.id}
                              className={styles.consultationTableInteractiveRow}
                              role="link"
                              tabIndex={0}
                              aria-label={`Open appointment details for ${appointment.healer_name}`}
                              onClick={() => {
                                router.push(appointmentHref);
                              }}
                              onKeyDown={(event) => {
                                if (
                                  event.key !== "Enter" &&
                                  event.key !== " "
                                ) {
                                  return;
                                }

                                event.preventDefault();
                                router.push(appointmentHref);
                              }}
                              onMouseEnter={() => {
                                router.prefetch(appointmentHref);
                              }}
                            >
                              <td data-label="Healer">
                                <div className={styles.consultationIdentityCell}>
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
                                  <div>
                                    <p className={styles.consultationCellTitle}>
                                      {appointment.healer_name}
                                    </p>
                                    <p className={styles.consultationCellMeta}>
                                      {appointment.healer_title}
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
                                  {formatModeLabel(
                                    appointment.consultation_mode,
                                  )}
                                </span>
                              </td>
                              <td data-label="Actions">
                                <div className={styles.consultationRowActions}>
                                  <HealieConsultationActionMenu
                                    appointmentHref={appointmentHref}
                                    healerName={appointment.healer_name}
                                    healerProfileHref={healerProfileHref}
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

              <aside className={styles.panel}>
                <div className={styles.panelHeader}>
                  <div>
                    <p className={styles.kicker}>Preparation</p>
                    <h2 className={styles.sectionTitle}>Checklist</h2>
                  </div>
                </div>

                <article className={styles.checklistCard}>
                  <h3 className={styles.checklistTitle}>Preparing for your Session</h3>
                  <ul className={styles.checklistList}>
                    <li>
                      <span className={styles.checkIcon}>⚡</span>
                      <span>Stable internet connection</span>
                    </li>
                    <li>
                      <span className={styles.checkIcon}>🎥</span>
                      <span>Camera & microphone tested</span>
                    </li>
                    <li>
                      <span className={styles.checkIcon}>🤫</span>
                      <span>Quiet, private space</span>
                    </li>
                  </ul>
                  <p className={styles.checklistHelpText}>
                    Make sure to test your video access 10 minutes prior to the scheduled start time.
                  </p>
                </article>

                <div className={styles.stack}>
                  <article className={styles.itemCard}>
                    <h3 className={styles.itemTitle}>Need Help?</h3>
                    <p className={styles.itemBody}>
                      If you experience connection problems, contact support or review our refund policy.
                    </p>
                    <div className={styles.inlineActions}>
                      <Link
                        className={styles.inlineLinkMuted}
                        href="/healie/activity"
                      >
                        Activity History
                      </Link>
                      <Link className={styles.inlineLinkMuted} href="/healie">
                        Return to Dashboard
                      </Link>
                    </div>
                  </article>
                </div>
              </aside>
            </section>
          </>
        ) : null}
      </div>
    </main>
  );
}
