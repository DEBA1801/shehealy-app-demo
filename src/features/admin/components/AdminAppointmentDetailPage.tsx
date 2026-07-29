"use client";

import Link from "next/link";
import Image from "next/image";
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
      return styles.userBadgeActive;
    case "cancelled":
    case "no_show":
    case "payment_failed":
    case "payment_expired":
      return styles.userBadgeSuspended;
    case "payment_pending":
    case "requested":
    default:
      return styles.userBadgeRestricted;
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

function toDateInputValue(value: string): string {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "";
  }

  const normalized = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
  return normalized.toISOString().slice(0, 10);
}

function toTimeInputValue(value: string): string {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "";
  }

  return `${String(date.getHours()).padStart(2, "0")}:${String(date.getMinutes()).padStart(2, "0")}`;
}

function CopyButton({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = (e: React.MouseEvent) => {
    e.stopPropagation();
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  return (
    <button
      type="button"
      onClick={handleCopy}
      title="Copy to clipboard"
      style={{
        background: 'none',
        border: 'none',
        padding: '2px 4px',
        cursor: 'pointer',
        color: copied ? '#4ade80' : 'rgba(255,255,255,0.35)',
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        borderRadius: '4px',
        fontSize: '0.7rem',
        transition: 'all 0.15s ease',
      }}
    >
      {copied ? (
        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
          <polyline points="20 6 9 17 4 12" />
        </svg>
      ) : (
        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <rect x="9" y="9" width="13" height="13" rx="2" ry="2" />
          <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
        </svg>
      )}
    </button>
  );
}

function DetailItem({
  label,
  value,
  fallback = "—",
  copyable = false,
  valueClassName,
}: {
  label: string;
  value: string | null;
  fallback?: string;
  copyable?: boolean;
  valueClassName?: string;
}) {
  return (
    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '6px 0', fontSize: '0.78rem', borderBottom: '1px solid rgba(255,255,255,0.04)', gap: '8px', minWidth: 0 }}>
      <span style={{ color: 'rgba(255, 255, 255, 0.45)', flexShrink: 0 }}>{label}</span>
      <div style={{ display: 'flex', alignItems: 'center', gap: '4px', maxWidth: '70%', minWidth: 0 }}>
        <span
          className={valueClassName}
          style={{ fontWeight: 600, color: '#ffffff', textAlign: 'right', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', minWidth: 0 }}
          title={value || fallback}
        >
          {value || fallback}
        </span>
        {copyable && value ? <CopyButton text={value} /> : null}
      </div>
    </div>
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
    <DetailItem label={label} value={value} fallback={fallback} copyable={Boolean(value)} />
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

function AppointmentAvatar({
  imageUrl,
  name,
}: {
  imageUrl: string | null;
  name: string;
}) {
  const [imageFailed, setImageFailed] = useState(false);

  useEffect(() => {
    setImageFailed(false);
  }, [imageUrl]);

  if (!imageUrl || imageFailed) {
    return (
      <span className={styles.appointmentAvatarGradient} aria-hidden="true">
        {getInitials(name)}
      </span>
    );
  }

  return (
    <Image
      className={styles.appointmentAvatarImage}
      src={imageUrl}
      alt={`${name} profile photo`}
      width={40}
      height={40}
      sizes="40px"
      unoptimized
      onError={() => setImageFailed(true)}
    />
  );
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
    rescheduleAppointment,
    cancelAppointment,
  } = useAdminAppointmentDetail(appointmentId);
  const [isPrescriptionModalOpen, setPrescriptionModalOpen] = useState(false);
  const [isManualPaymentModalOpen, setManualPaymentModalOpen] = useState(false);
  const [cancellationModalMode, setCancellationModalMode] = useState<
    "approve" | "decline" | "refund" | "cancel" | null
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
  const [isRescheduleModalOpen, setRescheduleModalOpen] = useState(false);
  const [rescheduleDate, setRescheduleDate] = useState("");
  const [rescheduleStartTime, setRescheduleStartTime] = useState("");
  const [rescheduleEndTime, setRescheduleEndTime] = useState("");
  const [rescheduleReason, setRescheduleReason] = useState("");
  const [notifyHealie, setNotifyHealie] = useState(true);
  const [notifyHealer, setNotifyHealer] = useState(true);
  const [reschedulePending, setReschedulePending] = useState(false);
  const [rescheduleError, setRescheduleError] = useState<string | null>(null);
  const [rescheduleTimezone, setRescheduleTimezone] = useState("");

  const medicationRows = useMemo(
    () =>
      parsePrescriptionMedicationRows(
        detail?.consultation_note?.prescription_text ?? null,
      ),
    [detail?.consultation_note?.prescription_text],
  );

  useEffect(() => {
    setRescheduleTimezone(
      Intl.DateTimeFormat().resolvedOptions().timeZone || "your device timezone",
    );
  }, []);

  useEffect(() => {
    if (
      !isPrescriptionModalOpen &&
      !isManualPaymentModalOpen &&
      !cancellationModalMode &&
      !isRescheduleModalOpen
    ) {
      return;
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setPrescriptionModalOpen(false);
        setManualPaymentModalOpen(false);
        if (!cancellationPending) {
          setCancellationModalMode(null);
        }
        if (!reschedulePending) {
          setRescheduleModalOpen(false);
        }
      }
    }

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", handleKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [
    isPrescriptionModalOpen,
    isManualPaymentModalOpen,
    cancellationModalMode,
    cancellationPending,
    isRescheduleModalOpen,
    reschedulePending,
  ]);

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

    if (cancellationModalMode !== "cancel" && !targetRequest) {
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
      if (cancellationModalMode === "cancel") {
        await cancelAppointment(trimmedReason);
      } else if (cancellationModalMode === "approve") {
        await mutateCancellationRequest({
          action: "approve_cancellation_request",
          requestId: targetRequest!.id,
          reason: trimmedReason,
        });
      } else if (cancellationModalMode === "decline") {
        await mutateCancellationRequest({
          action: "decline_cancellation_request",
          requestId: targetRequest!.id,
          reason: trimmedReason,
        });
      } else {
        await mutateCancellationRequest({
          action: "record_refund_status",
          requestId: targetRequest!.id,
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

  function openRescheduleModal() {
    if (!detail) {
      return;
    }

    setRescheduleDate(toDateInputValue(detail.starts_at));
    setRescheduleStartTime(toTimeInputValue(detail.starts_at));
    setRescheduleEndTime(
      toTimeInputValue(detail.ends_at ?? detail.starts_at),
    );
    setRescheduleReason("");
    setNotifyHealie(true);
    setNotifyHealer(true);
    setRescheduleError(null);
    setAppointmentActionNotice(null);
    setRescheduleModalOpen(true);
  }

  async function handleRescheduleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const startsAt = new Date(`${rescheduleDate}T${rescheduleStartTime}:00`);
    const endsAt = new Date(`${rescheduleDate}T${rescheduleEndTime}:00`);
    const reason = rescheduleReason.trim();

    if (
      Number.isNaN(startsAt.getTime()) ||
      Number.isNaN(endsAt.getTime()) ||
      endsAt <= startsAt
    ) {
      setRescheduleError("Choose a valid start and end time.");
      return;
    }

    if (startsAt.getTime() <= Date.now()) {
      setRescheduleError("The new appointment time must be in the future.");
      return;
    }

    if (!reason) {
      setRescheduleError("Add a reason before rescheduling the appointment.");
      return;
    }

    setReschedulePending(true);
    setRescheduleError(null);

    try {
      await rescheduleAppointment({
        startsAt: startsAt.toISOString(),
        endsAt: endsAt.toISOString(),
        reason,
        notifyHealie,
        notifyHealer,
      });
      setRescheduleModalOpen(false);
      setAppointmentActionNotice("Appointment rescheduled successfully.");
    } catch (caughtError) {
      setRescheduleError(
        caughtError instanceof Error
          ? caughtError.message
          : "Something went wrong while rescheduling the appointment.",
      );
    } finally {
      setReschedulePending(false);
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
  const canAdminReschedule =
    (detail.status === "requested" || detail.status === "confirmed") &&
    new Date(detail.starts_at).getTime() > Date.now() &&
    !hasPendingCancellationRequest;
  const canAdminCancel =
    ["payment_pending", "requested", "confirmed"].includes(detail.status) &&
    new Date(detail.starts_at).getTime() > Date.now();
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
      {/* ── Top Bar: Back & ID ── */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '14px' }}>
        <Link
          href="/admin?workspace=appointments"
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '6px',
            fontSize: '0.8rem',
            fontWeight: 600,
            color: '#c9aef7',
            textDecoration: 'none',
            padding: '4px 10px',
            borderRadius: '6px',
            background: 'rgba(168, 85, 247, 0.1)',
            border: '1px solid rgba(168, 85, 247, 0.2)',
          }}
        >
          <span>←</span> Back to Appointments
        </Link>
        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.75rem', color: 'rgba(255,255,255,0.4)' }}>
          <span>ID:</span>
          <code style={{ background: 'rgba(255,255,255,0.06)', padding: '2px 6px', borderRadius: '4px', color: '#e2e8f0', fontFamily: 'monospace' }}>
            {detail.id.slice(0, 8)}...
          </code>
          <CopyButton text={detail.id} />
        </div>
      </div>

      <div className={styles.appointmentDetailLayout}>
        <main className={styles.appointmentMainColumn}>
      {/* ── Main Detail Container Card ── */}
      <div className={styles.appointmentPrimaryCard} style={{
        background: 'rgba(18, 12, 30, 0.65)',
        border: '1px solid rgba(255, 255, 255, 0.08)',
        borderRadius: '16px',
        boxShadow: '0 12px 40px rgba(0, 0, 0, 0.35)',
        backdropFilter: 'blur(16px)',
      }}>
        {/* ── Header Hero Card ── */}
        <div style={{
          padding: '16px 20px',
          borderRadius: '12px',
          background: 'linear-gradient(135deg, rgba(30,20,55,0.7) 0%, rgba(18,12,32,0.8) 100%)',
          border: '1px solid rgba(255,255,255,0.08)',
          boxShadow: '0 8px 32px rgba(0,0,0,0.3)',
          marginBottom: '16px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '14px'
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
            <div className={styles.appointmentCalendarRedesign}>
              <span>{new Date(detail.starts_at).toLocaleDateString("en-IN", { month: "short" })}</span>
              <strong>{new Date(detail.starts_at).toLocaleDateString("en-IN", { day: "2-digit" })}</strong>
            </div>
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                <h1 style={{ fontSize: '1.15rem', fontWeight: 600, color: '#ffffff', margin: 0 }}>
                  {formatModeLabel(detail.consultation_mode)} Consultation
                </h1>
                <span className={`${styles.statusBadge} ${getAppointmentToneClass(detail.status)}`.trim()} style={{ fontSize: '0.7rem', padding: '3px 8px' }}>
                  {getAdminAppointmentStatusLabel(detail.status)}
                </span>
              </div>
              <p style={{ fontSize: '0.78rem', color: 'rgba(255,255,255,0.5)', margin: '4px 0 0 0' }}>
                {formatAdminDateTime(detail.starts_at)}
              </p>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap', justifyContent: 'flex-end' }}>
            <div style={{ textAlign: 'right' }}>
              <p style={{ fontSize: '0.62rem', textTransform: 'uppercase', color: 'rgba(255,255,255,0.4)', margin: 0, fontWeight: 600, letterSpacing: '0.04em' }}>Fee</p>
              <p style={{ fontSize: '1.25rem', fontWeight: 600, color: '#ffffff', margin: '2px 0 0 0' }}>
                {formatMoney(paymentAmount, paymentCurrency)}
              </p>
            </div>
            {detail.payment?.status ? (
              <span className={styles.neutralBadge} style={{ fontSize: '0.7rem', padding: '3px 9px' }}>
                {paymentStatusLabel}
              </span>
            ) : null}
          </div>
        </div>

        {appointmentActionNotice ? (
          <p className={styles.successBanner} role="status" style={{ margin: '0 0 16px', padding: '10px 12px', fontSize: '0.78rem' }}>
            {appointmentActionNotice}
          </p>
        ) : null}

        {/* ── Cancellation Alert (conditional) ── */}
        {shouldShowCancellationCase ? (
          <article className={styles.cancellationCaseCard} style={{ borderRadius: '10px', border: '1px solid rgba(239,68,68,0.2)', padding: '12px 14px', background: 'rgba(239,68,68,0.05)', marginBottom: '16px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
              <div>
                <p style={{ fontSize: '0.68rem', textTransform: 'uppercase', color: '#ef4444', fontWeight: 600, margin: 0 }}>Cancellation Case</p>
                <p style={{ fontSize: '0.75rem', color: 'rgba(255,255,255,0.6)', margin: '2px 0 0 0' }}>
                  {cancellationCaseRequest ? getCancellationStatusCopy(cancellationCaseRequest.status) : "Waiting for admin review"}
                  {" · "}{formatAdminDateTime(cancellationRequestedAt)}
                </p>
              </div>
              <div style={{ display: 'flex', gap: '6px' }}>
                {latestCancellationRequest ? (
                  <button type="button" className={styles.secondaryButton} onClick={() => { setCancellationReason(""); setCancellationError(null); setRefundCurrency(paymentCurrency?.trim().toUpperCase() || "INR"); setCancellationModalMode("refund"); }} style={{ fontSize: '0.72rem', minHeight: '26px', padding: '0 8px' }}>
                    Record refund
                  </button>
                ) : null}
                {pendingCancellationRequest ? (
                  <>
                    <button type="button" className={styles.dangerButton} onClick={() => { setCancellationReason(""); setCancellationError(null); setCancellationModalMode("approve"); }} style={{ fontSize: '0.72rem', minHeight: '26px', padding: '0 8px' }}>Approve</button>
                    <button type="button" className={styles.secondaryButton} onClick={() => { setCancellationReason(""); setCancellationError(null); setCancellationModalMode("decline"); }} style={{ fontSize: '0.72rem', minHeight: '26px', padding: '0 8px' }}>Decline</button>
                  </>
                ) : null}
              </div>
            </div>
            <div className={styles.cancellationActionList}>
              {cancellationActionRows.map((row) => {
                const isExpanded = expandedCancellationRowId === row.id;
                const rowSummary = (<span className={styles.cancellationActionRowSummary}><span>{row.label}</span><time>{formatAdminDateTime(row.occurredAt)}</time></span>);
                return (
                  <div key={row.id} className={styles.cancellationActionItem}>
                    {row.reason ? (
                      <button type="button" className={styles.cancellationActionRowButton} aria-expanded={isExpanded} onClick={() => setExpandedCancellationRowId(isExpanded ? null : row.id)}>
                        {rowSummary}<span className={styles.cancellationActionExpandIcon} aria-hidden="true" />
                      </button>
                    ) : (<div className={styles.cancellationActionRowStatic}>{rowSummary}</div>)}
                    {row.reason && isExpanded ? <p className={styles.cancellationActionReason}>{row.reason}</p> : null}
                  </div>
                );
              })}
            </div>
          </article>
        ) : null}

        {/* ── 2-Column Dashboard Grid ── */}
        <div className={styles.appointmentDetailContentGrid}>

          {/* LEFT COLUMN: Participants & Clinical Notes */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>

            {/* Participants Card */}
            <div style={{
              padding: '14px',
              borderRadius: '12px',
              background: 'rgba(20, 14, 33, 0.35)',
              border: '1px solid rgba(255,255,255,0.06)'
            }}>
              <p style={{ fontSize: '0.65rem', fontWeight: 600, textTransform: 'uppercase', color: 'rgba(255,255,255,0.35)', margin: '0 0 10px 0', letterSpacing: '0.06em' }}>
                Participants
              </p>

              <div className={styles.appointmentParticipantsGrid}>
                {/* Healie Side */}
                <div style={{ padding: '10px 12px', borderRadius: '8px', background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.04)', minWidth: 0 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '8px', minWidth: 0 }}>
                    <AppointmentAvatar
                      imageUrl={detail.healie.photo_url}
                      name={detail.healie.full_name}
                    />
                    <div style={{ minWidth: 0 }}>
                      <span style={{ fontSize: '0.6rem', fontWeight: 600, textTransform: 'uppercase', color: '#c9aef7' }}>Healie</span>
                      <h3 style={{ fontSize: '0.85rem', fontWeight: 600, color: '#ffffff', margin: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={detail.healie.full_name}>
                        {detail.healie.full_name}
                      </h3>
                    </div>
                  </div>
                  <DetailItem label="Email" value={detail.healie.email} fallback="—" copyable />
                  <DetailItem label="Phone" value={detail.healie.phone_number} fallback="—" copyable />
                </div>

                {/* Healer Side */}
                <div style={{ padding: '10px 12px', borderRadius: '8px', background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.04)', minWidth: 0 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '8px', minWidth: 0 }}>
                    <AppointmentAvatar
                      imageUrl={detail.healer.photo_url}
                      name={detail.healer.full_name}
                    />
                    <div style={{ minWidth: 0 }}>
                      <span style={{ fontSize: '0.6rem', fontWeight: 600, textTransform: 'uppercase', color: '#93c5fd' }}>Healer</span>
                      <h3 style={{ fontSize: '0.85rem', fontWeight: 600, color: '#ffffff', margin: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={detail.healer.full_name}>
                        {detail.healer.full_name}
                      </h3>
                    </div>
                  </div>
                  <DetailItem label="Title" value={detail.healer.title} fallback="—" />
                  <DetailItem label="Specialization" value={detail.healer.specialization} fallback="—" />
                </div>
              </div>
            </div>

            {/* Clinical Notes & Prescription */}
            <div style={{
              padding: '14px',
              borderRadius: '12px',
              background: 'rgba(20, 14, 33, 0.35)',
              border: '1px solid rgba(255,255,255,0.06)'
            }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
                <p style={{ fontSize: '0.65rem', fontWeight: 600, textTransform: 'uppercase', color: 'rgba(255,255,255,0.35)', margin: 0, letterSpacing: '0.06em' }}>
                  Clinical Notes & Care Plan
                </p>
                {!hasClinicalNotes ? (
                  <span style={{ fontSize: '0.68rem', color: 'rgba(255,255,255,0.35)', background: 'rgba(255,255,255,0.04)', padding: '2px 7px', borderRadius: '4px' }}>
                    None
                  </span>
                ) : null}
              </div>

              {hasClinicalNotes ? (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  {detail.booking_notes ? (
                    <div style={{ padding: '10px', borderRadius: '8px', background: 'rgba(255, 255, 255, 0.02)', border: '1px solid rgba(255, 255, 255, 0.04)' }}>
                      <span style={{ fontSize: '0.62rem', fontWeight: 600, textTransform: 'uppercase', color: '#c9aef7', display: 'block', marginBottom: '2px' }}>
                        Booking Notes from Healie
                      </span>
                      <p style={{ fontSize: '0.78rem', color: '#e2e8f0', margin: 0, lineHeight: 1.45 }}>
                        {detail.booking_notes}
                      </p>
                    </div>
                  ) : null}

                  {hasPrescriptionRecord ? (
                    <button
                      type="button"
                      onClick={() => setPrescriptionModalOpen(true)}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        padding: '10px 12px',
                        borderRadius: '8px',
                        background: 'rgba(168, 85, 247, 0.06)',
                        border: '1px solid rgba(168, 85, 247, 0.2)',
                        cursor: 'pointer',
                        textAlign: 'left',
                        width: '100%',
                      }}
                    >
                      <div>
                        <span style={{ fontSize: '0.62rem', fontWeight: 600, textTransform: 'uppercase', color: '#c9aef7', display: 'block' }}>
                          Prescription & Guidance
                        </span>
                        <p style={{ fontSize: '0.78rem', fontWeight: 600, color: '#ffffff', margin: '2px 0 0 0' }}>
                          {prescriptionPreview}
                        </p>
                        <p style={{ fontSize: '0.68rem', color: 'rgba(255,255,255,0.4)', margin: '1px 0 0 0' }}>
                          {medicationRows.length > 0
                            ? `${medicationRows.length} medication${medicationRows.length > 1 ? "s" : ""} prescribed`
                            : "Care guidance only"}
                        </p>
                      </div>
                      <span style={{ color: '#c9aef7', fontSize: '1rem', paddingLeft: '8px' }}>→</span>
                    </button>
                  ) : null}
                </div>
              ) : (
                <p style={{ fontSize: '0.78rem', color: 'rgba(255,255,255,0.35)', margin: 0, fontStyle: 'italic' }}>
                  No notes or prescriptions recorded yet.
                </p>
              )}
            </div>
          </div>

          {/* RIGHT COLUMN: Payment Details & Admin Controls */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>

            {/* Payment Card */}
            <div style={{
              padding: '14px',
              borderRadius: '12px',
              background: 'rgba(20, 14, 33, 0.35)',
              border: '1px solid rgba(255,255,255,0.06)'
            }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px', flexWrap: 'wrap', gap: '6px' }}>
                <p style={{ fontSize: '0.65rem', fontWeight: 600, textTransform: 'uppercase', color: 'rgba(255,255,255,0.35)', margin: 0, letterSpacing: '0.06em' }}>
                  Payment Info
                </p>
                {detail.payment?.status ? (
                  <span className={styles.neutralBadge} style={{ fontSize: '0.68rem', padding: '2px 7px', maxWidth: '100%', whiteSpace: 'normal', textAlign: 'right' }}>
                    {paymentStatusLabel}
                  </span>
                ) : null}
              </div>

              <div style={{ padding: '8px 10px', borderRadius: '6px', background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.04)', marginBottom: '8px' }}>
                <span style={{ fontSize: '0.6rem', color: 'rgba(255,255,255,0.4)', textTransform: 'uppercase' }}>Amount</span>
                <p style={{ fontSize: '1.25rem', fontWeight: 600, color: '#ffffff', margin: '1px 0 0 0' }}>
                  {formatMoney(paymentAmount, paymentCurrency)}
                </p>
              </div>

              <DetailItem label="Payment Source" value={detail.payment?.payment_source_label ?? null} fallback={detail.payment ? "Razorpay" : "No record"} />
              {detail.discount_coupon_code ? <DetailItem label="Coupon" value={detail.discount_coupon_code} copyable /> : null}

              <div style={{ marginTop: '6px', paddingTop: '6px', borderTop: '1px solid rgba(255,255,255,0.04)' }}>
                <PaymentIdItem label="Razorpay Order ID" value={detail.payment?.razorpay_order_id ?? null} fallback="—" />
                <PaymentIdItem label="Razorpay Payment ID" value={detail.payment?.razorpay_payment_id ?? null} fallback={getRazorpayPaymentIdFallback(detail.payment?.status)} />
              </div>

            </div>

          </div>

        </div>
      </div>
        </main>

        <aside className={styles.appointmentOpsColumn} aria-labelledby="appointment-actions-title">
          <section className={styles.appointmentActionsCard}>
            <div className={styles.appointmentActionsHeader}>
              <h2 id="appointment-actions-title">Appointment actions</h2>
              <p>Manage this consultation</p>
            </div>

            {appointmentActionError ? (
              <p className={styles.errorBanner} role="alert">
                {appointmentActionError}
              </p>
            ) : null}

            <div className={styles.appointmentActionsList}>
              <button
                type="button"
                className={styles.appointmentActionButton}
                onClick={openRescheduleModal}
                disabled={!canAdminReschedule || appointmentActionPending}
              >
                <span className={styles.appointmentActionIcon} aria-hidden="true">
                  <svg viewBox="0 0 24 24" focusable="false">
                    <path d="M20 11a8 8 0 0 0-14.8-4M4 4v5h5M4 13a8 8 0 0 0 14.8 4M20 20v-5h-5" />
                  </svg>
                </span>
                <span>
                  <strong>Reschedule</strong>
                  <small>{canAdminReschedule ? "Choose a new date and time" : "Unavailable for this appointment"}</small>
                </span>
              </button>

              <button
                type="button"
                className={`${styles.appointmentActionButton} ${styles.appointmentActionButtonDanger}`.trim()}
                onClick={() => {
                  setCancellationReason("");
                  setCancellationError(null);
                  setCancellationModalMode(
                    pendingCancellationRequest ? "approve" : "cancel",
                  );
                }}
                disabled={!canAdminCancel || appointmentActionPending}
              >
                <span className={styles.appointmentActionIcon} aria-hidden="true">
                  <svg viewBox="0 0 24 24" focusable="false">
                    <circle cx="12" cy="12" r="9" />
                    <path d="m9 9 6 6M15 9l-6 6" />
                  </svg>
                </span>
                <span>
                  <strong>Cancel appointment</strong>
                  <small>
                    {pendingCancellationRequest
                      ? "Review the healie's pending request"
                      : canAdminCancel
                        ? "Requires a reason and confirmation"
                        : "Unavailable for this appointment"}
                  </small>
                </span>
              </button>

              {manualPaymentAvailability.available ? (
                <button
                  type="button"
                  className={styles.appointmentActionButton}
                  onClick={() => {
                    setManualPaymentError(null);
                    setManualPaymentModalOpen(true);
                  }}
                >
                  <span className={styles.appointmentActionIcon} aria-hidden="true">
                    <svg viewBox="0 0 24 24" focusable="false">
                      <rect x="3" y="6" width="18" height="13" rx="2" />
                      <path d="M3 10h18M7 15h4" />
                    </svg>
                  </span>
                  <span>
                    <strong>Mark as paid</strong>
                    <small>Record a verified manual payment</small>
                  </span>
                </button>
              ) : null}

              {canManageLegacyFreeRequest ? (
                <button
                  type="button"
                  className={styles.appointmentActionButton}
                  disabled={appointmentActionPending}
                  onClick={() => void handleLegacyFreeAppointmentAction("confirm_legacy_free_appointment")}
                >
                  <span className={styles.appointmentActionIcon} aria-hidden="true">
                    <svg viewBox="0 0 24 24" focusable="false">
                      <path d="m5 12 4 4L19 6" />
                    </svg>
                  </span>
                  <span>
                    <strong>{appointmentActionPending ? "Saving…" : "Confirm appointment"}</strong>
                    <small>Confirm this legacy zero-cost booking</small>
                  </span>
                </button>
              ) : null}
            </div>

            <p className={styles.appointmentActionsFootnote}>
              Any changes are recorded in the admin audit logs for reference
            </p>
          </section>
        </aside>
      </div>

      {isRescheduleModalOpen ? (
        <div
          className={styles.modalOverlay}
          role="dialog"
          aria-modal="true"
          aria-labelledby="admin-reschedule-modal-title"
          onClick={() => {
            if (!reschedulePending) {
              setRescheduleModalOpen(false);
            }
          }}
        >
          <form
            className={`${styles.modalCard} ${styles.panel} ${styles.rescheduleModalCard}`.trim()}
            onSubmit={handleRescheduleSubmit}
            onClick={(event) => event.stopPropagation()}
          >
            <header className={styles.rescheduleModalHeader}>
              <div className={styles.rescheduleModalTitleRow}>
                <span className={styles.rescheduleModalIcon} aria-hidden="true">
                  <svg viewBox="0 0 24 24" focusable="false">
                    <path d="M8 3v3M16 3v3M4 9h16" />
                    <rect x="3" y="5" width="18" height="16" rx="3" />
                    <path d="M8 15h8M13 12l3 3-3 3" />
                  </svg>
                </span>
                <div>
                  <h3 id="admin-reschedule-modal-title" className={styles.sectionTitle}>
                    Reschedule appointment
                  </h3>
                  <p className={styles.sectionBody}>Choose a new date and time.</p>
                </div>
              </div>
              <button
                type="button"
                className={styles.rescheduleModalClose}
                aria-label="Close reschedule dialog"
                onClick={() => {
                  setRescheduleModalOpen(false);
                  setRescheduleError(null);
                }}
                disabled={reschedulePending}
              >
                <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
                  <path d="m6 6 12 12M18 6 6 18" />
                </svg>
              </button>
            </header>

            <div className={styles.rescheduleModalBody}>
              <section className={styles.rescheduleCurrentSummary}>
                <div className={styles.rescheduleCurrentDate}>
                  <span>
                    {new Date(detail.starts_at).toLocaleDateString("en-IN", { month: "short" })}
                  </span>
                  <strong>
                    {new Date(detail.starts_at).toLocaleDateString("en-IN", { day: "2-digit" })}
                  </strong>
                </div>
                <div className={styles.rescheduleCurrentCopy}>
                  <span>Current appointment</span>
                  <strong>{formatAdminDateTime(detail.starts_at)}</strong>
                </div>
                <span className={styles.rescheduleAppointmentMode}>
                  {formatModeLabel(detail.consultation_mode)}
                </span>
              </section>

              <fieldset className={styles.rescheduleScheduleFields}>
                <legend className={styles.rescheduleScheduleHeading}>
                  <span>New schedule</span>
                  <small>{rescheduleTimezone || "Device timezone"}</small>
                </legend>
                <div className={styles.rescheduleFieldGrid}>
                  <label className={styles.modalField}>
                    <span className={styles.fieldLabel}>Date</span>
                    <input
                      className={styles.inputFieldRedesign}
                      type="date"
                      min={toDateInputValue(new Date().toISOString())}
                      value={rescheduleDate}
                      onChange={(event) => setRescheduleDate(event.target.value)}
                      autoFocus
                      required
                    />
                  </label>
                  <label className={styles.modalField}>
                    <span className={styles.fieldLabel}>Start time</span>
                    <input
                      className={styles.inputFieldRedesign}
                      type="time"
                      value={rescheduleStartTime}
                      onChange={(event) => setRescheduleStartTime(event.target.value)}
                      required
                    />
                  </label>
                  <label className={styles.modalField}>
                    <span className={styles.fieldLabel}>End time</span>
                    <input
                      className={styles.inputFieldRedesign}
                      type="time"
                      value={rescheduleEndTime}
                      onChange={(event) => setRescheduleEndTime(event.target.value)}
                      required
                    />
                  </label>
                </div>
              </fieldset>

              <label className={styles.modalField}>
                <span className={styles.fieldLabel}>Reason for rescheduling</span>
                <textarea
                  className={styles.modalTextArea}
                  value={rescheduleReason}
                  onChange={(event) => setRescheduleReason(event.target.value)}
                  placeholder="Why is this appointment being rescheduled?"
                  required
                />
              </label>

              <fieldset className={styles.rescheduleNotifications}>
                <legend>Notify participants</legend>
                <div className={styles.rescheduleNotificationGrid}>
                  <label>
                    <input
                      type="checkbox"
                      checked={notifyHealie}
                      onChange={(event) => setNotifyHealie(event.target.checked)}
                    />
                    <span>
                      <strong>{detail.healie.full_name}</strong>
                      <small>Healie</small>
                    </span>
                  </label>
                  <label>
                    <input
                      type="checkbox"
                      checked={notifyHealer}
                      onChange={(event) => setNotifyHealer(event.target.checked)}
                    />
                    <span>
                      <strong>{detail.healer.full_name}</strong>
                      <small>Healer</small>
                    </span>
                  </label>
                </div>
              </fieldset>

              {rescheduleError ? (
                <p className={styles.modalError} role="alert">
                  {rescheduleError}
                </p>
              ) : null}
            </div>

            <footer className={styles.rescheduleModalActions}>
              <button
                type="button"
                className={styles.secondaryButton}
                onClick={() => {
                  setRescheduleModalOpen(false);
                  setRescheduleError(null);
                }}
                disabled={reschedulePending}
              >
                Keep current time
              </button>
              <button
                type="submit"
                className={styles.primaryButton}
                disabled={
                  reschedulePending ||
                  !rescheduleDate ||
                  !rescheduleStartTime ||
                  !rescheduleEndTime ||
                  !rescheduleReason.trim()
                }
              >
                {reschedulePending ? "Rescheduling..." : "Confirm reschedule"}
              </button>
            </footer>
          </form>
        </div>
      ) : null}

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
            className={`${styles.modalCard} ${styles.panel} ${styles.cancellationModalCard}`.trim()}
            onSubmit={handleCancellationSubmit}
            onClick={(event) => event.stopPropagation()}
          >
            <header className={styles.cancellationModalHeader}>
              <div className={styles.cancellationModalTitleRow}>
                <span className={styles.cancellationModalIcon} aria-hidden="true">
                  <svg viewBox="0 0 24 24" focusable="false">
                    <path d="M8 3v3M16 3v3M4 9h16" />
                    <rect x="3" y="5" width="18" height="16" rx="3" />
                    <path d="m9 13 6 6M15 13l-6 6" />
                  </svg>
                </span>
                <div>
                  <h3
                    id="cancellation-request-modal-title"
                    className={styles.sectionTitle}
                  >
                    {cancellationModalMode === "approve"
                      ? "Approve cancellation?"
                      : cancellationModalMode === "decline"
                        ? "Decline request?"
                        : cancellationModalMode === "cancel"
                          ? "Cancel appointment?"
                          : "Record refund"}
                  </h3>
                  {cancellationModalMode === "decline" ? (
                    <p className={styles.sectionBody}>The appointment will remain active.</p>
                  ) : cancellationModalMode === "refund" ? (
                    <p className={styles.sectionBody}>Save the refund details for reference.</p>
                  ) : null}
                </div>
              </div>
              <button
                type="button"
                className={styles.cancellationModalClose}
                aria-label="Close cancellation dialog"
                onClick={() => {
                  setCancellationModalMode(null);
                  setCancellationError(null);
                }}
                disabled={cancellationPending}
              >
                <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
                  <path d="m6 6 12 12M18 6 6 18" />
                </svg>
              </button>
            </header>

            <div className={styles.cancellationModalBody}>
              <section
                className={styles.cancellationAppointmentSummary}
                aria-label="Appointment being updated"
              >
                <div className={styles.cancellationAppointmentDate}>
                  <span>
                    {new Date(detail.starts_at).toLocaleDateString("en-IN", { month: "short" })}
                  </span>
                  <strong>
                    {new Date(detail.starts_at).toLocaleDateString("en-IN", { day: "2-digit" })}
                  </strong>
                </div>
                <div className={styles.cancellationAppointmentCopy}>
                  <strong>{formatAdminDateTime(detail.starts_at)}</strong>
                  <span>{detail.healie.full_name} with {detail.healer.full_name}</span>
                </div>
                <span className={styles.cancellationAppointmentMode}>
                  {formatModeLabel(detail.consultation_mode)}
                </span>
              </section>

              {cancellationModalMode === "cancel" || cancellationModalMode === "approve" ? (
                <div className={styles.cancellationConsequences}>
                  <span>
                    <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
                      <path d="M8 3v3M16 3v3M4 9h16" />
                      <rect x="3" y="5" width="18" height="16" rx="3" />
                    </svg>
                    Slot will be released
                  </span>
                  <span>
                    <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
                      <path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4" />
                    </svg>
                    Both participants will be notified
                  </span>
                </div>
              ) : null}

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
                    ? "Refund note"
                    : cancellationModalMode === "decline"
                      ? "Reason for declining"
                      : "Reason for cancellation"}
                </span>
                <textarea
                  className={styles.modalTextArea}
                  value={cancellationReason}
                  onChange={(event) => setCancellationReason(event.target.value)}
                  placeholder={
                    cancellationModalMode === "approve"
                      ? "Why is this cancellation being approved?"
                      : cancellationModalMode === "decline"
                        ? "Why is this request being declined?"
                        : cancellationModalMode === "cancel"
                          ? "Why is this appointment being cancelled?"
                          : "Add a note about this refund."
                  }
                  autoFocus
                  required
                />
              </label>

              {cancellationError ? (
                <p className={styles.modalError} role="alert">
                  {cancellationError}
                </p>
              ) : null}
            </div>

            <footer className={styles.cancellationModalActions}>
              <button
                type="button"
                className={styles.secondaryButton}
                onClick={() => {
                  setCancellationModalMode(null);
                  setCancellationError(null);
                }}
                disabled={cancellationPending || !cancellationReason.trim()}
              >
                {cancellationModalMode === "cancel" || cancellationModalMode === "approve"
                  ? "Keep appointment"
                  : "Go back"}
              </button>
              <button
                type="submit"
                className={
                  cancellationModalMode === "approve"
                    ? styles.dangerButton
                    : cancellationModalMode === "cancel"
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
                      : cancellationModalMode === "cancel"
                        ? "Cancel appointment"
                        : "Record a refund"}
              </button>
            </footer>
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
