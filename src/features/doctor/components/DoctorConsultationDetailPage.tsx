"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";

import styles from "@/src/features/doctor/components/DoctorPortalPage.module.css";
import detailStyles from "@/src/features/doctor/components/DoctorConsultationDetailPage.module.css";
import { DoctorPortalLoadingState } from "@/src/features/doctor/components/DoctorPortalStates";
import {
  getDoctorAppointmentQuickActions,
  getDoctorAppointmentStatusPresentation,
  type DoctorAppointmentStatusValue,
  type DoctorAppointmentStatusVariant,
} from "@/src/features/doctor/lib/doctorAppointmentStatus";
import type {
  DoctorCareStatus,
  DoctorConsultationDetail,
} from "@/src/features/doctor/lib/doctorPortal";
import { hasInitialConsultationDetailData } from "@/src/features/doctor/lib/doctorPortalInitialState";
import {
  buildFollowUpPresetDateIso,
  createMedicationRow,
  formatAppointmentStatusLabel,
  formatAppointmentTimeRange,
  formatCareStatusLabel,
  formatConsultationModeLabel,
  formatDateOnly,
  formatDateTime,
  formatMedicationRows,
  formatOutcomeLabel,
  formatPatientDemographics,
  getAppointmentNotes,
  getPatientInitials,
  getVisitReason,
  parseMedicationRows,
  type FollowUpPresetId,
  type MedicationRow,
} from "@/src/features/doctor/lib/doctorConsultationDetailHelpers";
import { getConsultationPrimarySubmitLabel } from "@/src/features/doctor/lib/consultationSaveAction";
import {
  countPrescriptionMedications,
  getPrescriptionPreviewText,
  parsePrescriptionMedicationRows,
} from "@/src/features/doctor/lib/prescriptions";
import { getPrescriptionHistoryDisplayTimestamp } from "@/src/features/doctor/lib/prescriptionHistory";
import PhotoInitialsAvatar from "@/src/shared/components/PhotoInitialsAvatar";
import { clientAuthedFetchJson } from "@/src/shared/lib/clientSession";

type DoctorConsultationDetailPageProps = {
  appointmentId: string;
  initialDetail?: DoctorConsultationDetail | null;
};

type PendingStatusConfirmation = {
  actionId: string;
  nextStatus: DoctorAppointmentStatusValue;
  successMessage: string;
  title: string;
  body: string;
  confirmLabel: string;
};

function getAppointmentStatusClassName(
  variant: DoctorAppointmentStatusVariant,
): string {
  switch (variant) {
    case "pending":
      return detailStyles.statusPending;
    case "confirmed":
      return detailStyles.statusConfirmed;
    case "in_progress":
      return detailStyles.statusInProgress;
    case "completed":
      return detailStyles.statusCompleted;
    case "cancelled":
    default:
      return detailStyles.statusCancelled;
  }
}

function getPaymentBadgeClassName(
  tone: NonNullable<
    DoctorConsultationDetail["appointment"]["payment_badge"]
  >["tone"],
): string {
  switch (tone) {
    case "success":
      return detailStyles.paymentBadgeSuccess;
    case "pending":
      return detailStyles.paymentBadgePending;
    case "danger":
      return detailStyles.paymentBadgeDanger;
    case "muted":
    default:
      return detailStyles.paymentBadgeMuted;
  }
}

function getDoctorVideoAccessMessage(
  detail: DoctorConsultationDetail,
): string | null {
  if (detail.appointment.mode !== "video") {
    return null;
  }

  if (detail.video_access.can_join) {
    return null;
  }

  switch (detail.video_access.blocked_reason) {
    case "payment_pending":
      return "Video access opens after patient payment is verified.";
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

export default function DoctorConsultationDetailPage({
  appointmentId,
  initialDetail = null,
}: DoctorConsultationDetailPageProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const workflowSectionRef = useRef<HTMLElement | null>(null);
  const [loading, setLoading] = useState(
    !hasInitialConsultationDetailData(initialDetail),
  );
  const [saving, setSaving] = useState(false);
  const [saveState, setSaveState] = useState<"idle" | "saved">("idle");
  const [error, setError] = useState<string | null>(null);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);
  const [showSuccessState, setShowSuccessState] = useState(false);
  const [detail, setDetail] = useState<DoctorConsultationDetail | null>(
    initialDetail,
  );
  const [noteText, setNoteText] = useState(
    initialDetail?.note?.note_text ?? "",
  );
  const [followUpPlan, setFollowUpPlan] = useState(
    initialDetail?.note?.follow_up_plan ?? "",
  );
  const [presentingConcern, setPresentingConcern] = useState(
    initialDetail?.note?.presenting_concern ?? "",
  );
  const [clinicalObservations, setClinicalObservations] = useState(
    initialDetail?.note?.clinical_observations ?? "",
  );
  const [carePlan, setCarePlan] = useState(
    initialDetail?.note?.care_plan ?? "",
  );
  const [followUpPreset, setFollowUpPreset] = useState<FollowUpPresetId>("");
  const [careStatus, setCareStatus] = useState<DoctorCareStatus>(
    initialDetail?.care_status?.status ?? "ongoing_care",
  );
  const [careStatusNote, setCareStatusNote] = useState(
    initialDetail?.care_status?.notes ?? "",
  );
  const [medicationRows, setMedicationRows] = useState<MedicationRow[]>([
    ...parseMedicationRows(initialDetail?.note?.prescription_text ?? null),
  ]);
  const [selectedPrescriptionId, setSelectedPrescriptionId] = useState<
    string | null
  >(null);
  const [pendingActionId, setPendingActionId] = useState<string | null>(null);
  const [pendingStatusConfirmation, setPendingStatusConfirmation] =
    useState<PendingStatusConfirmation | null>(null);

  function resetPrescriptionFormState() {
    setNoteText("");
    setFollowUpPlan("");
    setPresentingConcern("");
    setClinicalObservations("");
    setCarePlan("");
    setMedicationRows([createMedicationRow()]);
    setFollowUpPreset("");
  }

  function hasSavedPrescriptionContent(
    note: DoctorConsultationDetail["note"] | null | undefined,
  ) {
    return Boolean(
      note?.note_text?.trim() ||
      note?.prescription_text?.trim() ||
      note?.follow_up_plan?.trim() ||
      note?.presenting_concern?.trim() ||
      note?.clinical_observations?.trim() ||
      note?.care_plan?.trim() ||
      note?.follow_up_at,
    );
  }

  function applyDetailState(
    data: DoctorConsultationDetail,
    options?: { syncForm?: boolean },
  ) {
    setDetail(data);

    if (options?.syncForm === false) {
      return;
    }

    setNoteText(data.note?.note_text ?? "");
    setFollowUpPlan(data.note?.follow_up_plan ?? "");
    setPresentingConcern(data.note?.presenting_concern ?? "");
    setClinicalObservations(data.note?.clinical_observations ?? "");
    setCarePlan(data.note?.care_plan ?? "");
    setMedicationRows(
      parseMedicationRows(data.note?.prescription_text ?? null),
    );
    setFollowUpPreset("");
    setCareStatus(data.care_status?.status ?? "ongoing_care");
    setCareStatusNote(data.care_status?.notes ?? "");
  }

  async function fetchDetail(options?: {
    showLoading?: boolean;
    syncForm?: boolean;
  }) {
    if (options?.showLoading !== false) {
      setLoading(true);
    }

    setError(null);

    const data = (await clientAuthedFetchJson(
      `/api/doctor/appointments/${appointmentId}`,
      {
        onMissingSession: () => {
          window.location.href = `/auth?type=doctor&next=${encodeURIComponent(`/doctor/consultations/${appointmentId}`)}`;
        },
        defaultErrorMessage: "Failed to load consultation.",
      },
    )) as DoctorConsultationDetail;

    applyDetailState(data, { syncForm: options?.syncForm });
    return data;
  }

  useEffect(() => {
    if (hasInitialConsultationDetailData(initialDetail)) {
      return;
    }

    let active = true;

    async function loadDetail() {
      setStatusNotice(null);

      try {
        await fetchDetail({ syncForm: true });

        if (!active) {
          return;
        }
      } catch (caughtError) {
        if (!active) {
          return;
        }

        setError(
          caughtError instanceof Error
            ? caughtError.message
            : "Something went wrong while loading the consultation.",
        );
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    void loadDetail();

    return () => {
      active = false;
    };
  }, [appointmentId, initialDetail]);

  useEffect(() => {
    async function refreshDetailFromHistoryRestore() {
      try {
        await fetchDetail({ showLoading: false, syncForm: false });
      } catch {
        // Keep the current detail visible if the background refresh fails.
      }
    }

    function handlePageShow(event: PageTransitionEvent) {
      if (!event.persisted) {
        return;
      }

      void refreshDetailFromHistoryRestore();
    }

    window.addEventListener("pageshow", handlePageShow);

    return () => {
      window.removeEventListener("pageshow", handlePageShow);
    };
  }, [appointmentId]);

  useEffect(() => {
    if (loading || !detail || searchParams.get("mode") !== "edit") {
      return;
    }

    workflowSectionRef.current?.scrollIntoView({
      behavior: "smooth",
      block: "start",
    });
  }, [detail, loading, searchParams]);

  const selectedPrescription =
    detail?.prescription_history.find(
      (entry) => entry.id === selectedPrescriptionId,
    ) ?? null;
  const selectedPrescriptionRows = parsePrescriptionMedicationRows(
    selectedPrescription?.prescription_text ?? null,
  );
  const appointmentStatusPresentation = detail
    ? getDoctorAppointmentStatusPresentation({
        status: detail.appointment.status as DoctorAppointmentStatusValue,
        startsAt: detail.appointment.starts_at,
        endsAt: detail.appointment.ends_at,
      })
    : null;
  const appointmentQuickActions = detail
    ? getDoctorAppointmentQuickActions({
        status: detail.appointment.status as DoctorAppointmentStatusValue,
        startsAt: detail.appointment.starts_at,
        endsAt: detail.appointment.ends_at,
        canReschedule: detail.appointment.can_reschedule,
      })
    : [];
  const prescriptionFormLocked = detail?.appointment.status === "no_show";
  const prescriptionFormDisabled =
    !detail?.notes_available || prescriptionFormLocked;
  const videoJoinHref =
    detail?.video_access.can_join && detail.video_access.join_path
      ? detail.video_access.join_path
      : null;
  const videoAccessMessage = detail
    ? getDoctorVideoAccessMessage(detail)
    : null;

  useEffect(() => {
    if (!selectedPrescriptionId && !pendingStatusConfirmation) {
      return;
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        if (pendingStatusConfirmation) {
          closeStatusConfirmation();
        } else {
          closePrescriptionModal();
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
  }, [pendingStatusConfirmation, selectedPrescriptionId]);

  function openPrescriptionModal(prescriptionId: string) {
    setSelectedPrescriptionId(prescriptionId);
  }

  function closePrescriptionModal() {
    setSelectedPrescriptionId(null);
  }

  function openStatusConfirmation(params: PendingStatusConfirmation) {
    setPendingStatusConfirmation(params);
  }

  function closeStatusConfirmation() {
    setPendingStatusConfirmation(null);
  }

  function scrollToWorkflow() {
    workflowSectionRef.current?.scrollIntoView({
      behavior: "smooth",
      block: "start",
    });
  }

  async function updateAppointmentStatus(params: {
    nextStatus: DoctorAppointmentStatusValue;
    actionId: string;
    successMessage: string;
  }) {
    setPendingActionId(params.actionId);
    setError(null);
    setStatusNotice(null);
    setPendingStatusConfirmation(null);

    try {
      const updatedDetail = (await clientAuthedFetchJson(
        `/api/doctor/appointments/${appointmentId}`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
          },
          onMissingSession: () => {
            window.location.href = `/auth?type=doctor&next=${encodeURIComponent(`/doctor/consultations/${appointmentId}`)}`;
          },
          defaultErrorMessage: "Failed to update appointment status.",
          body: JSON.stringify({
            status: params.nextStatus,
          }),
        },
      )) as DoctorConsultationDetail;

      applyDetailState(updatedDetail, { syncForm: false });
      setStatusNotice(params.successMessage);
      setShowSuccessState(false);
      setSaveState("idle");
    } catch (caughtError) {
      setError(
        caughtError instanceof Error
          ? caughtError.message
          : "Something went wrong while updating the appointment.",
      );
    } finally {
      setPendingActionId(null);
    }
  }

  async function persistConsultation(options?: { markComplete?: boolean }) {
    if (!detail) {
      return;
    }

    if (detail.appointment.status === "no_show") {
      setError("Prescription editing is disabled for unattended appointments.");
      return;
    }

    setSaving(true);
    setPendingActionId(options?.markComplete ? "complete-visit" : null);
    setSaveState("idle");
    setError(null);
    setStatusNotice(null);
    setShowSuccessState(false);

    try {
      const shouldClearPrescriptionFormAfterSave = !hasSavedPrescriptionContent(
        detail.note,
      );
      const followUpAtIso = buildFollowUpPresetDateIso(
        followUpPreset,
        detail?.appointment.starts_at ?? null,
      );
      const formattedPrescriptionText = formatMedicationRows(medicationRows);

      const data = (await clientAuthedFetchJson(
        `/api/doctor/appointments/${appointmentId}`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
          },
          onMissingSession: () => {
            window.location.href = `/auth?type=doctor&next=${encodeURIComponent(`/doctor/consultations/${appointmentId}`)}`;
          },
          defaultErrorMessage: "Failed to save consultation.",
          body: JSON.stringify({
            status: detail.appointment.status,
            note_text: noteText,
            prescription_text: formattedPrescriptionText,
            follow_up_plan: followUpPlan,
            presenting_concern: presentingConcern,
            clinical_observations: clinicalObservations,
            care_plan: carePlan,
            follow_up_at: followUpAtIso,
            appointment_outcome: detail?.note?.appointment_outcome ?? null,
            care_status: careStatus,
            care_status_note: careStatusNote,
            next_review_due_at: followUpAtIso,
          }),
        },
      )) as DoctorConsultationDetail;

      applyDetailState(data, {
        syncForm: !shouldClearPrescriptionFormAfterSave,
      });

      if (shouldClearPrescriptionFormAfterSave) {
        resetPrescriptionFormState();
      }

      setSaveState("saved");

      if (options?.markComplete && data.appointment.status === "confirmed") {
        const completedDetail = (await clientAuthedFetchJson(
          `/api/doctor/appointments/${appointmentId}`,
          {
            method: "PATCH",
            headers: {
              "Content-Type": "application/json",
            },
            onMissingSession: () => {
              window.location.href = `/auth?type=doctor&next=${encodeURIComponent(`/doctor/consultations/${appointmentId}`)}`;
            },
            defaultErrorMessage: "Failed to update appointment status.",
            body: JSON.stringify({
              status: "completed",
            }),
          },
        )) as DoctorConsultationDetail;

        applyDetailState(completedDetail, { syncForm: false });
        setStatusNotice("Consultation marked as completed.");
      }

      window.setTimeout(() => {
        setShowSuccessState(true);
      }, 500);
    } catch (caughtError) {
      setError(
        caughtError instanceof Error
          ? caughtError.message
          : "Something went wrong while saving the consultation.",
      );
    } finally {
      setSaving(false);
      setPendingActionId(null);
    }
  }

  async function saveConsultation(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    await persistConsultation({
      markComplete: detail?.appointment.status === "confirmed",
    });
  }

  function handleEditAgain() {
    setShowSuccessState(false);
    setSaveState("idle");
  }

  return (
    <main className={detailStyles.page}>
      <header className={detailStyles.pageHeader}>
        <div className={detailStyles.headerLead}>
          <button
            type="button"
            className={detailStyles.backButton}
            onClick={() => router.back()}
            aria-label="Go back"
          >
            <svg viewBox="0 0 20 20" focusable="false">
              <path d="M11.75 4.5 6.25 10l5.5 5.5" />
            </svg>
          </button>
          <div>
            <h1 className={detailStyles.pageTitle}>Appointment Details</h1>
            <p className={detailStyles.pageBody}>
              Review the schedule, patient context, and the clinical workflow
              from one place.
            </p>
          </div>
        </div>

        <div className={detailStyles.headerActions}>
          {videoJoinHref ? (
            <Link
              className={`${detailStyles.headerAction} ${detailStyles.videoHeaderAction}`}
              href={videoJoinHref}
            >
              <svg viewBox="0 0 20 20" focusable="false" aria-hidden="true">
                <path d="M7 4.75v10.5L15.25 10 7 4.75Z" />
              </svg>
              <span>Join Consultation</span>
            </Link>
          ) : null}
          {detail?.appointment.can_reschedule ? (
            <Link
              className={detailStyles.headerAction}
              href={`/doctor/appointments/${appointmentId}/reschedule`}
            >
              <svg viewBox="0 0 20 20" focusable="false">
                <rect x="3" y="4.25" width="14" height="12.5" rx="2" />
                <path d="M6.25 2.75v3M13.75 2.75v3M3 8h14" />
              </svg>
              <span>Reschedule</span>
            </Link>
          ) : null}
          {videoAccessMessage ? (
            <p className={detailStyles.headerNotice}>{videoAccessMessage}</p>
          ) : null}
        </div>
      </header>

      {loading ? (
        <DoctorPortalLoadingState
          title="Loading consultation"
          body="Pulling together patient context and workflow data."
        />
      ) : null}

      {!loading && error ? (
        <section className={detailStyles.noticeCard}>
          <h2 className={detailStyles.sectionTitle}>Appointment issue</h2>
          <p className={detailStyles.sectionBody}>{error}</p>
        </section>
      ) : null}

      {!loading && !error && statusNotice ? (
        <section
          className={`${styles.infoCard} ${styles.successCard} ${detailStyles.inlineNotice}`}
        >
          <h2 className={styles.sectionTitle}>Appointment updated</h2>
          <p className={styles.sectionBody}>{statusNotice}</p>
        </section>
      ) : null}

      {!loading && !error && detail ? (
        <>
          <section className={detailStyles.overviewLayout}>
            <article className={detailStyles.primaryCard}>
              <div className={detailStyles.cardHeader}>
                <div className={detailStyles.cardLead}>
                  <span className={detailStyles.sectionIcon} aria-hidden="true">
                    <svg viewBox="0 0 20 20" focusable="false">
                      <circle cx="10" cy="10" r="7" />
                      <path d="M10 8v4M10 5.75h.01" />
                    </svg>
                  </span>
                  <div>
                    <p className={detailStyles.cardEyebrow}>Appointment</p>
                    <h2 className={detailStyles.cardTitle}>
                      {detail.appointment.appointment_type}
                    </h2>
                    <p className={detailStyles.cardMeta}>
                      Appointment #
                      {detail.appointment.id.slice(0, 8).toUpperCase()} •
                      Created on {formatDateOnly(detail.appointment.created_at)}
                    </p>
                  </div>
                </div>
                {detail.appointment.payment_badge ? (
                  <span
                    className={`${detailStyles.paymentBadge} ${getPaymentBadgeClassName(detail.appointment.payment_badge.tone)}`.trim()}
                  >
                    {detail.appointment.payment_badge.label}
                  </span>
                ) : null}
              </div>

              {appointmentStatusPresentation ? (
                <section className={detailStyles.statusActionPanel}>
                  <div className={detailStyles.statusActionLead}>
                    <div className={detailStyles.statusActionHeader}>
                      <p className={detailStyles.detailLabel}>
                        Appointment status
                      </p>
                      <span
                        className={`${detailStyles.statusBadge} ${getAppointmentStatusClassName(appointmentStatusPresentation.variant)}`.trim()}
                      >
                        {appointmentStatusPresentation.label}
                      </span>
                    </div>
                    <p className={detailStyles.statusActionBody}>
                      {appointmentStatusPresentation.description}
                    </p>
                  </div>
                  <div className={detailStyles.statusActionButtons}>
                    {appointmentQuickActions.map((action) => {
                      if (action.id === "reschedule") {
                        return (
                          <Link
                            key={action.id}
                            className={styles.secondaryButton}
                            href={`/doctor/appointments/${appointmentId}/reschedule`}
                          >
                            {action.label}
                          </Link>
                        );
                      }

                      if (action.id === "open_notes") {
                        return (
                          <button
                            key={action.id}
                            className={styles.primaryButton}
                            type="button"
                            onClick={scrollToWorkflow}
                          >
                            {action.label}
                          </button>
                        );
                      }

                      return (
                        <button
                          key={action.id}
                          className={
                            action.tone === "destructive"
                              ? detailStyles.destructiveActionButton
                              : action.tone === "secondary"
                                ? styles.secondaryButton
                                : styles.primaryButton
                          }
                          type="button"
                          disabled={pendingActionId === action.id}
                          onClick={() =>
                            action.id === "cancel" ||
                            action.id === "mark_unattended"
                              ? openStatusConfirmation({
                                  actionId: action.id,
                                  nextStatus: (action.nextStatus ??
                                    detail.appointment
                                      .status) as DoctorAppointmentStatusValue,
                                  successMessage:
                                    action.id === "cancel"
                                      ? "Appointment cancelled."
                                      : "Appointment marked as unattended.",
                                  title:
                                    action.id === "cancel"
                                      ? "Cancel this appointment?"
                                      : "Mark this appointment as unattended?",
                                  body:
                                    action.id === "cancel"
                                      ? "This will cancel the appointment and notify the patient and doctor."
                                      : "This will mark the appointment as unattended and update the clinical record.",
                                  confirmLabel:
                                    action.id === "cancel"
                                      ? "Cancel appointment"
                                      : "Mark unattended",
                                })
                              : void updateAppointmentStatus({
                                  actionId: action.id,
                                  nextStatus: (action.nextStatus ??
                                    detail.appointment
                                      .status) as DoctorAppointmentStatusValue,
                                  successMessage:
                                    action.id === "confirm"
                                      ? "Appointment confirmed."
                                      : "Appointment updated.",
                                })
                          }
                        >
                          {pendingActionId === action.id
                            ? "Updating..."
                            : action.label}
                        </button>
                      );
                    })}
                  </div>
                </section>
              ) : null}

              <div className={detailStyles.detailsGrid}>
                <div className={detailStyles.detailItem}>
                  <span className={detailStyles.detailIcon} aria-hidden="true">
                    <svg viewBox="0 0 20 20" focusable="false">
                      <rect x="3" y="4.25" width="14" height="12.5" rx="2" />
                      <path d="M6.25 2.75v3M13.75 2.75v3M3 8h14" />
                    </svg>
                  </span>
                  <div>
                    <p className={detailStyles.detailLabel}>Date</p>
                    <p className={detailStyles.detailValue}>
                      {formatDateOnly(detail.appointment.starts_at)}
                    </p>
                  </div>
                </div>

                <div className={detailStyles.detailItem}>
                  <span className={detailStyles.detailIcon} aria-hidden="true">
                    <svg viewBox="0 0 20 20" focusable="false">
                      <circle cx="10" cy="10" r="6.75" />
                      <path d="M10 6.5v4l2.75 1.75" />
                    </svg>
                  </span>
                  <div>
                    <p className={detailStyles.detailLabel}>Time</p>
                    <p className={detailStyles.detailValue}>
                      {formatAppointmentTimeRange(detail)}
                    </p>
                  </div>
                </div>

                <div className={detailStyles.detailItem}>
                  <span className={detailStyles.detailIcon} aria-hidden="true">
                    <svg viewBox="0 0 20 20" focusable="false">
                      <path d="M4.5 6.5h11M4.5 10h11M4.5 13.5h7.5" />
                    </svg>
                  </span>
                  <div>
                    <p className={detailStyles.detailLabel}>
                      Consultation mode
                    </p>
                    <p className={detailStyles.detailValue}>
                      {formatConsultationModeLabel(detail.appointment.mode)}
                    </p>
                  </div>
                </div>

                <div className={detailStyles.detailItem}>
                  <span className={detailStyles.detailIcon} aria-hidden="true">
                    <svg viewBox="0 0 20 20" focusable="false">
                      <path d="M10 17s5-4.25 5-8.5A5 5 0 0 0 5 8.5C5 12.75 10 17 10 17Z" />
                      <circle cx="10" cy="8.5" r="1.75" />
                    </svg>
                  </span>
                  <div>
                    <p className={detailStyles.detailLabel}>Location</p>
                    <p className={detailStyles.detailValue}>
                      {detail.appointment.location_label ??
                        (detail.appointment.mode === "in_person"
                          ? "Clinic location pending"
                          : "Online")}
                    </p>
                    {detail.appointment.meeting_provider ? (
                      <p className={detailStyles.detailBody}>
                        Via {detail.appointment.meeting_provider}
                      </p>
                    ) : null}
                  </div>
                </div>

                <div className={detailStyles.detailItem}>
                  <span className={detailStyles.detailIcon} aria-hidden="true">
                    <svg viewBox="0 0 20 20" focusable="false">
                      <path d="M6 4.75h5.75L15 8v7.25A1.75 1.75 0 0 1 13.25 17H6.75A1.75 1.75 0 0 1 5 15.25v-8.75A1.75 1.75 0 0 1 6.75 4.75Z" />
                      <path d="M11.75 4.75V8H15" />
                    </svg>
                  </span>
                  <div>
                    <p className={detailStyles.detailLabel}>Reason for visit</p>
                    <p className={detailStyles.detailValue}>
                      {getVisitReason(detail)}
                    </p>
                  </div>
                </div>

                <div className={detailStyles.detailItem}>
                  <span className={detailStyles.detailIcon} aria-hidden="true">
                    <svg viewBox="0 0 20 20" focusable="false">
                      <path d="M6 4.75h5.75L15 8v7.25A1.75 1.75 0 0 1 13.25 17H6.75A1.75 1.75 0 0 1 5 15.25v-8.75A1.75 1.75 0 0 1 6.75 4.75Z" />
                      <path d="M7.75 10h4.5M7.75 13h4.5M11.75 4.75V8H15" />
                    </svg>
                  </span>
                  <div>
                    <p className={detailStyles.detailLabel}>Notes</p>
                    <p className={detailStyles.detailValue}>
                      {getAppointmentNotes(detail)}
                    </p>
                    {detail.doctor_brief.snapshot_points.length > 0 ? (
                      <div className={detailStyles.inlineContextList}>
                        {detail.doctor_brief.snapshot_points.map((point) => (
                          <p
                            key={point}
                            className={detailStyles.inlineContextItem}
                          >
                            {point}
                          </p>
                        ))}
                      </div>
                    ) : null}
                    {detail.doctor_brief.risk_flags.length > 0 ? (
                      <div className={detailStyles.inlineContextList}>
                        {detail.doctor_brief.risk_flags.map((flag) => (
                          <p
                            key={flag}
                            className={`${detailStyles.inlineContextItem} ${detailStyles.inlineContextAlert}`.trim()}
                          >
                            {flag}
                          </p>
                        ))}
                      </div>
                    ) : null}
                  </div>
                </div>
              </div>

              <div className={detailStyles.contextBlock}>
                <div className={detailStyles.contextHeader}>
                  <h3 className={detailStyles.contextTitle}>Patient context</h3>
                  <p className={detailStyles.contextBody}>
                    Recent signals and booking context for this appointment.
                  </p>
                </div>

                <div className={detailStyles.contextGrid}>
                  {detail.doctor_brief.since_last_visit ? (
                    <div className={detailStyles.contextItem}>
                      <p className={detailStyles.detailLabel}>
                        Since last visit
                      </p>
                      <p className={detailStyles.detailValue}>
                        {detail.doctor_brief.since_last_visit}
                      </p>
                    </div>
                  ) : null}

                  <div className={detailStyles.contextItem}>
                    <p className={detailStyles.detailLabel}>
                      Latest chat signal
                    </p>
                    <p className={detailStyles.detailValue}>
                      {detail.doctor_brief.latest_chat_severity
                        ? `Risk: ${detail.doctor_brief.latest_chat_severity}${
                            detail.doctor_brief.latest_chat_escalation
                              ? " • escalation suggested"
                              : ""
                          }`
                        : "No recent Eiva signal available"}
                    </p>
                  </div>

                  <div className={detailStyles.contextItem}>
                    <p className={detailStyles.detailLabel}>Booking note</p>
                    <p className={detailStyles.detailValue}>
                      {detail.appointment.booking_notes?.trim() ||
                        "No booking note was added."}
                    </p>
                  </div>
                </div>
              </div>

              <p className={detailStyles.cardFooterMeta}>
                Last updated:{" "}
                {formatDateTime(
                  detail.note?.updated_at ??
                    detail.care_status?.last_reviewed_at ??
                    detail.appointment.created_at,
                )}
              </p>
            </article>

            <div className={detailStyles.sideColumn}>
              <aside className={detailStyles.sideCard}>
                <div className={detailStyles.sectionHeader}>
                  <span className={detailStyles.contactIcon} aria-hidden="true">
                    <svg viewBox="0 0 20 20" focusable="false">
                      <circle cx="10" cy="6.25" r="2.75" />
                      <path d="M4.75 15.5c.75-2.75 2.8-4.25 5.25-4.25s4.5 1.5 5.25 4.25" />
                    </svg>
                  </span>
                  <h2 className={detailStyles.sectionTitle}>
                    Patient Information
                  </h2>
                </div>

                <div className={detailStyles.identityBlock}>
                  <PhotoInitialsAvatar
                    src={detail.appointment.patient_photo_url}
                    initials={getPatientInitials(
                      detail.appointment.patient_name,
                    )}
                    className={detailStyles.avatar}
                    imageClassName={detailStyles.avatarImage}
                  />
                  <div>
                    <p className={detailStyles.identityName}>
                      {detail.appointment.patient_name}
                    </p>
                    <p className={detailStyles.identityMeta}>
                      {formatPatientDemographics(detail)}
                    </p>
                  </div>
                </div>

                <div className={detailStyles.contactList}>
                  <div className={detailStyles.contactRow}>
                    <span
                      className={detailStyles.contactIcon}
                      aria-hidden="true"
                    >
                      <svg viewBox="0 0 20 20" focusable="false">
                        <path d="M5.5 3.75h9A1.75 1.75 0 0 1 16.25 5.5v9A1.75 1.75 0 0 1 14.5 16.25h-9A1.75 1.75 0 0 1 3.75 14.5v-9A1.75 1.75 0 0 1 5.5 3.75Z" />
                        <path d="m4.5 6 5.5 4 5.5-4" />
                      </svg>
                    </span>
                    <p className={detailStyles.contactValue}>
                      {detail.appointment.patient_email ?? "Email unavailable"}
                    </p>
                  </div>
                  <div className={detailStyles.contactRow}>
                    <span
                      className={detailStyles.contactIcon}
                      aria-hidden="true"
                    >
                      <svg viewBox="0 0 20 20" focusable="false">
                        <path d="M6.1 4.5h2.15l1.05 2.65-1.6 1.6a11.3 11.3 0 0 0 3.55 3.55l1.6-1.6 2.65 1.05v2.15a1 1 0 0 1-1 1C8.76 14.9 5.1 11.24 5.1 6.5a1 1 0 0 1 1-1Z" />
                      </svg>
                    </span>
                    <p className={detailStyles.contactValue}>
                      {detail.appointment.patient_phone_number ??
                        "Phone unavailable"}
                    </p>
                  </div>
                </div>

                <Link className={detailStyles.sideCta} href="/doctor/patients">
                  View Patient Record
                </Link>
              </aside>

              <aside className={detailStyles.sideCard}>
                <div className={detailStyles.sectionHeader}>
                  <span className={detailStyles.contactIcon} aria-hidden="true">
                    <svg viewBox="0 0 20 20" focusable="false">
                      <path d="M6 4.75a2.25 2.25 0 0 1 4.5 0v1.5a2.25 2.25 0 1 1-4.5 0v-1.5ZM12 10.25v1.25a2.75 2.75 0 1 1-5.5 0v-1.25" />
                      <path d="M11.75 7.75A2.25 2.25 0 1 1 16.25 7v1.5a2.25 2.25 0 1 1-4.5 0v-.75" />
                    </svg>
                  </span>
                  <h2 className={detailStyles.sectionTitle}>
                    Doctor Information
                  </h2>
                </div>

                <div className={detailStyles.identityBlock}>
                  <PhotoInitialsAvatar
                    src={detail.appointment.doctor_photo_url}
                    initials={getPatientInitials(
                      detail.appointment.doctor_name,
                    )}
                    className={detailStyles.avatar}
                    imageClassName={detailStyles.avatarImage}
                  />
                  <div>
                    <p className={detailStyles.identityName}>
                      {detail.appointment.doctor_name}
                    </p>
                    <p className={detailStyles.identityMeta}>
                      {formatConsultationModeLabel(detail.appointment.mode)}
                    </p>
                  </div>
                </div>

                <div className={detailStyles.contactList}>
                  <div className={detailStyles.contactRow}>
                    <span
                      className={detailStyles.contactIcon}
                      aria-hidden="true"
                    >
                      <svg viewBox="0 0 20 20" focusable="false">
                        <path d="M5.5 3.75h9A1.75 1.75 0 0 1 16.25 5.5v9A1.75 1.75 0 0 1 14.5 16.25h-9A1.75 1.75 0 0 1 3.75 14.5v-9A1.75 1.75 0 0 1 5.5 3.75Z" />
                        <path d="m4.5 6 5.5 4 5.5-4" />
                      </svg>
                    </span>
                    <p className={detailStyles.contactValue}>
                      {detail.appointment.doctor_email ?? "Email unavailable"}
                    </p>
                  </div>
                  <div className={detailStyles.contactRow}>
                    <span
                      className={detailStyles.contactIcon}
                      aria-hidden="true"
                    >
                      <svg viewBox="0 0 20 20" focusable="false">
                        <path d="M10 17s5-4.25 5-8.5A5 5 0 0 0 5 8.5C5 12.75 10 17 10 17Z" />
                        <circle cx="10" cy="8.5" r="1.75" />
                      </svg>
                    </span>
                    <p className={detailStyles.contactValue}>
                      {detail.appointment.location_label ??
                        (detail.appointment.mode === "in_person"
                          ? "Clinic location pending"
                          : "Online")}
                    </p>
                  </div>
                </div>

                <Link className={detailStyles.sideCta} href="/doctor">
                  View Doctor Profile
                </Link>
              </aside>
            </div>
          </section>

          <div className={detailStyles.workflowStack}>
            <section
              ref={workflowSectionRef}
              id="consultation-workflow"
              className={`${styles.consultationWorkspace} ${detailStyles.workflowGrid}`}
            >
              <article
                className={`${styles.panel} ${styles.consultationWorkflowPanel} ${detailStyles.workflowPanel}`}
              >
                <div className={styles.panelHeader}>
                  <div>
                    <p className={styles.kicker}>Clinical workflow</p>
                    <p className={styles.sectionBody}>
                      Please update as per the current consultation.
                    </p>
                  </div>
                </div>

                {showSuccessState ? (
                  <section
                    className={`${styles.infoCard} ${styles.successCard} ${detailStyles.inlineNotice}`}
                  >
                    <h2 className={styles.sectionTitle}>Consultation saved</h2>
                    <p className={styles.sectionBody}>
                      Clinical notes, care status, and the follow-up plan were
                      saved successfully.
                    </p>
                    <div className={styles.detailListCompact}>
                      <div className={styles.detailRowCompact}>
                        <span className={styles.detailLabel}>Saved status</span>
                        <span className={styles.detailValue}>
                          {formatAppointmentStatusLabel(detail)}
                        </span>
                      </div>
                      <div className={styles.detailRowCompact}>
                        <span className={styles.detailLabel}>Care status</span>
                        <span className={styles.detailValue}>
                          {formatCareStatusLabel(
                            detail.care_status?.status ?? null,
                          )}
                        </span>
                      </div>
                      <div className={styles.detailRowCompact}>
                        <span className={styles.detailLabel}>Outcome</span>
                        <span className={styles.detailValue}>
                          {formatOutcomeLabel(
                            detail.note?.appointment_outcome ?? null,
                          )}
                        </span>
                      </div>
                    </div>
                    <div className={styles.inlineActions}>
                      <button
                        className={styles.secondaryButton}
                        type="button"
                        onClick={handleEditAgain}
                      >
                        Edit again
                      </button>
                    </div>
                  </section>
                ) : (
                  <form
                    className={styles.formStack}
                    onSubmit={saveConsultation}
                  >
                    <div
                      className={`${styles.consultationUtilityStrip} ${detailStyles.workflowToolbar}`.trim()}
                    >
                      <label className={styles.toolbarField}>
                        <span className={styles.inputLabel}>Care status</span>
                        <select
                          className={styles.input}
                          value={careStatus}
                          onChange={(event) =>
                            setCareStatus(
                              event.target.value as DoctorCareStatus,
                            )
                          }
                        >
                          <option value="new_patient">New patient</option>
                          <option value="ongoing_care">Ongoing care</option>
                          <option value="high_attention">High attention</option>
                          <option value="awaiting_response">
                            Awaiting response
                          </option>
                          <option value="completed_care">Completed care</option>
                        </select>
                      </label>
                    </div>

                    {!detail.notes_available ? (
                      <section className={styles.statusNotice}>
                        <div className={styles.statusNoticeHeader}>
                          <p className={styles.statusNoticeTitle}>
                            Notes unavailable
                          </p>
                        </div>
                        <p className={styles.statusNoticeBody}>
                          Appointment actions remain available above, but
                          structured notes are unavailable until the
                          `doctor_consultation_notes` table exists in Supabase.
                        </p>
                      </section>
                    ) : null}

                    {prescriptionFormLocked ? (
                      <section className={styles.statusNotice}>
                        <div className={styles.statusNoticeHeader}>
                          <p className={styles.statusNoticeTitle}>
                            Prescription locked
                          </p>
                        </div>
                        <p className={styles.statusNoticeBody}>
                          This appointment is marked unattended, so prescription
                          editing is disabled.
                        </p>
                      </section>
                    ) : null}

                    <article
                      aria-disabled={prescriptionFormLocked}
                      className={`${styles.prescriptionPad} ${
                        prescriptionFormLocked
                          ? detailStyles.prescriptionPadLocked
                          : ""
                      }`.trim()}
                    >
                      <header className={styles.prescriptionHeader}>
                        <div className={styles.prescriptionBrandBlock}>
                          <p className={styles.prescriptionLetterhead}>
                            SheHealy
                          </p>
                        </div>
                        <div className={styles.prescriptionMeta}>
                          <p className={styles.prescriptionMetaLine}>
                            Patient: {detail.appointment.patient_name}
                          </p>
                          <p className={styles.prescriptionMetaLine}>
                            Consultation:{" "}
                            {formatDateTime(detail.appointment.starts_at)}
                          </p>
                        </div>
                      </header>

                      <div className={styles.prescriptionSectionStack}>
                        <section
                          className={`${styles.prescriptionSection} ${detailStyles.workflowSection}`}
                        >
                          <div className={detailStyles.workflowSectionHeader}>
                            <p className={styles.prescriptionSectionLabel}>
                              Present Concerns &amp; Diagnosis
                            </p>
                          </div>
                          <div className={detailStyles.workflowFieldStack}>
                            <label className={detailStyles.workflowField}>
                              <span className={detailStyles.workflowFieldLabel}>
                                Present concerns
                              </span>
                              <textarea
                                className={`${styles.textarea} ${styles.prescriptionTextarea}`}
                                value={presentingConcern}
                                onChange={(event) =>
                                  setPresentingConcern(event.target.value)
                                }
                                placeholder="Summarize what the patient is presenting with today."
                                disabled={prescriptionFormDisabled}
                              />
                            </label>
                            <label className={detailStyles.workflowField}>
                              <span className={detailStyles.workflowFieldLabel}>
                                Diagnosis
                              </span>
                              <textarea
                                className={`${styles.textarea} ${styles.prescriptionTextarea}`}
                                value={clinicalObservations}
                                onChange={(event) =>
                                  setClinicalObservations(event.target.value)
                                }
                                placeholder="Record observations, working diagnosis, or clinical impressions."
                                disabled={prescriptionFormDisabled}
                              />
                            </label>
                          </div>
                        </section>

                        <section
                          className={`${styles.prescriptionSection} ${detailStyles.workflowSection}`}
                        >
                          <div className={detailStyles.workflowSectionHeader}>
                            <p className={styles.prescriptionSectionLabel}>
                              Care Plan &amp; Additional Notes
                            </p>
                          </div>
                          <div className={detailStyles.workflowFieldStack}>
                            <label className={detailStyles.workflowField}>
                              <span className={detailStyles.workflowFieldLabel}>
                                Care plan
                              </span>
                              <textarea
                                className={`${styles.textarea} ${styles.prescriptionTextarea}`}
                                value={carePlan}
                                onChange={(event) =>
                                  setCarePlan(event.target.value)
                                }
                                placeholder="Outline the care plan for this patient."
                                disabled={prescriptionFormDisabled}
                              />
                            </label>
                            <label className={detailStyles.workflowField}>
                              <span className={detailStyles.workflowFieldLabel}>
                                Additional notes
                              </span>
                              <textarea
                                className={`${styles.textarea} ${styles.prescriptionTextarea}`}
                                value={noteText}
                                onChange={(event) =>
                                  setNoteText(event.target.value)
                                }
                                placeholder="Add any extra consultation notes that should stay with the visit."
                                disabled={prescriptionFormDisabled}
                              />
                            </label>
                          </div>
                        </section>

                        <section
                          className={`${styles.prescriptionSection} ${detailStyles.workflowSection}`}
                        >
                          <div className={detailStyles.workflowSectionHeader}>
                            <p className={styles.prescriptionSectionLabel}>
                              Medication
                            </p>
                            <button
                              type="button"
                              className={detailStyles.addMedicationButton}
                              onClick={() =>
                                setMedicationRows((current) => [
                                  ...current,
                                  createMedicationRow(),
                                ])
                              }
                              disabled={prescriptionFormDisabled}
                              aria-label="Add medication row"
                            >
                              <span aria-hidden="true">+</span>
                            </button>
                          </div>

                          <div className={detailStyles.medicationTable}>
                            <div className={detailStyles.medicationHeaderRow}>
                              <span>Medicine</span>
                              <span>Dosage</span>
                              <span>Frequency</span>
                              <span>Duration</span>
                            </div>

                            <div className={detailStyles.medicationRows}>
                              {medicationRows.map((row) => (
                                <div
                                  key={row.id}
                                  className={detailStyles.medicationRow}
                                >
                                  <input
                                    className={`${styles.input} ${detailStyles.medicationInput}`.trim()}
                                    type="text"
                                    value={row.medicine}
                                    onChange={(event) =>
                                      setMedicationRows((current) =>
                                        current.map((entry) =>
                                          entry.id === row.id
                                            ? {
                                                ...entry,
                                                medicine: event.target.value,
                                              }
                                            : entry,
                                        ),
                                      )
                                    }
                                    placeholder="Medicine"
                                    disabled={prescriptionFormDisabled}
                                  />
                                  <input
                                    className={`${styles.input} ${detailStyles.medicationInput}`.trim()}
                                    type="text"
                                    value={row.dosage}
                                    onChange={(event) =>
                                      setMedicationRows((current) =>
                                        current.map((entry) =>
                                          entry.id === row.id
                                            ? {
                                                ...entry,
                                                dosage: event.target.value,
                                              }
                                            : entry,
                                        ),
                                      )
                                    }
                                    placeholder="Dosage"
                                    disabled={prescriptionFormDisabled}
                                  />
                                  <input
                                    className={`${styles.input} ${detailStyles.medicationInput}`.trim()}
                                    type="text"
                                    value={row.frequency}
                                    onChange={(event) =>
                                      setMedicationRows((current) =>
                                        current.map((entry) =>
                                          entry.id === row.id
                                            ? {
                                                ...entry,
                                                frequency: event.target.value,
                                              }
                                            : entry,
                                        ),
                                      )
                                    }
                                    placeholder="Frequency"
                                    disabled={prescriptionFormDisabled}
                                  />
                                  <div
                                    className={
                                      detailStyles.medicationDurationWrap
                                    }
                                  >
                                    <input
                                      className={`${styles.input} ${detailStyles.medicationInput}`.trim()}
                                      type="text"
                                      value={row.duration}
                                      onChange={(event) =>
                                        setMedicationRows((current) =>
                                          current.map((entry) =>
                                            entry.id === row.id
                                              ? {
                                                  ...entry,
                                                  duration: event.target.value,
                                                }
                                              : entry,
                                          ),
                                        )
                                      }
                                      placeholder="Duration"
                                      disabled={prescriptionFormDisabled}
                                    />
                                    {medicationRows.length > 1 ? (
                                      <button
                                        type="button"
                                        className={
                                          detailStyles.removeMedicationButton
                                        }
                                        onClick={() =>
                                          setMedicationRows((current) =>
                                            current.filter(
                                              (entry) => entry.id !== row.id,
                                            ),
                                          )
                                        }
                                        disabled={prescriptionFormDisabled}
                                        aria-label="Remove medication row"
                                      >
                                        ×
                                      </button>
                                    ) : null}
                                  </div>
                                </div>
                              ))}
                            </div>
                          </div>
                        </section>
                      </div>

                      <div className={styles.prescriptionFooter}>
                        <label className={styles.prescriptionDateField}>
                          <span className={styles.prescriptionSectionLabel}>
                            Follow-up timeline
                          </span>
                          <select
                            className={styles.input}
                            value={followUpPreset}
                            onChange={(event) =>
                              setFollowUpPreset(
                                event.target.value as FollowUpPresetId,
                              )
                            }
                            disabled={prescriptionFormDisabled}
                          >
                            <option value="">Not-required</option>
                            <option value="7_days">7 days</option>
                            <option value="1_month">1 month</option>
                            <option value="3_months">3 months</option>
                            <option value="6_months">6 months</option>
                            <option value="1_year">1 year</option>
                          </select>
                          {followUpPreset ? (
                            <p className={detailStyles.followUpHint}>
                              Follow-up will be scheduled for{" "}
                              {formatDateTime(
                                buildFollowUpPresetDateIso(
                                  followUpPreset,
                                  detail.appointment.starts_at,
                                ),
                              )}
                              .
                            </p>
                          ) : (
                            <p className={detailStyles.followUpHint}>
                              Optional. Choose a timeline only if this
                              consultation needs a follow-up.
                            </p>
                          )}
                        </label>
                      </div>
                    </article>

                    <div className={styles.inlineActions}>
                      <button
                        className={styles.primaryButton}
                        type="submit"
                        disabled={saving || prescriptionFormDisabled}
                      >
                        {getConsultationPrimarySubmitLabel({
                          appointmentStatus: detail.appointment.status,
                          saveState,
                          saving,
                        })}
                      </button>
                    </div>
                  </form>
                )}
              </article>

              <article
                className={`${styles.panel} ${styles.consultationTimelinePanel} ${detailStyles.workflowPanel}`}
              >
                <div className={styles.panelHeader}>
                  <div>
                    <p className={styles.kicker}>History</p>
                    <h2 className={styles.sectionTitle}>
                      Prescription and plan history
                    </h2>
                  </div>
                </div>

                <div className={styles.prescriptionList}>
                  {detail.prescription_history.length > 0 ? (
                    detail.prescription_history.map((prescription) => {
                      const medicationCount = countPrescriptionMedications(
                        prescription.prescription_text,
                      );
                      const historyTimestamp =
                        getPrescriptionHistoryDisplayTimestamp(prescription);

                      return (
                        <button
                          key={prescription.id}
                          type="button"
                          className={styles.prescriptionListItem}
                          onClick={() => openPrescriptionModal(prescription.id)}
                        >
                          <div className={styles.prescriptionListItemContent}>
                            <p className={styles.prescriptionSectionLabel}>
                              {historyTimestamp
                                ? formatDateTime(historyTimestamp)
                                : "Date not available"}
                            </p>
                            <p className={styles.sectionBody}>
                              <span className={detailStyles.historyPreviewText}>
                                {getPrescriptionPreviewText({
                                  prescriptionText:
                                    prescription.prescription_text,
                                  carePlan: prescription.care_plan,
                                })}
                              </span>
                            </p>
                            <p className={detailStyles.historyPreviewMeta}>
                              {medicationCount > 0
                                ? `${medicationCount} medication${
                                    medicationCount > 1 ? "s" : ""
                                  }`
                                : "Care guidance only"}
                            </p>
                          </div>
                          <span
                            style={{ color: "var(--color-shehealy-muted)" }}
                          >
                            →
                          </span>
                        </button>
                      );
                    })
                  ) : (
                    <article className={styles.itemCard}>
                      <p className={styles.itemTitle}>
                        No prescription history yet
                      </p>
                      <p className={styles.itemMeta}>
                        The latest prescription record from each consultation
                        will appear here.
                      </p>
                    </article>
                  )}
                </div>
              </article>
            </section>
          </div>
        </>
      ) : null}

      {selectedPrescriptionId ? (
        <div
          className={detailStyles.modalOverlay}
          role="dialog"
          aria-modal="true"
          aria-labelledby="doctor-prescription-modal-title"
          onClick={closePrescriptionModal}
        >
          <div
            className={detailStyles.modalCard}
            onClick={(event) => event.stopPropagation()}
          >
            <div className={detailStyles.modalHeader}>
              <div>
                <p className={styles.kicker}>Prescription</p>
                <h2
                  id="doctor-prescription-modal-title"
                  className={styles.sectionTitle}
                >
                  Prescription record
                </h2>
                <p className={styles.sectionBody}>
                  {selectedPrescription
                    ? `${
                        selectedPrescription.starts_at
                          ? formatDateTime(selectedPrescription.starts_at)
                          : "Date not available"
                      } • Updated ${formatDateTime(
                        selectedPrescription.updated_at,
                      )}`
                    : "This prescription entry could not be found."}
                </p>
              </div>
              <button
                type="button"
                className={detailStyles.modalCloseButton}
                aria-label="Close prescription"
                onClick={closePrescriptionModal}
              >
                ×
              </button>
            </div>

            {selectedPrescription ? (
              <div className={detailStyles.modalContent}>
                <section className={detailStyles.modalSection}>
                  <p className={detailStyles.modalLabel}>
                    Present concerns and diagnosis
                  </p>
                  <div className={detailStyles.modalGrid}>
                    <div className={detailStyles.modalInfoCard}>
                      <p className={detailStyles.modalLabel}>
                        Present concerns
                      </p>
                      <p className={detailStyles.modalBody}>
                        {selectedPrescription.presenting_concern?.trim() ||
                          "No present concerns were attached to this prescription entry."}
                      </p>
                    </div>
                    <div className={detailStyles.modalInfoCard}>
                      <p className={detailStyles.modalLabel}>Diagnosis</p>
                      <p className={detailStyles.modalBody}>
                        {selectedPrescription.clinical_observations?.trim() ||
                          "No diagnosis notes were attached to this prescription entry."}
                      </p>
                    </div>
                  </div>
                </section>

                <section className={detailStyles.modalSection}>
                  <p className={detailStyles.modalLabel}>Medication plan</p>
                  {selectedPrescriptionRows.length > 0 ? (
                    <div className={detailStyles.medicationTable}>
                      <div className={detailStyles.medicationHeaderRow}>
                        <span>Medicine</span>
                        <span>Dosage</span>
                        <span>Frequency</span>
                        <span>Duration</span>
                      </div>

                      <div className={detailStyles.medicationRows}>
                        {selectedPrescriptionRows.map((row, index) => (
                          <div
                            key={`${row.medicine}-${row.dosage}-${index}`}
                            className={detailStyles.medicationRow}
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

                <section className={detailStyles.modalSection}>
                  <p className={detailStyles.modalLabel}>
                    Care plan and additional notes
                  </p>
                  <div className={detailStyles.modalGrid}>
                    <div className={detailStyles.modalInfoCard}>
                      <p className={detailStyles.modalLabel}>Care plan</p>
                      <p className={detailStyles.modalBody}>
                        {selectedPrescription.care_plan?.trim() ||
                          "No care plan text was attached to this prescription entry."}
                      </p>
                    </div>
                    <div className={detailStyles.modalInfoCard}>
                      <p className={detailStyles.modalLabel}>
                        Additional notes
                      </p>
                      <p className={detailStyles.modalBody}>
                        {selectedPrescription.additional_notes?.trim() ||
                          "No additional notes were attached to this prescription entry."}
                      </p>
                    </div>
                  </div>
                </section>

                <section className={detailStyles.modalSection}>
                  <p className={detailStyles.modalLabel}>Follow-up timeline</p>
                  <div className={detailStyles.modalInfoCard}>
                    <p className={detailStyles.modalBody}>
                      {selectedPrescription.follow_up_at
                        ? formatDateTime(selectedPrescription.follow_up_at)
                        : "No follow-up timeline was attached to this prescription entry."}
                    </p>
                  </div>
                </section>

                <div className={detailStyles.modalActions}>
                  <Link
                    className={styles.secondaryButton}
                    href={`/doctor/consultations/${appointmentId}/prescriptions/${selectedPrescription.id}`}
                  >
                    Open full page
                  </Link>
                  <button
                    type="button"
                    className={styles.primaryButton}
                    onClick={closePrescriptionModal}
                  >
                    Close
                  </button>
                </div>
              </div>
            ) : (
              <div className={detailStyles.modalContent}>
                <p className={styles.sectionBody}>
                  This prescription entry is no longer available in the current
                  history list.
                </p>
                <div className={detailStyles.modalActions}>
                  <button
                    type="button"
                    className={styles.primaryButton}
                    onClick={closePrescriptionModal}
                  >
                    Close
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      ) : null}

      {pendingStatusConfirmation ? (
        <div
          className={detailStyles.modalOverlay}
          role="dialog"
          aria-modal="true"
          aria-labelledby="doctor-status-confirmation-title"
          onClick={closeStatusConfirmation}
        >
          <div
            className={`${detailStyles.modalCard} ${detailStyles.confirmationModalCard}`.trim()}
            onClick={(event) => event.stopPropagation()}
          >
            <div className={detailStyles.modalHeader}>
              <div>
                <p className={styles.kicker}>Appointment status</p>
                <h2
                  id="doctor-status-confirmation-title"
                  className={styles.sectionTitle}
                >
                  {pendingStatusConfirmation.title}
                </h2>
                <p className={styles.sectionBody}>
                  {pendingStatusConfirmation.body}
                </p>
              </div>
              <button
                type="button"
                className={detailStyles.modalCloseButton}
                aria-label="Close confirmation"
                onClick={closeStatusConfirmation}
                disabled={
                  pendingActionId === pendingStatusConfirmation.actionId
                }
              >
                ×
              </button>
            </div>

            <div className={detailStyles.modalContent}>
              <div className={detailStyles.modalActions}>
                <button
                  type="button"
                  className={styles.secondaryButton}
                  onClick={closeStatusConfirmation}
                  disabled={
                    pendingActionId === pendingStatusConfirmation.actionId
                  }
                >
                  Keep appointment
                </button>
                <button
                  type="button"
                  className={detailStyles.destructiveActionButton}
                  onClick={() =>
                    void updateAppointmentStatus({
                      actionId: pendingStatusConfirmation.actionId,
                      nextStatus: pendingStatusConfirmation.nextStatus,
                      successMessage: pendingStatusConfirmation.successMessage,
                    })
                  }
                  disabled={
                    pendingActionId === pendingStatusConfirmation.actionId
                  }
                >
                  {pendingActionId === pendingStatusConfirmation.actionId
                    ? "Updating..."
                    : pendingStatusConfirmation.confirmLabel}
                </button>
              </div>
            </div>
          </div>
        </div>
      ) : null}
    </main>
  );
}
