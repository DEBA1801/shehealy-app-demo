"use client";

import Link from "next/link";
import { useEffect, useMemo, useState, type FormEvent } from "react";

import styles from "@/src/features/admin/components/AdminPortalPage.module.css";
import { useAdminAppointmentDetail } from "@/src/features/admin/hooks/useAdminAppointmentDetail";
import {
  getAdminAppointmentStatusLabel,
  isAdminLegacyFreeRequestedAppointment,
  type AdminAppointmentRefundStatus,
  type AdminAppointmentStatus,
} from "@/src/features/admin/lib/adminAppointments";
import { getManualPaymentConfirmationAvailability } from "@/src/features/admin/lib/adminManualPayment";
import {
  formatAdminPaymentStatus,
  getRazorpayPaymentIdFallback,
} from "@/src/features/admin/lib/adminAppointmentDetailCopy";
import { formatAdminDateTime } from "@/src/features/admin/lib/adminHealers";
import {
  getPrescriptionPreviewText,
  parsePrescriptionMedicationRows,
} from "@/src/features/healer/lib/prescriptions";
import { hasPendingHealieCancellationRequest } from "@/src/shared/lib/appointmentCancellation";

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

function formatCancellationStatus(status: string): string {
  return status.replace(/_/g, " ");
}

function getCancellationStatusCopy(status: string): string {
  switch (status) {
    case "pending_review":
      return "Waiting for admin review";
    case "approved":
      return "Cancellation approved";
    case "declined":
      return "Cancellation declined";
    case "withdrawn":
      return "Healie withdrew the request";
    default:
      return formatCancellationStatus(status);
  }
}

function getAdminCancellationActionLabel(status: string): string {
  switch (status) {
    case "approved":
      return "Admin approved cancellation";
    case "declined":
      return "Admin declined cancellation";
    case "withdrawn":
      return "Healie withdrew cancellation";
    case "pending_review":
    default:
      return "Admin reviewed cancellation";
  }
}

function getCancellationEventCopy(eventType: string): string {
  switch (eventType) {
    case "request_created":
      return "Healie asked to cancel this appointment.";
    case "request_updated":
      return "Cancellation details were updated.";
    case "admin_viewed":
      return "Admin reviewed the request.";
    case "admin_note_added":
      return "Admin added a note.";
    case "request_approved":
      return "Admin approved the cancellation.";
    case "request_declined":
      return "Admin declined the cancellation.";
    case "request_withdrawn":
      return "Healie withdrew the cancellation request.";
    case "refund_marked_not_required":
      return "Admin marked that a refund is not needed.";
    case "refund_initiated":
      return "Admin started the refund.";
    case "refund_completed":
      return "Refund completed for the healie.";
    case "refund_failed":
      return "Refund could not be completed.";
    case "appointment_cancelled":
      return "Appointment was cancelled.";
    case "healie_notified":
      return "Healie was notified.";
    case "healer_notified":
      return "Healer was notified.";
    default:
      return formatCancellationStatus(eventType);
  }
}

function getRefundStatusCopy(status: AdminAppointmentRefundStatus): string {
  switch (status) {
    case "not_required":
      return "Refund not needed";
    case "pending":
      return "Refund pending";
    case "initiated":
      return "Refund started";
    case "completed":
      return "Refund completed";
    case "failed":
      return "Refund failed";
    default:
      return formatCancellationStatus(status);
  }
}

type CancellationActionRow = {
  id: string;
  label: string;
  occurredAt: string | null;
  reason: string | null;
};

export default function AdminAppointmentDetailPage({
  appointmentId,
}: {
  appointmentId: string;
}) {
  const {
    detail,
    loading,
    error,
    markPaymentPaid,
    mutateCancellationRequest,
    mutateLegacyFreeAppointment,
  } = useAdminAppointmentDetail(appointmentId);
  const [isPrescriptionModalOpen, setPrescriptionModalOpen] = useState(false);
  const [isManualPaymentModalOpen, setManualPaymentModalOpen] = useState(false);
  const [cancellationModalMode, setCancellationModalMode] = useState<
    "approve" | "decline" | "refund" | null
  >(null);
  const [manualPaymentReason, setManualPaymentReason] = useState("");
  const [manualPaymentId, setManualPaymentId] = useState("");
  const [manualPaymentError, setManualPaymentError] = useState<string | null>(
    null,
  );
  const [manualPaymentPending, setManualPaymentPending] = useState(false);
  const [cancellationReason, setCancellationReason] = useState("");
  const [cancellationError, setCancellationError] = useState<string | null>(null);
  const [cancellationPending, setCancellationPending] = useState(false);
  const [expandedCancellationRowId, setExpandedCancellationRowId] = useState<
    string | null
  >(null);
  const [refundStatus, setRefundStatus] =
    useState<AdminAppointmentRefundStatus>("pending");
  const [refundAmount, setRefundAmount] = useState("");
  const [refundCurrency, setRefundCurrency] = useState("INR");
  const [providerRefundId, setProviderRefundId] = useState("");
  const [appointmentActionPending, setAppointmentActionPending] =
    useState(false);
  const [appointmentActionError, setAppointmentActionError] = useState<
    string | null
  >(null);
  const [appointmentActionNotice, setAppointmentActionNotice] = useState<
    string | null
  >(null);

  const medicationRows = useMemo(
    () =>
      parsePrescriptionMedicationRows(
        detail?.consultation_note?.prescription_text ?? null,
      ),
    [detail?.consultation_note?.prescription_text],
  );

  useEffect(() => {
    if (
      !isPrescriptionModalOpen &&
      !isManualPaymentModalOpen &&
      !cancellationModalMode
    ) {
      return;
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setPrescriptionModalOpen(false);
        setManualPaymentModalOpen(false);
        setCancellationModalMode(null);
      }
    }

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", handleKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [isPrescriptionModalOpen, isManualPaymentModalOpen, cancellationModalMode]);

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

  async function handleCancellationSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!detail || !cancellationModalMode) {
      return;
    }

    const pendingRequest =
      detail.cancellation_requests.find(
        (request) => request.status === "pending_review",
      ) ?? null;
    const latestRequest = detail.cancellation_requests[0] ?? null;
    const targetRequest =
      cancellationModalMode === "refund" ? latestRequest : pendingRequest;
    const trimmedReason = cancellationReason.trim();

    if (!targetRequest) {
      setCancellationError("No cancellation request is available for this action.");
      return;
    }

    if (!trimmedReason) {
      setCancellationError("Add a reason before saving this action.");
      return;
    }

    if (
      cancellationModalMode === "refund" &&
      refundAmount.trim() &&
      (!Number.isFinite(Number(refundAmount)) || Number(refundAmount) < 0)
    ) {
      setCancellationError("Enter a valid non-negative refund amount.");
      return;
    }

    const amountSubunits =
      refundAmount.trim() && Number.isFinite(Number(refundAmount))
        ? Math.round(Number(refundAmount) * 100)
        : null;

    setCancellationError(null);
    setCancellationPending(true);

    try {
      if (cancellationModalMode === "approve") {
        await mutateCancellationRequest({
          action: "approve_cancellation_request",
          requestId: targetRequest.id,
          reason: trimmedReason,
        });
      } else if (cancellationModalMode === "decline") {
        await mutateCancellationRequest({
          action: "decline_cancellation_request",
          requestId: targetRequest.id,
          reason: trimmedReason,
        });
      } else {
        await mutateCancellationRequest({
          action: "record_refund_status",
          requestId: targetRequest.id,
          refundStatus,
          amountSubunits,
          currency: refundCurrency,
          providerRefundId: providerRefundId.trim() || null,
          notes: trimmedReason,
        });
      }

      setCancellationModalMode(null);
      setCancellationReason("");
      setRefundAmount("");
      setProviderRefundId("");
      setCancellationError(null);
    } catch (caughtError) {
      setCancellationError(
        caughtError instanceof Error
          ? caughtError.message
          : "Something went wrong while updating the cancellation request.",
      );
    } finally {
      setCancellationPending(false);
    }
  }

  async function handleLegacyFreeAppointmentAction(
    action:
      | "confirm_legacy_free_appointment"
      | "cancel_legacy_free_appointment",
  ) {
    const isConfirm = action === "confirm_legacy_free_appointment";
    const confirmed = window.confirm(
      isConfirm
        ? "Confirm this appointment? The healie and healer will be notified and the healer's Google Calendar will be synchronized."
        : "Cancel this appointment? The healie and healer will be notified and the reserved slot will be reopened.",
    );

    if (!confirmed) {
      return;
    }

    setAppointmentActionPending(true);
    setAppointmentActionError(null);
    setAppointmentActionNotice(null);

    try {
      await mutateLegacyFreeAppointment(action);
      setAppointmentActionNotice(
        isConfirm
          ? "Appointment confirmed successfully."
          : "Appointment cancelled successfully.",
      );
    } catch (caughtError) {
      setAppointmentActionError(
        caughtError instanceof Error
          ? caughtError.message
          : "Something went wrong while updating the appointment.",
      );
    } finally {
      setAppointmentActionPending(false);
    }
  }

  if (loading) {
    return (
      <div className={styles.detailWorkspace}>
        <section className={styles.detailPlaceholder}>
          <p className={styles.sectionEyebrow}>Appointment overview</p>
          <h2 className={styles.sectionTitle}>Loading appointment</h2>
          <p className={styles.sectionBody}>
            Loading appointment, healie, healer, and payment details for admin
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
  const canManageLegacyFreeRequest =
    isAdminLegacyFreeRequestedAppointment({
      status: detail.status,
      finalPriceAmount: detail.final_price_amount,
      basePriceAmount: detail.base_price_amount,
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
  const latestCancellationRequest = detail.cancellation_requests[0] ?? null;
  const pendingCancellationRequest =
    detail.cancellation_requests.find(
      (request) => request.status === "pending_review",
    ) ?? null;
  const cancellationCaseRequest =
    pendingCancellationRequest ?? latestCancellationRequest;
  const cancellationRequestedAt =
    cancellationCaseRequest?.requested_at ??
    detail.healie_cancellation_requested_at;
  const cancellationEventUpdates =
    cancellationCaseRequest?.events.filter(
      (event) =>
        ![
          "request_created",
          "request_approved",
          "request_declined",
          "request_withdrawn",
          "refund_marked_not_required",
          "refund_initiated",
          "refund_completed",
          "refund_failed",
        ].includes(event.event_type),
    ) ?? [];
  const hasPendingCancellationRequest = hasPendingHealieCancellationRequest({
    status: detail.status,
    healie_cancellation_requested_at:
      detail.healie_cancellation_requested_at,
  }) || Boolean(pendingCancellationRequest);
  const shouldShowCancellationCase =
    detail.cancellation_requests.length > 0 || hasPendingCancellationRequest;
  const cancellationActionRows: CancellationActionRow[] = [
    {
      id: `${cancellationCaseRequest?.id ?? detail.id}:healie-requested`,
      label: "Healie requested cancellation",
      occurredAt: cancellationRequestedAt,
      reason: cancellationCaseRequest?.request_reason?.trim() || null,
    },
    ...(cancellationCaseRequest &&
    cancellationCaseRequest.status !== "pending_review"
      ? [
          {
            id: `${cancellationCaseRequest.id}:admin-decision`,
            label: getAdminCancellationActionLabel(
              cancellationCaseRequest.status,
            ),
            occurredAt:
              cancellationCaseRequest.reviewed_at ??
              cancellationCaseRequest.requested_at,
            reason:
              cancellationCaseRequest.admin_decision_reason?.trim() || null,
          },
        ]
      : []),
    ...(latestCancellationRequest?.refunds ?? []).map<CancellationActionRow>((refund) => ({
      id: refund.id,
      label: `Admin recorded ${getRefundStatusCopy(
        refund.refund_status,
      ).toLowerCase()}`,
      occurredAt: refund.processed_at ?? refund.updated_at,
      reason: refund.admin_notes?.trim() || refund.provider_refund_id || null,
    })),
    ...cancellationEventUpdates.map((event) => ({
      id: event.id,
      label: getCancellationEventCopy(event.event_type),
      occurredAt: event.created_at,
      reason: event.event_note?.trim() || null,
    })),
  ];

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
                {detail.healer.full_name}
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
            <span>Healie</span>
            <strong>{detail.healie.full_name}</strong>
          </div>
          <div className={styles.appointmentMetric}>
            <span>Healer</span>
            <strong>{detail.healer.full_name}</strong>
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
          {shouldShowCancellationCase ? (
            <article className={styles.cancellationCaseCard}>
              <div className={styles.cancellationCaseHeader}>
                <div>
                  <p className={styles.sectionEyebrow}>Cancellation case</p>
                  <h2 className={styles.sectionTitle}>Healie asked to cancel</h2>
                  <p className={styles.cancellationCaseSummary}>
                    {cancellationCaseRequest
                      ? getCancellationStatusCopy(cancellationCaseRequest.status)
                      : "Waiting for admin review"}
                    {" · "}
                    {formatAdminDateTime(cancellationRequestedAt)}
                  </p>
                </div>
                {latestCancellationRequest ? (
                  <button
                    type="button"
                    className={`${styles.secondaryButton} ${styles.cancellationRefundButton}`.trim()}
                    onClick={() => {
                      setCancellationReason("");
                      setCancellationError(null);
                      setRefundCurrency(
                        paymentCurrency?.trim().toUpperCase() || "INR",
                      );
                      setCancellationModalMode("refund");
                    }}
                  >
                    Record a refund
                  </button>
                ) : null}
              </div>

              <div className={styles.cancellationActionList}>
                {cancellationActionRows.map((row) => {
                  const isExpanded = expandedCancellationRowId === row.id;
                  const rowSummary = (
                    <span className={styles.cancellationActionRowSummary}>
                      <span>{row.label}</span>
                      <time>{formatAdminDateTime(row.occurredAt)}</time>
                    </span>
                  );

                  return (
                    <div key={row.id} className={styles.cancellationActionItem}>
                      {row.reason ? (
                        <button
                          type="button"
                          className={styles.cancellationActionRowButton}
                          aria-expanded={isExpanded}
                          onClick={() =>
                            setExpandedCancellationRowId(
                              isExpanded ? null : row.id,
                            )
                          }
                        >
                          {rowSummary}
                          <span
                            className={styles.cancellationActionExpandIcon}
                            aria-hidden="true"
                          />
                        </button>
                      ) : (
                        <div className={styles.cancellationActionRowStatic}>
                          {rowSummary}
                        </div>
                      )}

                      {row.reason && isExpanded ? (
                        <p className={styles.cancellationActionReason}>
                          {row.reason}
                        </p>
                      ) : null}
                    </div>
                  );
                })}
              </div>

              {pendingCancellationRequest ? (
                <div className={styles.cancellationCaseActions}>
                  <div>
                    <p className={styles.manualPaymentTitle}>Admin next step</p>
                    <p className={styles.manualPaymentBody}>
                      Review the healie message and payment status before
                      confirming what happens next.
                    </p>
                  </div>
                  <div className={styles.actionRow}>
                    <button
                      type="button"
                      className={styles.dangerButton}
                      onClick={() => {
                        setCancellationReason("");
                        setCancellationError(null);
                        setCancellationModalMode("approve");
                      }}
                    >
                      Approve and cancel
                    </button>
                    <button
                      type="button"
                      className={styles.secondaryButton}
                      onClick={() => {
                        setCancellationReason("");
                        setCancellationError(null);
                        setCancellationModalMode("decline");
                      }}
                    >
                      Decline request
                    </button>
                  </div>
                </div>
              ) : null}
            </article>
          ) : null}

          <article className={styles.appointmentPeoplePanel}>
            <div className={styles.appointmentPeopleGrid}>
              <section className={styles.appointmentPersonBlock}>
                <div className={styles.appointmentPersonHeader}>
                  <span className={styles.appointmentAvatar}>
                    {getInitials(detail.healie.full_name)}
                  </span>
                  <div>
                    <p className={styles.summaryLabel}>Healie Details</p>
                    <h3>{detail.healie.full_name}</h3>
                  </div>
                </div>
                <div className={styles.appointmentCompactGrid}>
                  <DetailItem
                    label="Email"
                    value={detail.healie.email}
                    fallback="No email on file"
                  />
                  <DetailItem
                    label="Phone"
                    value={detail.healie.phone_number}
                    fallback="No phone number on file"
                  />
                  <DetailItem label="Gender" value={detail.healie.gender} />
                  <DetailItem
                    label="Date of birth"
                    value={detail.healie.date_of_birth}
                  />
                  <DetailItem
                    label="Healie since"
                    value={formatAdminDateTime(detail.healie.created_at)}
                  />
                  <DetailItem
                    label="Healie ID"
                    value={detail.healie.user_id}
                  />
                </div>
              </section>

              <section className={styles.appointmentPersonBlock}>
                <div className={styles.appointmentPersonHeader}>
                  <span className={styles.appointmentAvatar}>
                    {getInitials(detail.healer.full_name)}
                  </span>
                  <div>
                    <p className={styles.summaryLabel}>Healer Details</p>
                    <h3>{detail.healer.full_name}</h3>
                  </div>
                </div>
                <div className={styles.appointmentCompactGrid}>
                  <DetailItem
                    label="Email"
                    value={detail.healer.email}
                    fallback="No email on file"
                  />
                  <DetailItem label="Title" value={detail.healer.title} />
                  <DetailItem
                    label="Specialization"
                    value={detail.healer.specialization}
                  />
                  <DetailItem label="City" value={detail.healer.city} />
                  <DetailItem
                    label="Experience"
                    value={
                      detail.healer.experience_years !== null
                        ? `${detail.healer.experience_years} years`
                        : null
                    }
                  />
                  <DetailItem
                    label="Fee"
                    value={formatMoney(
                      detail.healer.fee_amount,
                      detail.healer.fee_currency,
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
          {canManageLegacyFreeRequest ? (
            <article className={styles.appointmentPaymentPanel}>
              <div>
                <p className={styles.sectionEyebrow}>Admin actions</p>
                <h2 className={styles.sectionTitle}>Resolve pending appointment</h2>
                <p className={styles.manualPaymentBody}>
                  This is a legacy zero-cost booking awaiting an administrative
                  decision.
                </p>
              </div>

              {appointmentActionError ? (
                <p className={styles.errorBanner}>{appointmentActionError}</p>
              ) : null}
              {appointmentActionNotice ? (
                <p className={styles.successBanner}>{appointmentActionNotice}</p>
              ) : null}

              <div className={styles.actionRow}>
                <button
                  type="button"
                  className={styles.primaryButton}
                  disabled={appointmentActionPending}
                  onClick={() =>
                    void handleLegacyFreeAppointmentAction(
                      "confirm_legacy_free_appointment",
                    )
                  }
                >
                  {appointmentActionPending ? "Saving…" : "Confirm appointment"}
                </button>
                <button
                  type="button"
                  className={styles.dangerButton}
                  disabled={appointmentActionPending}
                  onClick={() =>
                    void handleLegacyFreeAppointmentAction(
                      "cancel_legacy_free_appointment",
                    )
                  }
                >
                  Cancel appointment
                </button>
              </div>
            </article>
          ) : null}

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

      {cancellationModalMode ? (
        <div
          className={styles.modalOverlay}
          role="dialog"
          aria-modal="true"
          aria-labelledby="cancellation-request-modal-title"
          onClick={() => {
            if (!cancellationPending) {
              setCancellationModalMode(null);
            }
          }}
        >
          <form
            className={`${styles.modalCard} ${styles.panel}`.trim()}
            onSubmit={handleCancellationSubmit}
            onClick={(event) => event.stopPropagation()}
          >
            <div className={styles.sectionHeader}>
              <div>
                <p className={styles.sectionEyebrow}>Cancellation request</p>
                <h3
                  id="cancellation-request-modal-title"
                  className={styles.sectionTitle}
                >
                  {cancellationModalMode === "approve"
                    ? "Approve and cancel"
                    : cancellationModalMode === "decline"
                      ? "Decline request"
                      : "Record a refund"}
                </h3>
                <p className={styles.sectionBody}>
                  {cancellationModalMode === "approve"
                    ? "The healie will see that the cancellation was approved."
                    : cancellationModalMode === "decline"
                      ? "The healie will see why the appointment is staying active."
                      : "Add the refund details that should be shared with the healie once email sending is connected."}
                </p>
              </div>
            </div>

            {cancellationModalMode === "refund" ? (
              <>
                <label className={styles.modalField}>
                  <span className={styles.fieldLabel}>Refund details</span>
                  <select
                    className={styles.searchInput}
                    value={refundStatus}
                    onChange={(event) =>
                      setRefundStatus(
                        event.target.value as AdminAppointmentRefundStatus,
                      )
                    }
                  >
                    <option value="pending">Pending</option>
                    <option value="not_required">Not required</option>
                    <option value="initiated">Initiated</option>
                    <option value="completed">Completed</option>
                    <option value="failed">Failed</option>
                  </select>
                </label>

                <label className={styles.modalField}>
                  <span className={styles.fieldLabel}>Amount</span>
                  <input
                    className={styles.searchInput}
                    inputMode="decimal"
                    value={refundAmount}
                    onChange={(event) => setRefundAmount(event.target.value)}
                    placeholder="Refund amount in rupees"
                  />
                </label>

                <label className={styles.modalField}>
                  <span className={styles.fieldLabel}>Currency</span>
                  <input
                    className={styles.searchInput}
                    value={refundCurrency}
                    onChange={(event) => setRefundCurrency(event.target.value)}
                    placeholder="INR"
                  />
                </label>

                <label className={styles.modalField}>
                  <span className={styles.fieldLabel}>Provider refund ID</span>
                  <input
                    className={styles.searchInput}
                    value={providerRefundId}
                    onChange={(event) => setProviderRefundId(event.target.value)}
                    placeholder="rfnd_..."
                  />
                </label>
              </>
            ) : null}

            <label className={styles.modalField}>
              <span className={styles.fieldLabel}>
                {cancellationModalMode === "refund"
                  ? "Message for this update"
                  : "Required reason"}
              </span>
              <textarea
                className={styles.modalTextArea}
                value={cancellationReason}
                onChange={(event) => setCancellationReason(event.target.value)}
                placeholder={
                  cancellationModalMode === "approve"
                    ? "Cancellation approved after reviewing the appointment and payment."
                    : cancellationModalMode === "decline"
                      ? "Appointment remains active because..."
                      : "Refund amount, provider reference, and note for the healie."
                }
                required
              />
            </label>

            {cancellationError ? (
              <p className={styles.modalError} role="alert">
                {cancellationError}
              </p>
            ) : null}

            <div className={styles.actionRow}>
              <button
                type="button"
                className={styles.secondaryButton}
                onClick={() => {
                  setCancellationModalMode(null);
                  setCancellationError(null);
                }}
                disabled={cancellationPending}
              >
                Cancel
              </button>
              <button
                type="submit"
                className={
                  cancellationModalMode === "approve"
                    ? styles.dangerButton
                    : styles.primaryButton
                }
                disabled={cancellationPending}
              >
                {cancellationPending
                  ? "Saving..."
                  : cancellationModalMode === "approve"
                    ? "Approve and cancel"
                    : cancellationModalMode === "decline"
                      ? "Decline request"
                      : "Record a refund"}
              </button>
            </div>
          </form>
        </div>
      ) : null}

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
