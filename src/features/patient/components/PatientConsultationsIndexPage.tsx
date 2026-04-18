"use client";

import Link from "next/link";
import { useMemo, useState } from "react";

import styles from "@/src/features/patient/components/PatientPortalPage.module.css";
import {
  PortalEmptyState,
  PortalLoadingState,
} from "@/src/features/patient/components/PatientPortalStates";
import type { PatientDashboardAppointment } from "@/src/features/patient/lib/patientPortal";
import {
  usePatientConsultationsIndexData,
  usePatientPaginatedCollection,
} from "@/src/features/patient/hooks";

type ConsultationView = "next" | "upcoming" | "past";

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

function getAppointmentBody(
  appointment: PatientDashboardAppointment,
  view: ConsultationView,
  isNext: boolean,
): string {
  if (isNext) {
    return `Your nearest consultation is scheduled for ${formatDateTime(
      appointment.starts_at,
    )}. Open it for booking details, doctor updates, and prescription guidance.`;
  }

  if (appointment.booking_notes?.trim()) {
    return appointment.booking_notes;
  }

  if (view === "past") {
    return "This consultation is part of your support history and stays here for easy reference whenever you need it.";
  }

  return "Your consultation has been reserved. Booking details and doctor updates will continue to appear in your patient portal.";
}

export default function PatientConsultationsIndexPage() {
  const [consultationView, setConsultationView] =
    useState<ConsultationView>("next");
  const {
    loading: consultationsLoading,
    error: consultationsError,
    consultations,
  } = usePatientConsultationsIndexData("/patient/consultations", 12);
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

                <div className={styles.filterRow}>
                  {(
                    [
                      ["next", "Next"],
                      ["upcoming", "Upcoming"],
                      ["past", "Past"],
                    ] as Array<[ConsultationView, string]>
                  ).map(([value, label]) => (
                    <button
                      key={value}
                      type="button"
                      className={`${styles.filterChip} ${
                        consultationView === value
                          ? styles.filterChipActive
                          : ""
                      }`.trim()}
                      onClick={() => setConsultationView(value)}
                      aria-pressed={consultationView === value}
                    >
                      {label}
                    </button>
                  ))}
                </div>

                <div className={styles.stack}>
                  {visibleConsultations.length > 0 ? (
                    visibleConsultations.map((appointment, index) => (
                      <article key={appointment.id} className={styles.itemCard}>
                        <div className={styles.itemTop}>
                          <div>
                            <h3 className={styles.itemTitle}>
                              {appointment.doctor_name}
                            </h3>
                            <p className={styles.itemMeta}>
                              {appointment.doctor_title} •{" "}
                              {formatModeLabel(appointment.consultation_mode)} •{" "}
                              {formatAppointmentStatus(appointment.status)}
                            </p>
                          </div>
                          <span className={styles.itemStamp}>
                            {consultationView === "next" && index === 0
                              ? "Next"
                              : formatDateTime(appointment.starts_at)}
                          </span>
                        </div>

                        <p className={styles.itemBody}>
                          {getAppointmentBody(
                            appointment,
                            consultationView,
                            consultationView === "next" && index === 0,
                          )}
                        </p>

                        <div className={styles.inlineActions}>
                          <Link
                            className={styles.inlineLink}
                            href={`/patient/consultations/${appointment.id}`}
                          >
                            Open consultation
                          </Link>
                          <Link
                            className={styles.inlineLinkMuted}
                            href={
                              appointment.doctor_slug
                                ? `/patient/doctors/${appointment.doctor_slug}`
                                : "/patient/doctors"
                            }
                          >
                            View doctor
                          </Link>
                        </div>
                      </article>
                    ))
                  ) : (
                    <PortalEmptyState
                      title={emptyConsultationState.title}
                      body={emptyConsultationState.body}
                      primaryHref={emptyConsultationState.primaryHref}
                      primaryLabel={emptyConsultationState.primaryLabel}
                      secondaryHref={emptyConsultationState.secondaryHref}
                      secondaryLabel={emptyConsultationState.secondaryLabel}
                    />
                  )}
                </div>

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
