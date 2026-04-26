"use client";

import Link from "next/link";
import { useEffect, useMemo, useState, type FormEvent } from "react";

import styles from "@/src/features/admin/components/AdminPortalPage.module.css";
import { useAdminAppointmentDetail } from "@/src/features/admin/hooks/useAdminAppointmentDetail";
import {
  getAdminAppointmentStatusLabel,
  type AdminAppointmentStatus,
} from "@/src/features/admin/lib/adminAppointments";
import { getManualPaymentConfirmationAvailability } from "@/src/features/admin/lib/adminManualPayment";
import {
  formatAdminPaymentStatus,
  getRazorpayPaymentIdFallback,
} from "@/src/features/admin/lib/adminAppointmentDetailCopy";
import { formatAdminDateTime } from "@/src/features/admin/lib/adminDoctors";
import {
  getPrescriptionPreviewText,
  parsePrescriptionMedicationRows,
} from "@/src/features/doctor/lib/prescriptions";

function getAppointmentToneClass(status: AdminAppointmentStatus): string {
  switch (status) {
    case "confirmed":
    case "completed":
      return styles.statusVerified;
    case "cancelled":
    case "no_show":
    case "payment_failed":
    case "payment_expired":
      return styles.statusRejected;
    case "payment_pending":
    case "requested":
    default:
      return styles.statusPending;
  }
}

function formatMoney(amount: number | null, currency: string | null): string {
  if (amount === null) {
    return "Not listed";
  }

  const normalizedCurrency = currency?.trim().toUpperCase() || "INR";

  try {
    return new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: normalizedCurrency,
      maximumFractionDigits: Number.isInteger(amount) ? 0 : 2,
    }).format(amount);
  } catch {
    return `${normalizedCurrency} ${amount}`;
  }
}

function DetailItem({
  label,
  value,
  fallback = "Not available",
  valueClassName,
}: {
  label: string;
  value: string | null;
  fallback?: string;
  valueClassName?: string;
}) {
  return (
    <article className={styles.detailInfoItem}>
      <p className={styles.detailInfoLabel}>{label}</p>
      <p className={`${styles.detailInfoValue} ${valueClassName ?? ""}`.trim()}>
        {value || fallback}
      </p>
    </article>
  );
}

function PaymentIdItem({
  label,
  value,
  fallback,
}: {
  label: string;
  value: string | null;
  fallback: string;
}) {
  return (
    <div className={styles.paymentIdItem}>
      <span>{label}</span>
      <strong>{value || fallback}</strong>
    </div>
  );
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);

  if (parts.length === 0) {
    return "SH";
  }

  return parts
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase())
    .join("");
}

function formatModeLabel(mode: string): string {
  return mode.replace(/_/g, " ");
}

export default function AdminAppointmentDetailPage({
  appointmentId,
}: {
  appointmentId: string;
}) {
  const { detail, loading, error, markPaymentPaid } =
    useAdminAppointmentDetail(appointmentId);
  const [isPrescriptionModalOpen, setPrescriptionModalOpen] = useState(false);
  const [isManualPaymentModalOpen, setManualPaymentModalOpen] = useState(false);
  const [manualPaymentReason, setManualPaymentReason] = useState("");
  const [manualPaymentId, setManualPaymentId] = useState("");
  const [manualPaymentError, setManualPaymentError] = useState<string | null>(
    null,
  );
  const [manualPaymentPending, setManualPaymentPending] = useState(false);

  const medicationRows = useMemo(
    () =>
      parsePrescriptionMedicationRows(
        detail?.consultation_note?.prescription_text ?? null,
      ),
    [detail?.consultation_note?.prescription_text],
  );

  useEffect(() => {
    if (!isPrescriptionModalOpen && !isManualPaymentModalOpen) {
      return;
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setPrescriptionModalOpen(false);
        setManualPaymentModalOpen(false);
      }
    }

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", handleKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [isPrescriptionModalOpen, isManualPaymentModalOpen]);

  async function handleManualPaymentSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setManualPaymentError(null);
    setManualPaymentPending(true);

    try {
      await markPaymentPaid({
        reason: manualPaymentReason,
        razorpayPaymentId: manualPaymentId.trim() ? manualPaymentId.trim() : null,
      });
      setManualPaymentModalOpen(false);
      setManualPaymentReason("");
      setManualPaymentId("");
    } catch (caughtError) {
      setManualPaymentError(
        caughtError instanceof Error
          ? caughtError.message
          : "Something went wrong while marking the appointment paid.",
      );
    } finally {
      setManualPaymentPending(false);
    }
  }

  if (loading) {
    return (
      <div className={styles.detailWorkspace}>
        <section className={styles.detailPlaceholder}>
          <p className={styles.sectionEyebrow}>Appointment overview</p>
          <h2 className={styles.sectionTitle}>Loading appointment</h2>
          <p className={styles.sectionBody}>
            Loading appointment, patient, doctor, and payment details for admin
            review.
          </p>
        </section>
      </div>
    );
  }

  if (error || !detail) {
    return (
      <div className={styles.detailWorkspace}>
        <section className={styles.detailPlaceholder}>
          <p className={styles.sectionEyebrow}>Appointment overview</p>
          <h2 className={styles.sectionTitle}>Appointment unavailable</h2>
          <p className={styles.sectionBody}>
            {error ?? "This appointment could not be loaded."}
          </p>
          <div className={styles.actionRow}>
            <Link
              href="/admin?workspace=appointments"
              className={styles.secondaryButton}
            >
              Back to appointments
            </Link>
          </div>
        </section>
      </div>
    );
  }

  const paymentAmount =
    detail.payment?.amount_subunits !== undefined &&
    detail.payment?.amount_subunits !== null
      ? detail.payment.amount_subunits / 100
      : detail.final_price_amount;
  const paymentCurrency = detail.payment?.currency ?? detail.currency;
  const paymentStatusLabel = formatAdminPaymentStatus(detail.payment?.status);
  const manualPaymentAvailability = getManualPaymentConfirmationAvailability({
    appointmentStatus: detail.status,
    paymentStatus: detail.payment?.status ?? null,
    hasPayment: Boolean(detail.payment),
  });
  const note = detail.consultation_note;
  const hasClinicalNotes = Boolean(detail.booking_notes || note);
  const hasPrescriptionRecord = Boolean(
    note?.prescription_text?.trim() ||
    note?.care_plan?.trim() ||
    note?.presenting_concern?.trim() ||
    note?.clinical_observations?.trim() ||
    note?.follow_up_plan?.trim() ||
    note?.note_text?.trim(),
  );
  const prescriptionPreview = getPrescriptionPreviewText({
    prescriptionText: note?.prescription_text ?? null,
    carePlan: note?.care_plan ?? null,
  });

  return (
    <div
      className={`${styles.detailWorkspace} ${styles.appointmentDetailWorkspace}`.trim()}
    >
      <section className={styles.appointmentHero}>
        <div className={styles.appointmentHeroCopy}>
          <div className={styles.appointmentHeroTitleRow}>
            <div className={styles.appointmentCalendarBadge}>
              <span>
                {new Date(detail.starts_at).toLocaleDateString("en-IN", {
                  month: "short",
                })}
              </span>
              <strong>
                {new Date(detail.starts_at).toLocaleDateString("en-IN", {
                  day: "2-digit",
                })}
              </strong>
            </div>
            <div>
              <p className={styles.sectionEyebrow}>Appointment overview</p>
              <h2 className={styles.detailTitle}>
                {formatModeLabel(detail.consultation_mode)} consultation
              </h2>
              <p className={styles.detailSubmeta}>
                {formatAdminDateTime(detail.starts_at)} with{" "}
                {detail.doctor.full_name}
              </p>
            </div>
          </div>

          <div className={styles.detailBadgeRow}>
            <span
              className={`${styles.statusBadge} ${getAppointmentToneClass(detail.status)}`.trim()}
            >
              {getAdminAppointmentStatusLabel(detail.status)}
            </span>
            <span className={styles.neutralBadge}>{paymentStatusLabel}</span>
            {detail.discount_coupon_code ? (
              <span className={styles.neutralBadge}>
                Coupon {detail.discount_coupon_code}
              </span>
            ) : null}
          </div>
        </div>

        <div
          className={styles.appointmentHeroMetrics}
          aria-label="Appointment summary"
        >
          <div className={styles.appointmentMetric}>
            <span>Patient</span>
            <strong>{detail.patient.full_name}</strong>
          </div>
          <div className={styles.appointmentMetric}>
            <span>Doctor</span>
            <strong>{detail.doctor.full_name}</strong>
          </div>
          <div className={styles.appointmentMetric}>
            <span>Starts</span>
            <strong>{formatAdminDateTime(detail.starts_at)}</strong>
          </div>
          <div className={styles.appointmentMetric}>
            <span>Mode</span>
            <strong>{formatModeLabel(detail.consultation_mode)}</strong>
          </div>
        </div>
      </section>

      <section className={styles.appointmentDetailLayout}>
        <div className={styles.appointmentMainColumn}>
          <article className={styles.appointmentPeoplePanel}>
            <div className={styles.appointmentPeopleGrid}>
              <section className={styles.appointmentPersonBlock}>
                <div className={styles.appointmentPersonHeader}>
                  <span className={styles.appointmentAvatar}>
                    {getInitials(detail.patient.full_name)}
                  </span>
                  <div>
                    <p className={styles.summaryLabel}>Patient Details</p>
                    <h3>{detail.patient.full_name}</h3>
                  </div>
                </div>
                <div className={styles.appointmentCompactGrid}>
                  <DetailItem
                    label="Email"
                    value={detail.patient.email}
                    fallback="No email on file"
                  />
                  <DetailItem
                    label="Phone"
                    value={detail.patient.phone_number}
                    fallback="No phone number on file"
                  />
                  <DetailItem label="Gender" value={detail.patient.gender} />
                  <DetailItem
                    label="Date of birth"
                    value={detail.patient.date_of_birth}
                  />
                  <DetailItem
                    label="Patient since"
                    value={formatAdminDateTime(detail.patient.created_at)}
                  />
                  <DetailItem
                    label="Patient ID"
                    value={detail.patient.user_id}
                  />
                </div>
              </section>

              <section className={styles.appointmentPersonBlock}>
                <div className={styles.appointmentPersonHeader}>
                  <span className={styles.appointmentAvatar}>
                    {getInitials(detail.doctor.full_name)}
                  </span>
                  <div>
                    <p className={styles.summaryLabel}>Doctor Details</p>
                    <h3>{detail.doctor.full_name}</h3>
                  </div>
                </div>
                <div className={styles.appointmentCompactGrid}>
                  <DetailItem
                    label="Email"
                    value={detail.doctor.email}
                    fallback="No email on file"
                  />
                  <DetailItem label="Title" value={detail.doctor.title} />
                  <DetailItem
                    label="Specialization"
                    value={detail.doctor.specialization}
                  />
                  <DetailItem label="City" value={detail.doctor.city} />
                  <DetailItem
                    label="Experience"
                    value={
                      detail.doctor.experience_years !== null
                        ? `${detail.doctor.experience_years} years`
                        : null
                    }
                  />
                  <DetailItem
                    label="Fee"
                    value={formatMoney(
                      detail.doctor.fee_amount,
                      detail.doctor.fee_currency,
                    )}
                  />
                </div>
              </section>
            </div>
          </article>

          <article className={styles.appointmentNotesPanel}>
            <div className={styles.sectionHeader}>
              <div>
                <p className={styles.sectionEyebrow}>Clinical context</p>
                <h2 className={styles.sectionTitle}>Notes and care context</h2>
              </div>
              {!hasClinicalNotes ? (
                <span className={styles.neutralBadge}>No notes yet</span>
              ) : null}
            </div>

            {hasClinicalNotes ? (
              <div className={styles.prescriptionHistoryList}>
                {detail.booking_notes ? (
                  <article className={styles.bookingNoteCard}>
                    <p className={styles.detailInfoLabel}>Booking notes</p>
                    <p className={styles.detailInfoValue}>
                      {detail.booking_notes}
                    </p>
                  </article>
                ) : null}

                {hasPrescriptionRecord ? (
                  <button
                    type="button"
                    className={styles.prescriptionHistoryItem}
                    onClick={() => setPrescriptionModalOpen(true)}
                  >
                    <div className={styles.prescriptionHistoryContent}>
                      <p className={styles.detailInfoLabel}>
                        {formatAdminDateTime(
                          note?.updated_at ?? detail.updated_at,
                        )}
                      </p>
                      <p className={styles.prescriptionHistoryTitle}>
                        {prescriptionPreview}
                      </p>
                      <p className={styles.prescriptionHistoryMeta}>
                        {medicationRows.length > 0
                          ? `${medicationRows.length} medication${medicationRows.length > 1 ? "s" : ""}`
                          : "Care guidance only"}
                      </p>
                    </div>
                    <span aria-hidden="true">→</span>
                  </button>
                ) : null}
              </div>
            ) : (
              <p className={styles.appointmentEmptyNote}>
                Clinical notes, booking notes, and care-plan updates will appear
                here after the consultation team records them.
              </p>
            )}
          </article>
        </div>

        <aside className={styles.appointmentOpsColumn}>
          <article className={styles.appointmentPaymentPanel}>
            <div>
              <p className={styles.sectionEyebrow}>Payment</p>
              <div className={styles.appointmentPaymentHeader}>
                <h2 className={styles.appointmentPaymentAmount}>
                  {formatMoney(paymentAmount, paymentCurrency)}
                </h2>
                <span className={styles.paymentStatePill}>
                  {paymentStatusLabel}
                </span>
              </div>
            </div>

            <div className={styles.appointmentPaymentBreakdown}>
              <DetailItem label="Coupon" value={detail.discount_coupon_code} />
              <DetailItem
                label="Payment source"
                value={detail.payment?.payment_source_label ?? null}
                fallback={
                  detail.payment
                    ? "Payment source was not returned by Razorpay"
                    : "No payment record available"
                }
              />
            </div>

            <div className={styles.paymentIdStack}>
              <PaymentIdItem
                label="Razorpay order ID"
                value={detail.payment?.razorpay_order_id ?? null}
                fallback="No Razorpay order has been created yet"
              />
              <PaymentIdItem
                label="Razorpay payment ID"
                value={detail.payment?.razorpay_payment_id ?? null}
                fallback={getRazorpayPaymentIdFallback(detail.payment?.status)}
              />
            </div>

            <div className={styles.manualPaymentControl}>
              <div>
                <p className={styles.manualPaymentTitle}>
                  Manual payment confirmation
                </p>
                <p className={styles.manualPaymentBody}>
                  {manualPaymentAvailability.available
                    ? "Use this after confirming the payment in Razorpay or bank records."
                    : manualPaymentAvailability.message}
                </p>
              </div>
              {manualPaymentAvailability.available ? (
                <button
                  type="button"
                  className={styles.primaryButton}
                  onClick={() => {
                    setManualPaymentError(null);
                    setManualPaymentModalOpen(true);
                  }}
                >
                  Mark as paid
                </button>
              ) : null}
            </div>
          </article>
        </aside>
      </section>

      {isManualPaymentModalOpen ? (
        <div
          className={styles.modalOverlay}
          role="dialog"
          aria-modal="true"
          aria-labelledby="manual-payment-modal-title"
          onClick={() => {
            if (!manualPaymentPending) {
              setManualPaymentModalOpen(false);
            }
          }}
        >
          <form
            className={`${styles.modalCard} ${styles.panel}`.trim()}
            onSubmit={handleManualPaymentSubmit}
            onClick={(event) => event.stopPropagation()}
          >
            <div className={styles.sectionHeader}>
              <div>
                <p className={styles.sectionEyebrow}>Payment override</p>
                <h3
                  id="manual-payment-modal-title"
                  className={styles.sectionTitle}
                >
                  Mark appointment as paid
                </h3>
                <p className={styles.sectionBody}>
                  Record the manual confirmation before changing payment status.
                </p>
              </div>
            </div>

            <label className={styles.modalField}>
              <span className={styles.fieldLabel}>Required reason</span>
              <textarea
                className={styles.modalTextArea}
                value={manualPaymentReason}
                onChange={(event) => setManualPaymentReason(event.target.value)}
                placeholder="Confirmed payment in Razorpay dashboard before updating appointment."
                required
              />
            </label>

            <label className={styles.modalField}>
              <span className={styles.fieldLabel}>Razorpay payment ID</span>
              <input
                className={styles.searchInput}
                value={manualPaymentId}
                onChange={(event) => setManualPaymentId(event.target.value)}
                placeholder="pay_..."
              />
            </label>

            {manualPaymentError ? (
              <p className={styles.modalError} role="alert">
                {manualPaymentError}
              </p>
            ) : null}

            <div className={styles.actionRow}>
              <button
                type="button"
                className={styles.secondaryButton}
                onClick={() => {
                  setManualPaymentModalOpen(false);
                  setManualPaymentError(null);
                }}
                disabled={manualPaymentPending}
              >
                Cancel
              </button>
              <button
                type="submit"
                className={styles.primaryButton}
                disabled={manualPaymentPending}
              >
                {manualPaymentPending ? "Saving..." : "Confirm paid"}
              </button>
            </div>
          </form>
        </div>
      ) : null}

      {isPrescriptionModalOpen ? (
        <div
          className={styles.modalOverlay}
          role="dialog"
          aria-modal="true"
          aria-labelledby="admin-prescription-modal-title"
          onClick={() => setPrescriptionModalOpen(false)}
        >
          <div
            className={`${styles.modalCard} ${styles.prescriptionModalCard}`.trim()}
            onClick={(event) => event.stopPropagation()}
          >
            <div className={styles.modalHeader}>
              <div>
                <p className={styles.modalLabel}>Prescription</p>
                <h2
                  id="admin-prescription-modal-title"
                  className={styles.sectionTitle}
                >
                  Prescription record
                </h2>
                <p className={styles.sectionBody}>
                  {formatAdminDateTime(detail.starts_at)} · Updated{" "}
                  {formatAdminDateTime(note?.updated_at ?? detail.updated_at)}
                </p>
              </div>
              <button
                type="button"
                className={styles.modalCloseButton}
                aria-label="Close prescription"
                onClick={() => setPrescriptionModalOpen(false)}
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
                      {note?.presenting_concern?.trim() ||
                        "No present concerns were attached to this prescription entry."}
                    </p>
                  </div>
                  <div className={styles.modalInfoCard}>
                    <p className={styles.modalLabel}>Diagnosis</p>
                    <p className={styles.modalBody}>
                      {note?.clinical_observations?.trim() ||
                        "No diagnosis notes were attached to this prescription entry."}
                    </p>
                  </div>
                </div>
              </section>

              <section className={styles.modalSection}>
                <p className={styles.modalLabel}>Medication plan</p>
                {medicationRows.length > 0 ? (
                  <div className={styles.medicationTable}>
                    <div className={styles.medicationHeaderRow}>
                      <span>Medicine</span>
                      <span>Dosage</span>
                      <span>Frequency</span>
                      <span>Duration</span>
                    </div>
                    <div className={styles.medicationRows}>
                      {medicationRows.map((row, index) => (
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
                      {note?.care_plan?.trim() ||
                        "No care plan text was attached to this prescription entry."}
                    </p>
                  </div>
                  <div className={styles.modalInfoCard}>
                    <p className={styles.modalLabel}>Additional notes</p>
                    <p className={styles.modalBody}>
                      {note?.note_text?.trim() ||
                        "No additional notes were attached to this prescription entry."}
                    </p>
                  </div>
                </div>
              </section>

              <section className={styles.modalSection}>
                <p className={styles.modalLabel}>Follow-up timeline</p>
                <div className={styles.modalInfoCard}>
                  <p className={styles.modalBody}>
                    {note?.follow_up_at
                      ? formatAdminDateTime(note.follow_up_at)
                      : note?.follow_up_plan?.trim() ||
                        "No follow-up timeline was attached to this prescription entry."}
                  </p>
                </div>
              </section>

              <div className={styles.modalActions}>
                <button
                  type="button"
                  className={styles.primaryButton}
                  onClick={() => setPrescriptionModalOpen(false)}
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
