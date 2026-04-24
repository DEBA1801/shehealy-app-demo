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
  PatientConsultationsIndexData,
  PatientDashboardAppointment,
} from "@/src/features/patient/lib/patientPortal";
import {
  usePatientConsultationsIndexData,
  usePatientPaginatedCollection,
} from "@/src/features/patient/hooks";

type ConsultationView = "next" | "upcoming" | "past";

const CONSULTATION_TABS: Array<{ id: ConsultationView; label: string }> = [
  { id: "next", label: "Next" },
  { id: "upcoming", label: "Upcoming" },
  { id: "past", label: "Past" },
];

type PatientConsultationsIndexPageProps = {
  initialConsultations?: PatientConsultationsIndexData | null;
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
        body: "Once you book support with a doctor, your nearest consultation will stay pinned here for quick access.",
        primaryHref: "/patient/doctors",
        primaryLabel: "Browse doctors",
      };
    case "upcoming":
      return {
        title: "No upcoming consultations",
        body: "Future requested and confirmed sessions will collect here as soon as they are booked.",
        primaryHref: "/patient/doctors",
        primaryLabel: "Browse doctors",
      };
    case "past":
      return {
        title: "No past consultations yet",
        body: "Completed, cancelled, and older consultations will stay here as your care history grows.",
        primaryHref: "/patient/doctors",
        primaryLabel: "Book first consultation",
      };
    default:
      return {
        title: "No consultations yet",
        body: "Book your first consultation to start building your care history.",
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
        ? "Your next consultation is just a click away. Open it for booking details and doctor updates."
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
      return "Track your next, upcoming, and past consultations in one focused space.";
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

export default function PatientConsultationsIndexPage({
  initialConsultations = null,
}: PatientConsultationsIndexPageProps) {
  const router = useRouter();
  const [consultationView, setConsultationView] =
    useState<ConsultationView>("next");
  const {
    loading: consultationsLoading,
    error: consultationsError,
    consultations,
  } = usePatientConsultationsIndexData(
    "/patient/consultations",
    12,
    initialConsultations,
  );
  const upcomingAppointments =
    usePatientPaginatedCollection<PatientDashboardAppointment>({
      endpoint: "/api/patient/appointments",
      nextPath: "/patient/consultations",
      limit: 12,
      query: { bucket: "upcoming" },
      initialData: consultations?.upcoming_appointments,
      skipInitialFetchWhenSeeded: true,
      enabled:
        !consultationsLoading && !consultationsError && Boolean(consultations),
    });
  const pastAppointments =
    usePatientPaginatedCollection<PatientDashboardAppointment>({
      endpoint: "/api/patient/appointments",
      nextPath: "/patient/consultations",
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
  const summaryCards = [
    {
      label: "Next consultation",
      value: nextAppointment
        ? formatDateTime(nextAppointment.starts_at)
        : "None booked",
      note: nextAppointment
        ? `${nextAppointment.doctor_name} • ${formatModeLabel(nextAppointment.consultation_mode)}`
        : "Book a doctor consultation and it will appear here first.",
    },
    {
      label: "Upcoming",
      value: upcomingAppointments.total,
      note:
        upcomingAppointments.total > 0
          ? "Requested and confirmed consultations that are still ahead of you."
          : "No future sessions are booked right now.",
    },
    {
      label: "Past",
      value: pastAppointments.total,
      note:
        pastAppointments.total > 0
          ? "Completed, cancelled, and earlier consultations you can revisit anytime."
          : "Your past consultation history will collect here over time.",
    },
    {
      label: "Total history",
      value: totalAppointments,
      note: "Everything booked with your doctors, across past and future support.",
    },
  ];

  return (
    <main className={styles.shell}>
      <div className={styles.layout}>
        <section className={styles.hero}>
          <div className={styles.heroCopy}>
            <p className={styles.eyebrow}>Consultations</p>
            <h1 className={styles.title}>Your consultation hub</h1>
            <p className={styles.body}>
              Keep your next, upcoming, and past consultations in one place so
              it is easy to open the right appointment without hunting through
              the dashboard.
            </p>
          </div>

          <div className={styles.heroActions}>
            <Link className={styles.primaryAction} href="/patient/doctors">
              Book another consultation
            </Link>
            <Link className={styles.secondaryAction} href="/patient">
              Back to dashboard
            </Link>
          </div>
        </section>

        {loading ? (
          <PortalLoadingState
            title="Loading consultations"
            body="Pulling together your upcoming bookings and past doctor visits."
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
              {summaryCards.map((card) => (
                <article key={card.label} className={styles.summaryMetricCard}>
                  <p className={styles.kicker}>{card.label}</p>
                  <h2 className={styles.summaryMetricValue}>{card.value}</h2>
                  <p className={styles.sectionBody}>{card.note}</p>
                </article>
              ))}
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
                          const statusClassName =
                            getAppointmentStatusClassName(appointment.status);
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
                                  {formatModeLabel(
                                    appointment.consultation_mode,
                                  )}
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
                    <p className={styles.kicker}>Upcoming Appointments</p>
                    <h2 className={styles.sectionTitle}>Appointment Summary</h2>
                  </div>
                </div>

                {nextAppointment ? (
                  <Link
                    href={`/patient/consultations/${nextAppointment.id}`}
                    className={`${styles.itemCard} ${styles.spotlightCard}`.trim()}
                  >
                    <div className={styles.itemTop}>
                      <div>
                        <h3 className={styles.itemTitle}>
                          {nextAppointment.doctor_name}
                        </h3>
                        <p className={styles.itemMeta}>
                          {nextAppointment.doctor_title} •{" "}
                          {formatModeLabel(nextAppointment.consultation_mode)}
                        </p>
                      </div>
                      <span className={styles.itemStamp}>Next</span>
                    </div>

                    <p className={styles.itemBody}>
                      Scheduled for {formatDateTime(nextAppointment.starts_at)}.
                      Open this consultation to review timing, doctor updates,
                      prescription guidance, and any next steps shared with you.
                    </p>
                  </Link>
                ) : (
                  <PortalEmptyState
                    title="No consultation booked"
                    body="Book your next consultation when you are ready for doctor support, medication review, or follow-up guidance."
                    primaryHref="/patient/doctors"
                    primaryLabel="Browse doctors"
                  />
                )}

                <div className={styles.stack}>
                  <article className={styles.itemCard}>
                    <h3 className={styles.itemTitle}>Patient Notice</h3>
                    <p className={styles.itemBody}>
                      Your consultation will be held online via our secure
                      telehealth platform. Make sure you have a stable internet
                      connection and a quiet, private space for your session.
                    </p>
                    <div className={styles.inlineActions}>
                      <Link
                        className={styles.inlineLinkMuted}
                        href="/patient/activity"
                      >
                        Open activity history
                      </Link>
                      <Link className={styles.inlineLinkMuted} href="/patient">
                        Return to dashboard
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
