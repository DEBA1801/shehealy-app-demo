"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";

import styles from "@/src/features/patient/components/PatientConsultationPage.module.css";
import type {
  AppointmentDetail,
  AppointmentRecord,
} from "@/src/shared/lib/appointments";
import {
  clientAuthedFetchJson,
  getClientAccessToken,
} from "@/src/shared/lib/clientSession";

type PatientConsultationPageProps = {
  appointmentId: string;
};

type CancelConsultationApiResponse =
  | { appointment: AppointmentRecord }
  | { error: string };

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

function formatStatusLabel(status: string): string {
  if (status === "no_show") {
    return "Missed";
  }

  return status.replace(/_/g, " ");
}

function formatPrice(
  amount: number | null,
  currency: string | null,
  chargeType: string | null | undefined,
): string {
  if (chargeType === "free") {
    return "Free";
  }

  if (amount !== null && currency) {
    return `${currency} ${amount}`;
  }

  return "Shown on doctor profile";
}

function getStatusMessage(status: string): string {
  switch (status) {
    case "requested":
      return "Your consultation request is saved. The slot is reserved and waiting for confirmation in the care workflow.";
    case "confirmed":
      return "Your consultation is confirmed. Keep this page handy for the timing and doctor details.";
    case "completed":
      return "This consultation is complete and now part of your care history.";
    case "cancelled":
      return "This consultation was cancelled. You can browse doctors again whenever you want to book another slot.";
    case "no_show":
      return "This consultation was marked as missed. If you still want support, choose another available slot.";
    default:
      return "Your consultation details are stored here for quick reference.";
  }
}

function hasVisibleCarePlan(consultation: AppointmentDetail): boolean {
  return Boolean(
    consultation.consultation_note?.prescription_text?.trim() ||
    consultation.consultation_note?.follow_up_plan?.trim(),
  );
}

function canCancelAppointment(appointment: AppointmentRecord): boolean {
  if (!["requested", "confirmed"].includes(appointment.status)) {
    return false;
  }

  const startsAt = new Date(appointment.starts_at).getTime();

  if (Number.isNaN(startsAt)) {
    return false;
  }

  return startsAt > Date.now();
}

export default function PatientConsultationPage({
  appointmentId,
}: PatientConsultationPageProps) {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [consultation, setConsultation] = useState<AppointmentDetail | null>(
    null,
  );
  const [isCancelling, setIsCancelling] = useState(false);
  const [isCancelModalOpen, setIsCancelModalOpen] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionNotice, setActionNotice] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    async function loadConsultation() {
      setLoading(true);
      setError(null);
      setActionError(null);
      setActionNotice(null);

      try {
        if (!appointmentId.trim()) {
          throw new Error("No consultation was selected.");
        }

        const data: AppointmentDetail = await clientAuthedFetchJson(
          `/api/patient/appointments/${encodeURIComponent(appointmentId)}`,
          {
            onMissingSession: () => {
              router.replace(
                `/auth?next=${encodeURIComponent(
                  `/patient/consultations/${appointmentId}`,
                )}`,
              );
            },
            defaultErrorMessage: "Failed to load your consultation details.",
          },
        );

        if (!active) {
          return;
        }

        setConsultation(data);
      } catch (caughtError) {
        if (!active) {
          return;
        }

        setError(
          caughtError instanceof Error
            ? caughtError.message
            : "Something went wrong while loading your consultation.",
        );
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    void loadConsultation();

    return () => {
      active = false;
    };
  }, [appointmentId, router]);

  const doctorProfileHref = useMemo(() => {
    if (!consultation?.doctor.slug) {
      return "/patient/doctors";
    }

    return `/patient/doctors/${consultation.doctor.slug}`;
  }, [consultation]);

  const canCancel = consultation
    ? canCancelAppointment(consultation.appointment)
    : false;

  async function handleCancelAppointment() {
    if (!consultation || !canCancel || isCancelling) {
      return;
    }

    setIsCancelling(true);
    setActionError(null);
    setActionNotice(null);

    try {
      const accessToken = await getClientAccessToken();

      if (!accessToken) {
        router.replace(
          `/auth?next=${encodeURIComponent(
            `/patient/consultations/${appointmentId}`,
          )}`,
        );
        return;
      }

      const response = await fetch(
        `/api/patient/appointments/${encodeURIComponent(appointmentId)}`,
        {
          method: "PATCH",
          headers: {
            Authorization: `Bearer ${accessToken}`,
          },
        },
      );

      const data = (await response.json()) as CancelConsultationApiResponse;

      if (!response.ok || "error" in data) {
        throw new Error(
          "error" in data ? data.error : "Failed to cancel your consultation.",
        );
      }

      setConsultation((current) =>
        current
          ? {
              ...current,
              appointment: data.appointment,
            }
          : current,
      );
      setIsCancelModalOpen(false);
      setActionNotice(
        "Your consultation has been cancelled. The reserved slot is available for booking again.",
      );
      router.refresh();
    } catch (caughtError) {
      setActionError(
        caughtError instanceof Error
          ? caughtError.message
          : "Something went wrong while cancelling your consultation.",
      );
    } finally {
      setIsCancelling(false);
    }
  }

  return (
    <main className={styles.shell}>
      <div className={styles.layout}>
        <section className={styles.hero}>
          <div>
            <p className={styles.eyebrow}>Consultation</p>
            <h1 className={styles.title}>Your consultation details</h1>
            <p className={styles.body}>
              Review the scheduled time, doctor information, booking notes, and
              next step for this support appointment.
            </p>
          </div>

          <div className={styles.heroActionGroup}>
            <div className={styles.heroActions}>
              <Link className={styles.secondaryAction} href="/patient">
                Back to portal
              </Link>
              <Link
                className={styles.primaryAction}
                scroll
                href={doctorProfileHref}
              >
                View doctor
              </Link>
              {canCancel ? (
                <button
                  className={styles.dangerAction}
                  type="button"
                  onClick={() => {
                    setIsCancelModalOpen(true);
                  }}
                  disabled={isCancelling}
                >
                  {isCancelling ? "Cancelling..." : "Cancel booking"}
                </button>
              ) : null}
            </div>

            {actionNotice ? (
              <p className={styles.successMessage}>{actionNotice}</p>
            ) : null}

            {actionError ? (
              <p className={styles.errorMessage}>{actionError}</p>
            ) : null}
          </div>
        </section>

        {loading ? (
          <section className={styles.infoCard}>
            <h2 className={styles.sectionTitle}>Loading consultation</h2>
            <p className={styles.sectionBody}>
              Pulling together the timing, doctor profile, and booking
              information.
            </p>
          </section>
        ) : null}

        {!loading && error ? (
          <section className={`${styles.infoCard} ${styles.errorCard}`}>
            <h2 className={styles.sectionTitle}>Consultation issue</h2>
            <p className={styles.sectionBody}>{error}</p>
          </section>
        ) : null}

        {!loading && !error && consultation ? (
          <>
            <section className={styles.summaryCard}>
              <div className={styles.summaryMeta}>
                <span className={styles.metaPill}>
                  Status: {formatStatusLabel(consultation.appointment.status)}
                </span>
                <span className={styles.metaPill}>
                  Mode:{" "}
                  {formatModeLabel(consultation.appointment.consultation_mode)}
                </span>
                <span className={styles.metaPill}>
                  Booked: {formatDateTime(consultation.appointment.booked_at)}
                </span>
              </div>

              <div className={styles.summaryBody}>
                <p className={styles.kicker}>Overview</p>
                <h2 className={styles.sectionTitle}>
                  {consultation.doctor.name}
                </h2>
                <p className={styles.longBody}>
                  {consultation.doctor.title}
                  {consultation.doctor.specialization
                    ? ` • ${consultation.doctor.specialization}`
                    : ""}
                </p>
              </div>

              <div className={styles.calloutRow}>
                <div className={styles.calloutCard}>
                  <p className={styles.calloutLabel}>Appointment Status</p>
                  <p className={styles.calloutText}>
                    {getStatusMessage(consultation.appointment.status)}
                  </p>
                </div>
              </div>
            </section>

            <section className={styles.grid}>
              <article className={styles.card}>
                <p className={styles.kicker}>Schedule</p>
                <h2 className={styles.sectionTitle}>Timing and booking info</h2>
                <div className={styles.detailList}>
                  <div className={styles.detailRow}>
                    <span className={styles.detailLabel}>Starts</span>
                    <span className={styles.detailValue}>
                      {formatDateTime(consultation.appointment.starts_at)}
                    </span>
                  </div>
                  <div className={styles.detailRow}>
                    <span className={styles.detailLabel}>Ends</span>
                    <span className={styles.detailValue}>
                      {formatDateTime(consultation.appointment.ends_at)}
                    </span>
                  </div>
                  <div className={styles.detailRow}>
                    <span className={styles.detailLabel}>Mode</span>
                    <span className={styles.detailValue}>
                      {formatModeLabel(
                        consultation.appointment.consultation_mode,
                      )}
                    </span>
                  </div>
                  <div className={styles.detailRow}>
                    <span className={styles.detailLabel}>Booking notes</span>
                    <span className={styles.detailValue}>
                      {consultation.appointment.booking_notes?.trim() ||
                        "No booking notes were added for this consultation."}
                    </span>
                  </div>
                </div>
              </article>

              <article className={styles.card}>
                <p className={styles.kicker}>Doctor</p>
                <h2 className={styles.sectionTitle}>Doctor Profile</h2>
                <div className={styles.detailList}>
                  <div className={styles.detailRow}>
                    <span className={styles.detailLabel}>Experience</span>
                    <span className={styles.detailValue}>
                      {consultation.doctor.experience_years
                        ? `${consultation.doctor.experience_years} years`
                        : "Verified doctor"}
                    </span>
                  </div>
                  <div className={styles.detailRow}>
                    <span className={styles.detailLabel}>Languages</span>
                    <span className={styles.detailValue}>
                      {consultation.doctor.languages.length > 0
                        ? consultation.doctor.languages.join(", ")
                        : "Not listed"}
                    </span>
                  </div>
                  <div className={styles.detailRow}>
                    <span className={styles.detailLabel}>Modes offered</span>
                    <span className={styles.detailValue}>
                      {consultation.doctor.consultation_modes
                        .map((mode) => formatModeLabel(mode))
                        .join(", ")}
                    </span>
                  </div>
                  <div className={styles.detailRow}>
                    <span className={styles.detailLabel}>Location</span>
                    <span className={styles.detailValue}>
                      {consultation.doctor.city ?? "Online"}
                    </span>
                  </div>
                  <div className={styles.detailRow}>
                    <span className={styles.detailLabel}>Fee</span>
                    <span className={styles.detailValue}>
                      {formatPrice(
                        consultation.appointment.price_amount,
                        consultation.appointment.currency,
                        consultation.appointment.consultation_charge_type,
                      )}
                    </span>
                  </div>
                </div>
              </article>
            </section>

            <section className={styles.card}>
              <p className={styles.kicker}>Context</p>
              <h2 className={styles.sectionTitle}>About this consultation</h2>
              <p className={styles.longBody}>
                {consultation.doctor.bio?.trim() ||
                  "This verified doctor is available for follow-up support through the SheHealy patient portal."}
              </p>

              <div className={styles.heroActions}>
                <Link
                  className={styles.inlineLink}
                  scroll
                  href={doctorProfileHref}
                >
                  Open doctor profile
                </Link>
                <Link
                  className={styles.inlineLinkMuted}
                  href="/patient/doctors"
                >
                  Browse other doctors
                </Link>
              </div>
            </section>

            <section className={styles.card}>
              <p className={styles.kicker}>Care plan</p>
              <h2 className={styles.sectionTitle}>
                Prescription and follow-up
              </h2>
              {hasVisibleCarePlan(consultation) ? (
                <div className={styles.detailList}>
                  <div className={styles.detailRow}>
                    <span className={styles.detailLabel}>Prescription</span>
                    <span className={styles.detailValue}>
                      {consultation.consultation_note?.prescription_text?.trim() ||
                        "Not added"}
                    </span>
                  </div>
                  <div className={styles.detailRow}>
                    <span className={styles.detailLabel}>Follow-up plan</span>
                    <span className={styles.detailValue}>
                      {consultation.consultation_note?.follow_up_plan?.trim() ||
                        "Not added"}
                    </span>
                  </div>
                  <div className={styles.detailRow}>
                    <span className={styles.detailLabel}>Last updated</span>
                    <span className={styles.detailValue}>
                      {formatDateTime(
                        consultation.consultation_note?.updated_at ?? null,
                      )}
                    </span>
                  </div>
                </div>
              ) : (
                <p className={styles.longBody}>
                  {consultation.appointment.status === "completed"
                    ? "Your doctor has not added a prescription or follow-up plan yet."
                    : "Prescription details and follow-up guidance will appear here after your consultation."}
                </p>
              )}
            </section>
          </>
        ) : null}
      </div>

      {isCancelModalOpen && consultation ? (
        <div
          className={styles.modalOverlay}
          role="dialog"
          aria-modal="true"
          aria-labelledby="cancel-consultation-title"
        >
          <div className={styles.modalCard}>
            <p className={styles.kicker}>Cancel consultation</p>
            <h2 id="cancel-consultation-title" className={styles.sectionTitle}>
              Cancel this consultation?
            </h2>
            <p className={styles.longBody}>
              The reserved slot will be released for booking again. You can
              always choose another time later from the doctor’s profile.
            </p>

            <div className={styles.modalSummary}>
              <div className={styles.detailRow}>
                <span className={styles.detailLabel}>Doctor</span>
                <span className={styles.detailValue}>
                  {consultation.doctor.name}
                </span>
              </div>
              <div className={styles.detailRow}>
                <span className={styles.detailLabel}>Starts</span>
                <span className={styles.detailValue}>
                  {formatDateTime(consultation.appointment.starts_at)}
                </span>
              </div>
              <div className={styles.detailRow}>
                <span className={styles.detailLabel}>Mode</span>
                <span className={styles.detailValue}>
                  {formatModeLabel(consultation.appointment.consultation_mode)}
                </span>
              </div>
            </div>

            <div className={styles.modalActions}>
              <button
                className={styles.secondaryAction}
                type="button"
                onClick={() => {
                  setIsCancelModalOpen(false);
                }}
                disabled={isCancelling}
              >
                Keep booking
              </button>
              <button
                className={styles.dangerAction}
                type="button"
                onClick={() => {
                  void handleCancelAppointment();
                }}
                disabled={isCancelling}
              >
                {isCancelling ? "Cancelling..." : "Yes, cancel booking"}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </main>
  );
}
