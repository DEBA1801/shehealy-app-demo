"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import {
  Calendar,
  Clock,
  Video,
  MapPin,
  User,
  MessageSquare,
  AlertTriangle,
  Mail,
  Phone,
  Activity,
  ChevronLeft,
  ClipboardList,
  History,
} from "lucide-react";

import styles from "./HealerPortalPage.module.css";
import detailStyles from "./HealerConsultationDetailPage.module.css";
import { HealerPortalLoadingState } from "./HealerPortalStates.tsx";
import {
  getHealerAppointmentQuickActions,
  getHealerAppointmentStatusPresentation,
  type HealerAppointmentStatusValue,
  type HealerAppointmentStatusVariant,
} from "../lib/healerAppointmentStatus.ts";
import type { HealerConsultationDetail } from "../lib/healerPortal.ts";
import { hasInitialConsultationDetailData } from "../lib/healerPortalInitialState.ts";
import {
  formatAppointmentStatusLabel,
  formatAppointmentTimeRange,
  formatCareStatusLabel,
  formatConsultationModeLabel,
  formatDateOnly,
  formatDateTime,
  formatHealieDemographics,
  getAppointmentNotes,
  getHealieInitials,
  getVisitReason,
} from "../lib/healerConsultationDetailHelpers.ts";
import {
  countPrescriptionMedications,
  getPrescriptionPreviewText,
  parsePrescriptionMedicationRows,
} from "../lib/prescriptions.ts";
import { getPrescriptionHistoryDisplayTimestamp } from "../lib/prescriptionHistory.ts";
import PhotoInitialsAvatar from "@/src/shared/components/PhotoInitialsAvatar";
import { clientAuthedFetchJson } from "@/src/shared/lib/clientSession";

type HealerConsultationDetailPageProps = {
  appointmentId: string;
  initialDetail?: HealerConsultationDetail | null;
};

type PendingStatusConfirmation = {
  actionId: string;
  nextStatus: HealerAppointmentStatusValue;
  successMessage: string;
  title: string;
  body: string;
  confirmLabel: string;
};

function getAppointmentStatusClassName(
  variant: HealerAppointmentStatusVariant,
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
    HealerConsultationDetail["appointment"]["payment_badge"]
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

function getHealerVideoAccessMessage(
  detail: HealerConsultationDetail,
): string | null {
  if (detail.appointment.mode !== "video") {
    return null;
  }

  if (detail.video_access.can_join) {
    return null;
  }

  switch (detail.video_access.blocked_reason) {
    case "payment_pending":
      return "Video access opens after healie payment is verified.";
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

function parseBookingNotes(notes: string | null | undefined): string[] {
  if (!notes) return [];
  if (!notes.includes("Therapy for:") && !notes.includes("Taken therapy before:")) {
    return [];
  }
  const keys = ["Therapy for", "Taken therapy before", "Topics", "Age range"];
  const points: string[] = [];
  let remaining = notes;
  for (let i = 0; i < keys.length; i++) {
    const currentKey = keys[i] + ":";
    const nextKey = i < keys.length - 1 ? keys[i + 1] + ":" : null;
    const startIndex = remaining.indexOf(currentKey);
    if (startIndex !== -1) {
      const startOfValue = startIndex + currentKey.length;
      let endOfValue = remaining.length;
      if (nextKey) {
        const nextIndex = remaining.indexOf(nextKey);
        if (nextIndex !== -1) {
          endOfValue = nextIndex;
        }
      }
      const value = remaining.substring(startOfValue, endOfValue).trim();
      points.push(`${keys[i]}: ${value}`);
    }
  }
  return points;
}

function isIntakeNotes(text: string | null | undefined): boolean {
  if (!text) return false;
  return text.includes("Therapy for:") || text.includes("Taken therapy before:");
}

export default function HealerConsultationDetailPage({
  appointmentId,
  initialDetail = null,
}: HealerConsultationDetailPageProps) {
  const router = useRouter();
  const [loading, setLoading] = useState(
    !hasInitialConsultationDetailData(initialDetail),
  );
  const [error, setError] = useState<string | null>(null);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);
  const [detail, setDetail] = useState<HealerConsultationDetail | null>(
    initialDetail,
  );
  const [selectedPrescriptionId, setSelectedPrescriptionId] = useState<
    string | null
  >(null);
  const [pendingActionId, setPendingActionId] = useState<string | null>(null);
  const [pendingStatusConfirmation, setPendingStatusConfirmation] =
    useState<PendingStatusConfirmation | null>(null);

  function applyDetailState(
    data: HealerConsultationDetail,
    options?: { syncForm?: boolean },
  ) {
    setDetail(data);

    if (options?.syncForm === false) {
      return;
    }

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
      `/api/healer/appointments/${appointmentId}`,
      {
        onMissingSession: () => {
          window.location.href = `/auth?type=healer&next=${encodeURIComponent(`/healer/consultations/${appointmentId}`)}`;
        },
        defaultErrorMessage: "Failed to load consultation.",
      },
    )) as HealerConsultationDetail;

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

  const selectedPrescription =
    detail?.prescription_history.find(
      (entry) => entry.id === selectedPrescriptionId,
    ) ?? null;
  const selectedPrescriptionRows = parsePrescriptionMedicationRows(
    selectedPrescription?.prescription_text ?? null,
  );
  const appointmentStatusPresentation = detail
    ? getHealerAppointmentStatusPresentation({
        status: detail.appointment.status as HealerAppointmentStatusValue,
        startsAt: detail.appointment.starts_at,
        endsAt: detail.appointment.ends_at,
      })
    : null;
  const appointmentQuickActions = detail
    ? getHealerAppointmentQuickActions({
        status: detail.appointment.status as HealerAppointmentStatusValue,
        startsAt: detail.appointment.starts_at,
        endsAt: detail.appointment.ends_at,
        canReschedule: detail.appointment.can_reschedule,
      })
    : [];
  const videoJoinHref =
    detail?.video_access.can_join && detail.video_access.join_path
      ? detail.video_access.join_path
      : null;
  const videoAccessMessage = detail
    ? getHealerVideoAccessMessage(detail)
    : null;

  const intakeSnapshotPoints = (() => {
    const points = [...(detail?.healer_brief.snapshot_points ?? [])];
    const bookingNotes = detail?.appointment.booking_notes;
    if (bookingNotes) {
      const parsed = parseBookingNotes(bookingNotes);
      parsed.forEach((p) => {
        if (!points.includes(p)) {
          points.push(p);
        }
      });
    }
    return points;
  })();

  const displayClinicalNotes = (() => {
    if (!detail) return "";
    if (detail.note?.note_text?.trim()) {
      return detail.note.note_text.trim();
    }
    if (detail.note?.clinical_observations?.trim()) {
      return detail.note.clinical_observations.trim();
    }
    if (detail.appointment.booking_notes?.trim()) {
      const bookingNotesText = detail.appointment.booking_notes.trim();
      if (!isIntakeNotes(bookingNotesText)) {
        return bookingNotesText;
      }
    }
    return "No clinical notes recorded yet for this consultation.";
  })();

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

  async function updateAppointmentStatus(params: {
    nextStatus: HealerAppointmentStatusValue;
    actionId: string;
    successMessage: string;
  }) {
    setPendingActionId(params.actionId);
    setError(null);
    setStatusNotice(null);
    setPendingStatusConfirmation(null);

    try {
      const updatedDetail = (await clientAuthedFetchJson(
        `/api/healer/appointments/${appointmentId}`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
          },
          onMissingSession: () => {
            window.location.href = `/auth?type=healer&next=${encodeURIComponent(`/healer/consultations/${appointmentId}`)}`;
          },
          defaultErrorMessage: "Failed to update appointment status.",
          body: JSON.stringify({
            status: params.nextStatus,
          }),
        },
      )) as HealerConsultationDetail;

      applyDetailState(updatedDetail, { syncForm: false });
      setStatusNotice(params.successMessage);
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
            <ChevronLeft className="h-5 w-5" />
          </button>
          <div>
            <h1 className={detailStyles.pageTitle}>Appointment Details</h1>
            <p className={detailStyles.pageBody}>
              Review the schedule, healie context, and the clinical workflow
              from one place.
            </p>
          </div>
        </div>
      </header>

      {loading ? (
        <HealerPortalLoadingState
          title="Loading consultation"
          body="Pulling together healie context and workflow data."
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
                    <Activity className="h-5 w-5" />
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
                    {videoAccessMessage ? (
                      <p className={detailStyles.statusActionBody} style={{ color: "var(--color-shehealy-rose-text)", fontWeight: "500", marginTop: "4px" }}>
                        {videoAccessMessage}
                      </p>
                    ) : null}
                  </div>
                  <div className={detailStyles.statusActionButtons}>
                    {videoJoinHref ? (
                      <Link
                        className={detailStyles.videoActionButton}
                        href={videoJoinHref}
                      >
                        <Video className="h-4.5 w-4.5" />
                        <span>Join Consultation</span>
                      </Link>
                    ) : null}
                    {appointmentQuickActions.map((action) => {
                      if (action.id === "reschedule") {
                        return (
                          <Link
                            key={action.id}
                            className={styles.secondaryButton}
                            href={`/healer/appointments/${appointmentId}/reschedule`}
                          >
                            {action.label}
                          </Link>
                        );
                      }

                      if (action.id === "open_notes") {
                        return null;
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
                                      .status) as HealerAppointmentStatusValue,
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
                                      ? "This will cancel the appointment and notify the healie and healer."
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
                                      .status) as HealerAppointmentStatusValue,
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

              {/* Redesigned Scheduling Ticket-style Bar */}
              <div className={detailStyles.schedulingBar}>
                <div className={detailStyles.scheduleChip}>
                  <div className={detailStyles.scheduleChipIcon}>
                    <Calendar className="h-4.5 w-4.5" />
                  </div>
                  <div className={detailStyles.scheduleChipContent}>
                    <p className={detailStyles.scheduleChipLabel}>Date</p>
                    <p className={detailStyles.scheduleChipValue}>
                      {formatDateOnly(detail.appointment.starts_at)}
                    </p>
                  </div>
                </div>

                <div className={detailStyles.scheduleChip}>
                  <div className={detailStyles.scheduleChipIcon}>
                    <Clock className="h-4.5 w-4.5" />
                  </div>
                  <div className={detailStyles.scheduleChipContent}>
                    <p className={detailStyles.scheduleChipLabel}>Time</p>
                    <p className={detailStyles.scheduleChipValue}>
                      {formatAppointmentTimeRange(detail)}
                    </p>
                  </div>
                </div>

                <div className={detailStyles.scheduleChip}>
                  <div className={detailStyles.scheduleChipIcon}>
                    <Video className="h-4.5 w-4.5" />
                  </div>
                  <div className={detailStyles.scheduleChipContent}>
                    <p className={detailStyles.scheduleChipLabel}>Mode</p>
                    <p className={detailStyles.scheduleChipValue}>
                      {formatConsultationModeLabel(detail.appointment.mode)}
                    </p>
                  </div>
                </div>

                <div className={detailStyles.scheduleChip}>
                  <div className={detailStyles.scheduleChipIcon}>
                    <MapPin className="h-4.5 w-4.5" />
                  </div>
                  <div className={detailStyles.scheduleChipContent}>
                    <p className={detailStyles.scheduleChipLabel}>Location</p>
                    <p className={detailStyles.scheduleChipValue} title={detail.appointment.location_label ?? (detail.appointment.mode === "in_person" ? "Clinic location pending" : "Online")}>
                      {detail.appointment.location_label ??
                        (detail.appointment.mode === "in_person"
                          ? "Clinic pending"
                          : "Online")}
                    </p>
                  </div>
                </div>
              </div>


              {/* Notes & Dynamic Badge Pills */}
              <div className={detailStyles.notesSection}>
                <div className={detailStyles.notesSectionHeader}>
                  <ClipboardList className="h-4.5 w-4.5 text-shehealy-lilac-500" />
                  <h4 className={detailStyles.notesSectionTitle}>Clinical Notes &amp; Indicators</h4>
                </div>

                <div className={detailStyles.notesContentCompact}>
                  <div className={detailStyles.compactNotesTextWrapper}>
                    <p className={detailStyles.notesText}>{displayClinicalNotes}</p>
                  </div>

                  {/* Intake answers & risk tags rendered horizontally */}
                  {(intakeSnapshotPoints.length > 0 || detail.healer_brief.risk_flags.length > 0) && (
                    <div className={detailStyles.tagContainer}>
                      {intakeSnapshotPoints.map((point) => {
                        const separatorIndex = point.indexOf(":");
                        let label: string | null = null;
                        let value = point;
                        if (separatorIndex !== -1) {
                          label = point.slice(0, separatorIndex).trim();
                          value = point.slice(separatorIndex + 1).trim();
                        }

                        let IconComponent = ClipboardList;
                        if (label) {
                          const l = label.toLowerCase();
                          if (l.includes("therapy for")) {
                            IconComponent = User;
                          } else if (l.includes("taken therapy") || l.includes("previous")) {
                            IconComponent = Activity;
                          } else if (l.includes("topics") || l.includes("concerns") || l.includes("symptoms")) {
                            IconComponent = MessageSquare;
                          } else if (l.includes("age")) {
                            IconComponent = Calendar;
                          }
                        }

                        return (
                          <span key={point} className={detailStyles.pillTag}>
                            <IconComponent className="h-3.5 w-3.5" />
                            {label ? (
                              <span>
                                <span className={detailStyles.pillTagLabel}>{label}:</span>
                                <span className={detailStyles.pillTagValue}>{value}</span>
                              </span>
                            ) : (
                              <span className={detailStyles.pillTagValue}>{value}</span>
                            )}
                          </span>
                        );
                      })}

                      {detail.healer_brief.risk_flags.map((flag) => (
                        <span key={flag} className={detailStyles.riskPillTag}>
                          <AlertTriangle className="h-3.5 w-3.5" />
                          {flag}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {/* Redesigned Eiva Signals Section */}
              <div className={detailStyles.contextBlock}>
                <div className={detailStyles.contextHeader}>
                  <h3 className={detailStyles.contextTitle}>Eiva Chat Signals</h3>
                  <p className={detailStyles.contextBody}>
                    Recent AI chatbot indicators and booking context.
                  </p>
                </div>

                <div className={detailStyles.contextGrid}>
                  <div className={detailStyles.contextCard}>
                    <p className={detailStyles.contextCardLabel}>Since Last Visit</p>
                    <p className={detailStyles.contextCardValue}>
                      {detail.healer_brief.since_last_visit || "No previous visits"}
                    </p>
                  </div>

                  <div className={detailStyles.contextCard}>
                    <p className={detailStyles.contextCardLabel}>Latest Chat Signal</p>
                    <div className="mt-1">
                      {detail.healer_brief.latest_chat_severity ? (
                        <span
                          className={`${detailStyles.severityBadge} ${
                            detail.healer_brief.latest_chat_severity === "high" ||
                            detail.healer_brief.latest_chat_severity === "critical"
                              ? detailStyles.severityHigh
                              : detail.healer_brief.latest_chat_severity === "moderate" ||
                                detail.healer_brief.latest_chat_severity === "medium"
                                ? detailStyles.severityModerate
                                : detailStyles.severityLow
                          }`}
                        >
                          <Activity className="h-3 w-3" />
                          Risk: {detail.healer_brief.latest_chat_severity}
                          {detail.healer_brief.latest_chat_escalation ? " • Escalation suggested" : ""}
                        </span>
                      ) : (
                        <p className={detailStyles.contextCardValue} style={{ color: "var(--color-shehealy-muted)" }}>
                          No recent Eiva signals
                        </p>
                      )}
                    </div>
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

            {/* Sidebar Column */}
            <div className={detailStyles.sideColumn}>
              {/* Healie Information Card */}
              <aside className={detailStyles.sideCard}>
                <div className={detailStyles.sectionHeader}>
                  <User className="h-4.5 w-4.5" />
                  <h2 className={detailStyles.sectionTitle}>Healie Context</h2>
                </div>

                <div className={detailStyles.identityBlock}>
                  <PhotoInitialsAvatar
                    src={detail.appointment.healie_photo_url}
                    initials={getHealieInitials(detail.appointment.healie_name)}
                    className={detailStyles.avatar}
                    imageClassName={detailStyles.avatarImage}
                  />
                  <div>
                    <p className={detailStyles.identityName}>
                      {detail.appointment.healie_name}
                    </p>
                    <p className={detailStyles.identityMeta}>
                      {formatHealieDemographics(detail)}
                    </p>
                  </div>
                </div>

                {/* Patient Demographics mini-grid */}
                <div className={detailStyles.demographicsGrid}>
                  <div className={detailStyles.demographicsItem}>
                    <p className={detailStyles.demographicsLabel}>Age</p>
                    <p className={detailStyles.demographicsValue}>
                      {detail.appointment.healie_age !== null
                        ? `${detail.appointment.healie_age} yrs`
                        : "N/A"}
                    </p>
                  </div>
                  <div className={detailStyles.demographicsItem}>
                    <p className={detailStyles.demographicsLabel}>Gender</p>
                    <p className={detailStyles.demographicsValue}>
                      {detail.appointment.healie_gender || "N/A"}
                    </p>
                  </div>
                  <div className={detailStyles.demographicsItem}>
                    <p className={detailStyles.demographicsLabel}>Care Status</p>
                    <p className={detailStyles.demographicsValue} style={{ textTransform: "capitalize" }}>
                      {(detail.care_status?.status ?? "ongoing_care").replace(/_/g, " ")}
                    </p>
                  </div>
                </div>

                <div className={detailStyles.contactList}>
                  <div className={detailStyles.contactRow}>
                    <span className={detailStyles.contactIcon} aria-hidden="true">
                      <Mail className="h-3.5 w-3.5" />
                    </span>
                    <p className={detailStyles.contactValue}>
                      {detail.appointment.healie_email ?? "Email unavailable"}
                    </p>
                  </div>
                  <div className={detailStyles.contactRow}>
                    <span className={detailStyles.contactIcon} aria-hidden="true">
                      <Phone className="h-3.5 w-3.5" />
                    </span>
                    <p className={detailStyles.contactValue}>
                      {detail.appointment.healie_phone_number ?? "Phone unavailable"}
                    </p>
                  </div>
                </div>

                <Link className={detailStyles.sideCta} href="/healer/healies">
                  View Healie Record
                </Link>
              </aside>

              {/* Prescription and plan history card in Sidebar */}
              <aside className={detailStyles.sideCard}>
                <div className={detailStyles.sectionHeader}>
                  <History className="h-4.5 w-4.5 text-shehealy-lilac-500" />
                  <h2 className={detailStyles.sectionTitle}>Prescription History</h2>
                </div>

                <div className={detailStyles.prescriptionList}>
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
                          className={detailStyles.prescriptionListItem}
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
                            style={{ color: "var(--color-shehealy-lilac-500)", fontWeight: "bold" }}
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
              </aside>
            </div>
          </section>

        </>
      ) : null}

      {selectedPrescriptionId ? (
        <div
          className={detailStyles.modalOverlay}
          role="dialog"
          aria-modal="true"
          aria-labelledby="healer-prescription-modal-title"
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
                  id="healer-prescription-modal-title"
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
                    href={`/healer/consultations/${appointmentId}/prescriptions/${selectedPrescription.id}`}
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
          aria-labelledby="healer-status-confirmation-title"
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
                  id="healer-status-confirmation-title"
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
