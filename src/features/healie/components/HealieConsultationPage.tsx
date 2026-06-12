"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";

import styles from "@/src/features/healie/components/HealieConsultationPage.module.css";
import type {
  AppointmentDetail,
  AppointmentRecord,
} from "@/src/shared/lib/appointments";
import {
  canHealieRequestAppointmentCancellation,
  getHealieAppointmentStatusMessage,
  hasPendingHealieCancellationRequest,
} from "@/src/shared/lib/appointmentCancellation";
import {
  clientAuthedFetchJson,
  getClientAccessToken,
} from "@/src/shared/lib/clientSession";
import {
  cacheHealieConsultationPreview,
  readCachedHealieConsultation,
} from "@/src/features/healie/lib/consultationPreviewCache";
import { hasInitialHealieConsultationDetailData } from "@/src/features/healie/lib/healiePortalInitialState";

type HealieConsultationPageProps = {
  appointmentId: string;
  initialConsultation?: AppointmentDetail | null;
};

type CancelConsultationApiResponse =
  | { appointment: AppointmentRecord }
  | { error: string };

type PrescriptionMedicationRow = {
  medicine: string;
  dosage: string;
  frequency: string;
  duration: string;
};

type PaymentStatusTone = "success" | "pending" | "danger" | "muted";

type PaymentStatusMeta = {
  label: string;
  tone: PaymentStatusTone;
};

type PaymentDetailRow = {
  label: string;
  value: string;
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

  return "Shown on healer profile";
}

function formatSubunitPrice(amountSubunits: number, currency: string): string {
  const amount = amountSubunits / 100;

  try {
    return new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency,
    }).format(amount);
  } catch {
    return `${currency} ${amount.toFixed(2)}`;
  }
}

function getPaymentStatusMeta(
  consultation: AppointmentDetail,
): PaymentStatusMeta {
  const { appointment } = consultation;
  const payment = consultation.payment ?? null;

  if (appointment.consultation_charge_type === "free") {
    return {
      label: "No payment required",
      tone: "success",
    };
  }

  switch (payment?.status) {
    case "captured":
      return {
        label: "Paid",
        tone: "success",
      };
    case "checkout_verified":
      return {
        label: "Payment verifying",
        tone: "pending",
      };
    case "order_created":
      return {
        label: "Payment pending",
        tone: "pending",
      };
    case "failed":
      return {
        label: "Payment failed",
        tone: "danger",
      };
    case "expired":
      return {
        label: "Payment expired",
        tone: "danger",
      };
  }

  switch (appointment.status) {
    case "confirmed":
    case "completed":
    case "no_show":
      return {
        label: "Paid",
        tone: "success",
      };
    case "requested":
      return {
        label: "Payment verifying",
        tone: "pending",
      };
    case "payment_pending":
      return {
        label: "Payment pending",
        tone: "pending",
      };
    case "payment_failed":
      return {
        label: "Payment failed",
        tone: "danger",
      };
    case "payment_expired":
      return {
        label: "Payment expired",
        tone: "danger",
      };
    case "cancelled":
      return {
        label: "Payment not completed",
        tone: "muted",
      };
    default:
      return {
        label: "Payment details pending",
        tone: "pending",
      };
  }
}

function getPaymentStatusToneClass(tone: PaymentStatusTone): string {
  switch (tone) {
    case "success":
      return styles.paymentStatusSuccess;
    case "pending":
      return styles.paymentStatusPending;
    case "danger":
      return styles.paymentStatusDanger;
    case "muted":
      return styles.paymentStatusMuted;
  }
}

function getAppointmentStatusPillClass(status: string): string {
  switch (status) {
    case "completed":
      return styles.metaPillCompleted;
    default:
      return "";
  }
}

function formatPaymentReference(
  consultation: AppointmentDetail,
): string {
  const payment = consultation.payment ?? null;

  if (!payment) {
    return consultation.appointment.consultation_charge_type === "paid"
      ? "Created when checkout starts"
      : "Not needed";
  }

  if (payment.razorpay_payment_id) {
    return `Payment ${payment.razorpay_payment_id}`;
  }

  return `Order ${payment.razorpay_order_id}`;
}

function formatPaymentTiming(consultation: AppointmentDetail): string {
  const payment = consultation.payment ?? null;

  if (consultation.appointment.consultation_charge_type === "free") {
    return "Not applicable";
  }

  if (!payment) {
    return "Awaiting checkout details";
  }

  switch (payment.status) {
    case "captured":
      return `Paid ${formatDateTime(payment.captured_at ?? payment.updated_at)}`;
    case "checkout_verified":
      return `Verified ${formatDateTime(payment.updated_at)}; Razorpay capture is syncing.`;
    case "order_created":
      return `Payment hold expires ${formatDateTime(payment.expires_at)}`;
    case "failed":
      return `Failed ${formatDateTime(payment.failed_at ?? payment.updated_at)}`;
    case "expired":
      return `Expired ${formatDateTime(payment.expires_at)}`;
  }
}

function getPaymentDetailRows(
  consultation: AppointmentDetail,
  paymentStatus: PaymentStatusMeta,
): PaymentDetailRow[] {
  const payment = consultation.payment ?? null;
  const { appointment } = consultation;

  return [
    {
      label: "Payment amount",
      value: payment
        ? formatSubunitPrice(payment.amount_subunits, payment.currency)
        : formatPrice(
            appointment.price_amount,
            appointment.currency,
            appointment.consultation_charge_type,
          ),
    },
    {
      label: "Payment status",
      value: paymentStatus.label,
    },
    {
      label: "Payment source",
      value:
        payment?.payment_source_label ??
        (payment
          ? "Razorpay source details are syncing"
          : appointment.consultation_charge_type === "paid"
            ? "Available after payment capture"
            : "No gateway payment"),
    },
    {
      label: "Payment reference",
      value: formatPaymentReference(consultation),
    },
    {
      label: "Payment timing",
      value: formatPaymentTiming(consultation),
    },
  ];
}

function getStatusMessage(appointment: AppointmentRecord): string {
  const pendingCancellationMessage = getHealieAppointmentStatusMessage({
    status: appointment.status,
    healie_cancellation_requested_at:
      appointment.healie_cancellation_requested_at,
  });

  if (pendingCancellationMessage) {
    return pendingCancellationMessage;
  }

  switch (appointment.status) {
    case "payment_pending":
      return "Your slot is held while Razorpay payment is being completed. It will reopen automatically if payment is not finished in time.";
    case "requested":
      return "Your payment was verified. Razorpay confirmation is pending before the consultation is confirmed.";
    case "confirmed":
      return "Your consultation is confirmed. Keep this page handy for the timing and healer details.";
    case "completed":
      return "This consultation is complete and now part of your care history.";
    case "cancelled":
      return "This consultation was cancelled. You can browse healers again whenever you want to book another slot.";
    case "no_show":
      return "This consultation was marked as missed. If you still want support, choose another available slot.";
    case "payment_failed":
      return "Payment did not go through, so this slot has been released. Choose another available slot whenever you are ready.";
    case "payment_expired":
      return "The payment window expired and the slot was released. You can choose the slot again if it is still available.";
    default:
      return "Your consultation details are stored here for quick reference.";
  }
}

function getVideoAccessMessage(consultation: AppointmentDetail): string | null {
  if (consultation.appointment.consultation_mode !== "video") {
    return null;
  }

  if (consultation.video_access.can_join) {
    return null;
  }

  switch (consultation.video_access.blocked_reason) {
    case "payment_pending":
      return "Video access opens after payment is verified for this appointment.";
    case "payment_failed":
      return "Video access is unavailable because payment failed.";
    case "payment_expired":
      return "Video access is unavailable because the payment window expired.";
    case "appointment_cancelled":
      return "Video access is closed because this appointment was cancelled.";
    case "appointment_missed":
      return "Video access is closed because this appointment was marked missed.";
    case "appointment_ended":
      return "Video access is closed because the consultation has ended.";
    case "appointment_not_ready":
      return "Video access opens once this appointment is ready for consultation.";
    case "not_video_appointment":
    default:
      return null;
  }
}

function hasVisibleCarePlan(consultation: AppointmentDetail): boolean {
  const note = consultation.consultation_note;

  return Boolean(
    note &&
      [
        note.note_text,
        note.prescription_text,
        note.follow_up_plan,
        note.presenting_concern,
        note.clinical_observations,
        note.care_plan,
        note.follow_up_at,
      ].some((value) => value?.trim()),
  );
}

function parsePrescriptionMedicationRows(
  value: string | null,
): PrescriptionMedicationRow[] {
  if (!value?.trim()) {
    return [];
  }

  return value
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const normalized = line.replace(/^[-*]\s*/, "");
      let parts = normalized.split("|").map((part) => part.trim());

      if (parts.length < 4) {
        parts = normalized.split(",").map((part) => part.trim());
      }

      if (parts[0]?.toLowerCase() === "medicine") {
        return null;
      }

      if (parts.length >= 4) {
        return {
          medicine: parts[0] ?? "",
          dosage: parts[1] ?? "",
          frequency: parts[2] ?? "",
          duration: parts[3] ?? "",
        };
      }

      return {
        medicine: normalized,
        dosage: "",
        frequency: "",
        duration: "",
      };
    })
    .filter((row): row is PrescriptionMedicationRow => row !== null);
}

function truncateText(value: string, maxLength: number): string {
  return value.length > maxLength ? `${value.slice(0, maxLength - 3)}...` : value;
}

function canRequestCancellation(appointment: AppointmentRecord): boolean {
  return canHealieRequestAppointmentCancellation({
    status: appointment.status,
    starts_at: appointment.starts_at,
    healie_cancellation_requested_at:
      appointment.healie_cancellation_requested_at,
  });
}

export default function HealieConsultationPage({
  appointmentId,
  initialConsultation = null,
}: HealieConsultationPageProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const hasPaymentSuccessNotice = searchParams.get("payment") === "success";
  const seededConsultation = hasInitialHealieConsultationDetailData(
    initialConsultation,
  )
    ? initialConsultation
    : readCachedHealieConsultation(appointmentId, {
        includeSessionStorage: false,
      });
  const [loading, setLoading] = useState(!seededConsultation);
  const [error, setError] = useState<string | null>(null);
  const [consultation, setConsultation] = useState<AppointmentDetail | null>(
    seededConsultation,
  );
  const consultationRef = useRef<AppointmentDetail | null>(seededConsultation);
  const [isCancelling, setIsCancelling] = useState(false);
  const [isCancelModalOpen, setIsCancelModalOpen] = useState(false);
  const [isPrescriptionModalOpen, setIsPrescriptionModalOpen] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionNotice, setActionNotice] = useState<string | null>(
    hasPaymentSuccessNotice
      ? "Payment verified successfully. Razorpay confirmation is being synced for this consultation."
      : null,
  );

  useEffect(() => {
    consultationRef.current = consultation;
  }, [consultation]);

  useEffect(() => {
    let active = true;

    async function loadConsultation() {
      if (hasInitialHealieConsultationDetailData(initialConsultation)) {
        cacheHealieConsultationPreview(initialConsultation);
        setConsultation(initialConsultation);
        setLoading(false);
        setError(null);
        setActionError(null);
        setActionNotice(null);
        return;
      }

      const cachedConsultation = readCachedHealieConsultation(appointmentId);

      if (cachedConsultation) {
        setConsultation(cachedConsultation);
        setLoading(false);
      } else if (!consultationRef.current) {
        setLoading(true);
      }

      setError(null);
      setActionError(null);
      setActionNotice(null);

      try {
        if (!appointmentId.trim()) {
          throw new Error("No consultation was selected.");
        }

        const data: AppointmentDetail = await clientAuthedFetchJson(
          `/api/healie/appointments/${encodeURIComponent(appointmentId)}`,
          {
            onMissingSession: () => {
              router.replace(
                `/auth?next=${encodeURIComponent(
                  `/healie/consultations/${appointmentId}`,
                )}`,
              );
            },
            defaultErrorMessage: "Failed to load your consultation details.",
          },
        );

        if (!active) {
          return;
        }

        cacheHealieConsultationPreview(data);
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
  }, [appointmentId, initialConsultation, router]);

  const healerProfileHref = useMemo(() => {
    if (!consultation?.healer.slug) {
      return "/healie/healers";
    }

    return `/healie/healers/${consultation.healer.slug}`;
  }, [consultation]);

  const canCancel = consultation
    ? canRequestCancellation(consultation.appointment)
    : false;
  const hasPendingCancellation = consultation
    ? hasPendingHealieCancellationRequest({
        status: consultation.appointment.status,
        healie_cancellation_requested_at:
          consultation.appointment.healie_cancellation_requested_at,
      })
    : false;
  const consultationNote = consultation?.consultation_note ?? null;
  const prescriptionText = consultationNote?.prescription_text?.trim() || null;
  const carePlanText = consultationNote?.care_plan?.trim() || null;
  const followUpPlanText = consultationNote?.follow_up_plan?.trim() || null;
  const presentingConcernText =
    consultationNote?.presenting_concern?.trim() || null;
  const clinicalObservationsText =
    consultationNote?.clinical_observations?.trim() || null;
  const additionalNotesText = consultationNote?.note_text?.trim() || null;
  const followUpTimeline = consultationNote?.follow_up_at?.trim() || null;
  const prescriptionMedicationRows = useMemo(
    () => parsePrescriptionMedicationRows(prescriptionText),
    [prescriptionText],
  );
  const prescriptionSummary =
    prescriptionMedicationRows.length > 0
      ? prescriptionMedicationRows.length > 1
        ? `${prescriptionMedicationRows[0].medicine || "Medication"} +${
            prescriptionMedicationRows.length - 1
          } more`
        : prescriptionMedicationRows[0].medicine || "Medication added"
      : truncateText(carePlanText || followUpPlanText || "Open prescription", 96);
  const paymentStatusMeta = consultation
    ? getPaymentStatusMeta(consultation)
    : null;
  const paymentStatusBadgeClass = paymentStatusMeta
    ? getPaymentStatusToneClass(paymentStatusMeta.tone)
    : "";
  const paymentDetailRows =
    consultation && paymentStatusMeta
      ? getPaymentDetailRows(consultation, paymentStatusMeta)
      : [];
  const videoJoinHref =
    consultation?.video_access.can_join && consultation.video_access.join_path
      ? consultation.video_access.join_path
      : null;
  const videoAccessMessage = consultation
    ? getVideoAccessMessage(consultation)
    : null;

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
            `/healie/consultations/${appointmentId}`,
          )}`,
        );
        return;
      }

      const response = await fetch(
        `/api/healie/appointments/${encodeURIComponent(appointmentId)}`,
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
          "error" in data
            ? data.error
            : "Failed to send your cancellation request.",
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
        "Your cancellation request has been sent to the admin team. Payment and refund handling will be reviewed before the appointment is cancelled.",
      );
      router.refresh();
    } catch (caughtError) {
      setActionError(
        caughtError instanceof Error
          ? caughtError.message
          : "Something went wrong while sending your cancellation request.",
      );
    } finally {
      setIsCancelling(false);
    }
  }

  return (
    <main className={styles.shell}>
      <div className={styles.layout}>
        <section className={styles.hero}>
          <div className={styles.heroCopy}>
            <p className={styles.eyebrow}>Consultation</p>
            <h1 className={styles.title}>Your consultation details</h1>
            <p className={styles.body}>
              Review the scheduled time, healer information, booking notes, and
              next step for this support appointment.
            </p>
          </div>

          <div className={styles.heroActionGroup}>
            <div className={styles.heroActionRow}>
              <div className={styles.heroActions}>
                <Link className={styles.secondaryAction} href="/healie">
                  Back to portal
                </Link>
                <Link
                  className={
                    videoJoinHref ? styles.secondaryAction : styles.primaryAction
                  }
                  scroll
                  href={healerProfileHref}
                >
                  View healer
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
                    {isCancelling ? "Sending..." : "Request cancellation"}
                  </button>
                ) : null}
              </div>

              {videoJoinHref ? (
                <Link
                  className={`${styles.primaryAction} ${styles.videoJoinAction}`}
                  href={videoJoinHref}
                >
                  <svg viewBox="0 0 20 20" focusable="false" aria-hidden="true">
                    <path d="M7 4.75v10.5L15.25 10 7 4.75Z" />
                  </svg>
                  <span>Join Consultation</span>
                </Link>
              ) : null}
            </div>

            {actionNotice || hasPendingCancellation ? (
              <p className={styles.successMessage}>
                {actionNotice ??
                  "Cancellation request sent. The admin team will review payment and refund handling before confirming the cancellation."}
              </p>
            ) : null}

            {videoAccessMessage ? (
              <p className={styles.videoAccessMessage}>{videoAccessMessage}</p>
            ) : null}

            {actionError ? (
              <p className={styles.errorMessage}>{actionError}</p>
            ) : null}
          </div>
        </section>

        {loading ? (
          <section
            className={`${styles.infoCard} ${styles.loadingConsultationCard}`}
            aria-live="polite"
            aria-busy="true"
          >
            <div className={styles.loadingHeader}>
              <div>
                <p className={styles.kicker}>Consultation</p>
                <h2 className={styles.sectionTitle}>
                  Loading Consultation Details
                </h2>
                <p className={styles.sectionBody}>
                  Pulling together the timing, payment, healer profile, and care
                  context for this appointment.
                </p>
              </div>
              <div className={styles.loadingPulse} aria-hidden="true">
                <span />
                <span />
                <span />
              </div>
            </div>

            <div className={styles.loadingProgress} aria-hidden="true">
              <span />
            </div>

            <div className={styles.loadingSteps} aria-hidden="true">
              <div className={styles.loadingStep}>
                <span className={styles.loadingStepDot} />
                <span>Checking booking status</span>
              </div>
              <div className={styles.loadingStep}>
                <span className={styles.loadingStepDot} />
                <span>Syncing payment details</span>
              </div>
              <div className={styles.loadingStep}>
                <span className={styles.loadingStepDot} />
                <span>Preparing healer context</span>
              </div>
            </div>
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
                <span
                  className={`${styles.metaPill} ${getAppointmentStatusPillClass(
                    consultation.appointment.status,
                  )}`.trim()}
                >
                  Status: {formatStatusLabel(consultation.appointment.status)}
                </span>
                {paymentStatusMeta ? (
                  <span
                    className={`${styles.paymentStatusBadge} ${paymentStatusBadgeClass}`}
                  >
                    Payment: {paymentStatusMeta.label}
                  </span>
                ) : null}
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
                  {consultation.healer.name}
                </h2>
                <p className={styles.longBody}>
                  {consultation.healer.title}
                  {consultation.healer.specialization
                    ? ` • ${consultation.healer.specialization}`
                    : ""}
                </p>
              </div>

              <div className={styles.calloutRow}>
                <div className={styles.calloutCard}>
                  <p className={styles.calloutLabel}>Appointment Status</p>
                  <p className={styles.calloutText}>
                    {getStatusMessage(consultation.appointment)}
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
                <p className={styles.kicker}>Healer</p>
                <h2 className={styles.sectionTitle}>Healer Profile</h2>
                <div className={styles.detailList}>
                  <div className={styles.detailRow}>
                    <span className={styles.detailLabel}>Experience</span>
                    <span className={styles.detailValue}>
                      {consultation.healer.experience_years
                        ? `${consultation.healer.experience_years} years`
                        : "Verified healer"}
                    </span>
                  </div>
                  <div className={styles.detailRow}>
                    <span className={styles.detailLabel}>Languages</span>
                    <span className={styles.detailValue}>
                      {consultation.healer.languages.length > 0
                        ? consultation.healer.languages.join(", ")
                        : "Not listed"}
                    </span>
                  </div>
                  <div className={styles.detailRow}>
                    <span className={styles.detailLabel}>Education</span>
                    <span className={styles.detailValue}>
                      {consultation.healer.education && consultation.healer.education.length > 0
                        ? consultation.healer.education.map((entry) => entry.degree).join(", ")
                        : "Not listed"}
                    </span>
                  </div>
                  <div className={styles.detailRow}>
                    <span className={styles.detailLabel}>Modes offered</span>
                    <span className={styles.detailValue}>
                      {consultation.healer.consultation_modes
                        .map((mode) => formatModeLabel(mode))
                        .join(", ")}
                    </span>
                  </div>
                  <div className={styles.detailRow}>
                    <span className={styles.detailLabel}>Location</span>
                    <span className={styles.detailValue}>
                      {consultation.healer.city ?? "Online"}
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

            <section className={styles.grid}>
              <article className={styles.card}>
                <div className={styles.cardHeaderRow}>
                  <div>
                    <p className={styles.kicker}>Payment</p>
                    <h2 className={styles.sectionTitle}>Payment details</h2>
                  </div>
                  {paymentStatusMeta ? (
                    <span
                      className={`${styles.paymentStatusBadge} ${paymentStatusBadgeClass}`}
                    >
                      {paymentStatusMeta.label}
                    </span>
                  ) : null}
                </div>
                <div className={styles.detailList}>
                  {paymentDetailRows.map((row) => (
                    <div className={styles.detailRow} key={row.label}>
                      <span className={styles.detailLabel}>{row.label}</span>
                      <span className={styles.detailValue}>{row.value}</span>
                    </div>
                  ))}
                </div>
              </article>

              <article className={styles.card}>
                <p className={styles.kicker}>Context</p>
                <h2 className={styles.sectionTitle}>About this consultation</h2>
                <p className={styles.longBody}>
                  {consultation.healer.bio?.trim() ||
                    "This verified healer is available for follow-up support through the Eiva Healie portal."}
                </p>

                <div className={styles.heroActions}>
                  <Link
                    className={styles.inlineLink}
                    scroll
                    href={healerProfileHref}
                  >
                    Open healer profile
                  </Link>
                  <Link
                    className={styles.inlineLinkMuted}
                    href="/healie/healers"
                  >
                    Browse other healers
                  </Link>
                </div>
              </article>
            </section>

            <section className={styles.card}>
              <p className={styles.kicker}>Care plan</p>
              <h2 className={styles.sectionTitle}>
                Prescription and follow-up
              </h2>
              {hasVisibleCarePlan(consultation) ? (
                <article className={styles.prescriptionSummaryCard}>
                  <div className={styles.prescriptionSummaryContent}>
                    <p className={styles.detailLabel}>
                      Last updated prescription
                    </p>
                    <h3 className={styles.prescriptionSummaryTitle}>
                      {prescriptionSummary}
                    </h3>
                    <p className={styles.sectionBody}>
                      Updated{" "}
                      {formatDateTime(
                        consultation.consultation_note?.updated_at ?? null,
                      )}
                    </p>
                  </div>
                  <button
                    className={styles.primaryAction}
                    type="button"
                    onClick={() => setIsPrescriptionModalOpen(true)}
                  >
                    View prescription
                  </button>
                </article>
              ) : (
                <p className={styles.longBody}>
                  {consultation.appointment.status === "completed"
                    ? "Your healer has not added a prescription or follow-up plan yet."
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
            <p className={styles.kicker}>Request cancellation</p>
            <h2 id="cancel-consultation-title" className={styles.sectionTitle}>
              Send a cancellation request?
            </h2>
            <p className={styles.longBody}>
              The admin team will review payment and refund handling before the
              appointment is cancelled. They will take the final action on this
              booking.
            </p>

            <div className={styles.modalSummary}>
              <div className={styles.detailRow}>
                <span className={styles.detailLabel}>Healer</span>
                <span className={styles.detailValue}>
                  {consultation.healer.name}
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
                {isCancelling ? "Sending..." : "Yes, send request"}
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {isPrescriptionModalOpen && consultation ? (
        <div
          className={styles.modalOverlay}
          role="dialog"
          aria-modal="true"
          aria-labelledby="healie-prescription-modal-title"
          onClick={() => setIsPrescriptionModalOpen(false)}
        >
          <div
            className={`${styles.modalCard} ${styles.prescriptionModalCard}`}
            onClick={(event) => event.stopPropagation()}
          >
            <div className={styles.modalHeader}>
              <div>
                <p className={styles.kicker}>Prescription</p>
                <h2
                  id="healie-prescription-modal-title"
                  className={styles.sectionTitle}
                >
                  Prescription record
                </h2>
                <p className={styles.sectionBody}>
                  {formatDateTime(consultation.appointment.starts_at)} •
                  Updated{" "}
                  {formatDateTime(
                    consultation.consultation_note?.updated_at ?? null,
                  )}
                </p>
              </div>
              <button
                type="button"
                className={styles.modalCloseButton}
                aria-label="Close prescription"
                onClick={() => setIsPrescriptionModalOpen(false)}
              >
                ×
              </button>
            </div>

            <div className={styles.modalContent}>
              <section className={styles.modalSection}>
                <p className={styles.modalLabel}>
                  Present concerns and diagnosis
                </p>
                <div className={styles.modalGrid}>
                  <div className={styles.modalInfoCard}>
                    <p className={styles.modalLabel}>Present concerns</p>
                    <p className={styles.modalBody}>
                      {presentingConcernText ||
                        "No present concerns were attached to this prescription entry."}
                    </p>
                  </div>
                  <div className={styles.modalInfoCard}>
                    <p className={styles.modalLabel}>Diagnosis</p>
                    <p className={styles.modalBody}>
                      {clinicalObservationsText ||
                        "No diagnosis notes were attached to this prescription entry."}
                    </p>
                  </div>
                </div>
              </section>

              <section className={styles.modalSection}>
                <p className={styles.modalLabel}>Medication plan</p>
                {prescriptionMedicationRows.length > 0 ? (
                  <div className={styles.medicationTable}>
                    <div className={styles.medicationHeaderRow}>
                      <span>Medicine</span>
                      <span>Dosage</span>
                      <span>Frequency</span>
                      <span>Duration</span>
                    </div>

                    <div className={styles.medicationRows}>
                      {prescriptionMedicationRows.map((row, index) => (
                        <div
                          key={`${row.medicine}-${row.dosage}-${index}`}
                          className={styles.medicationRow}
                        >
                          <span>{row.medicine || "Not specified"}</span>
                          <span>{row.dosage || "Not specified"}</span>
                          <span>{row.frequency || "Not specified"}</span>
                          <span>{row.duration || "Not specified"}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                ) : (
                  <p className={styles.sectionBody}>
                    No medication rows were attached to this prescription.
                  </p>
                )}
              </section>

              <section className={styles.modalSection}>
                <p className={styles.modalLabel}>
                  Care plan and additional notes
                </p>
                <div className={styles.modalGrid}>
                  <div className={styles.modalInfoCard}>
                    <p className={styles.modalLabel}>Care plan</p>
                    <p className={styles.modalBody}>
                      {carePlanText ||
                        followUpPlanText ||
                        "No care plan text was attached to this prescription entry."}
                    </p>
                  </div>
                  <div className={styles.modalInfoCard}>
                    <p className={styles.modalLabel}>Additional notes</p>
                    <p className={styles.modalBody}>
                      {additionalNotesText ||
                        "No additional notes were attached to this prescription entry."}
                    </p>
                  </div>
                </div>
              </section>

              <section className={styles.modalSection}>
                <p className={styles.modalLabel}>Follow-up timeline</p>
                <div className={styles.modalInfoCard}>
                  <p className={styles.modalBody}>
                    {followUpTimeline
                      ? formatDateTime(followUpTimeline)
                      : "No follow-up timeline was attached to this prescription entry."}
                  </p>
                </div>
              </section>

              <div className={styles.modalActions}>
                <button
                  type="button"
                  className={styles.primaryAction}
                  onClick={() => setIsPrescriptionModalOpen(false)}
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      ) : null}
    </main>
  );
}
