"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

import AdminNotesPanel from "@/src/features/admin/components/AdminNotesPanel";
import styles from "@/src/features/admin/components/AdminPortalPage.module.css";
import { useAdminPatientDetail } from "@/src/features/admin/hooks/useAdminPatientDetail";
import type { AdminPatientMutationAction } from "@/src/features/admin/lib/adminPatients";
import { formatAdminDateTime } from "@/src/features/admin/lib/adminDoctors";
import type { PatientOutreachStatus } from "@/src/features/patient/lib/patientAdminControls";
import { hasPendingPatientCancellationRequest } from "@/src/shared/lib/appointmentCancellation";

type AdminPatientWorkspacePageProps = {
  patientUserId: string;
};

type DetailSection =
  | "overview"
  | "consultations"
  | "safety"
  | "notes"
  | "audit";

type ModalActionTarget =
  | {
      kind: "patient";
      action: AdminPatientMutationAction;
    }
  | {
      kind: "appointment";
      action: "cancel_appointment";
      appointmentId: string;
    }
  | {
      kind: "notification";
      action: "retry_notification";
      notificationId: string;
    }
  | {
      kind: "delete_user";
      action: "delete_user";
    };

type PatientControlAction = Extract<
  ModalActionTarget,
  { kind: "patient" }
>["action"];

type ActionConfig = {
  title: string;
  helper: string;
  submitLabel: string;
  reasonLabel: string;
  reasonPlaceholder: string;
  requiresReason: boolean;
  tone: "default" | "danger";
};

const detailSectionLabels: Array<{
  id: DetailSection;
  label: string;
  helper: string;
}> = [
  {
    id: "overview",
    label: "Overview",
    helper: "Profile, consent, and support controls",
  },
  {
    id: "consultations",
    label: "Consultations",
    helper: "Bookings, payments, and patient notifications",
  },
  {
    id: "safety",
    label: "Safety",
    helper: "Risk signals, outreach, and case handling",
  },
  {
    id: "notes",
    label: "Notes",
    helper: "Internal handoff and support notes",
  },
  {
    id: "audit",
    label: "Audit",
    helper: "Recent admin actions taken on this account",
  },
];

function getInitials(name: string): string {
  const parts = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase());

  return parts.join("") || "PT";
}

function formatActivity(value: string | null | undefined): string {
  if (!value) {
    return "No recent activity";
  }

  return formatAdminDateTime(value);
}

function getAccessToneClass(accessStatus: "active" | "suspended"): string {
  return accessStatus === "suspended"
    ? styles.statusTerminated
    : styles.statusVerified;
}

function getSafetyToneClass(params: {
  riskStatus: "normal" | "flagged";
  manualReviewRequired: boolean;
}): string {
  if (params.riskStatus === "flagged") {
    return styles.statusRejected;
  }

  if (params.manualReviewRequired) {
    return styles.statusPending;
  }

  return styles.statusVerified;
}

function getSafetyLabel(params: {
  riskStatus: "normal" | "flagged";
  manualReviewRequired: boolean;
}): string {
  if (params.riskStatus === "flagged") {
    return "Urgent review";
  }

  if (params.manualReviewRequired) {
    return "Manual review";
  }

  return "Clear";
}

function getActionConfig(target: ModalActionTarget): ActionConfig {
  switch (target.action) {
    case "suspend_access":
      return {
        title: "Pause patient access",
        helper:
          "This will block the patient from entering the patient workspace until access is restored.",
        submitLabel: "Pause access",
        reasonLabel: "Required reason",
        reasonPlaceholder:
          "Document the abuse, fraud, safety, or operational reason for pausing access.",
        requiresReason: true,
        tone: "danger",
      };
    case "restore_access":
      return {
        title: "Restore patient access",
        helper: "This will let the patient use the patient workspace again.",
        submitLabel: "Restore access",
        reasonLabel: "Restore note",
        reasonPlaceholder: "Explain why access is being restored.",
        requiresReason: true,
        tone: "default",
      };
    case "pause_bookings":
      return {
        title: "Pause new bookings",
        helper:
          "This will stop the patient from booking new consultations until bookings are resumed.",
        submitLabel: "Pause bookings",
        reasonLabel: "Required reason",
        reasonPlaceholder: "Explain why new bookings need to be paused.",
        requiresReason: true,
        tone: "default",
      };
    case "resume_bookings":
      return {
        title: "Resume new bookings",
        helper: "This will allow the patient to book consultations again.",
        submitLabel: "Resume bookings",
        reasonLabel: "Restore note",
        reasonPlaceholder: "Explain why bookings are being re-enabled.",
        requiresReason: true,
        tone: "default",
      };
    case "pause_chat":
      return {
        title: "Pause Saheli chat",
        helper:
          "This will stop new Saheli chat activity until chat is resumed.",
        submitLabel: "Pause Saheli",
        reasonLabel: "Required reason",
        reasonPlaceholder: "Explain why Saheli access is being paused.",
        requiresReason: true,
        tone: "default",
      };
    case "resume_chat":
      return {
        title: "Resume Saheli chat",
        helper: "This will allow the patient to continue Saheli chat again.",
        submitLabel: "Resume Saheli",
        reasonLabel: "Restore note",
        reasonPlaceholder: "Explain why Saheli access is being restored.",
        requiresReason: true,
        tone: "default",
      };
    case "require_manual_review":
      return {
        title: "Require manual review",
        helper:
          "This adds a support hold so bookings and Saheli chat wait for care-team review.",
        submitLabel: "Require review",
        reasonLabel: "Required reason",
        reasonPlaceholder:
          "Explain why this patient needs manual review before the next step.",
        requiresReason: true,
        tone: "default",
      };
    case "clear_manual_review":
      return {
        title: "Clear manual review hold",
        helper:
          "This removes the current manual-review hold from the patient account.",
        submitLabel: "Clear review hold",
        reasonLabel: "Clear note",
        reasonPlaceholder:
          "Explain why the manual-review hold is being cleared.",
        requiresReason: true,
        tone: "default",
      };
    case "flag_risk":
      return {
        title: "Open urgent safety review",
        helper:
          "This flags the patient for urgent review, updates the safety case, and alerts admin recipients.",
        submitLabel: "Flag urgent review",
        reasonLabel: "Required summary",
        reasonPlaceholder:
          "Summarize the risk concern, trigger, and why urgent review is needed.",
        requiresReason: true,
        tone: "danger",
      };
    case "resolve_risk":
      return {
        title: "Resolve safety review",
        helper:
          "This marks the current safety concern as resolved and closes the patient risk case.",
        submitLabel: "Resolve review",
        reasonLabel: "Resolution note",
        reasonPlaceholder:
          "Document the outreach outcome or reason the review is resolved.",
        requiresReason: true,
        tone: "default",
      };
    case "flag_duplicate":
      return {
        title: "Flag duplicate account",
        helper:
          "Use this when multiple patient accounts appear to represent the same person.",
        submitLabel: "Flag duplicate",
        reasonLabel: "Required reason",
        reasonPlaceholder:
          "Explain what duplicate pattern was found and what follow-up is needed.",
        requiresReason: true,
        tone: "default",
      };
    case "clear_duplicate":
      return {
        title: "Clear duplicate flag",
        helper:
          "Remove the duplicate-account warning from this patient record.",
        submitLabel: "Clear duplicate flag",
        reasonLabel: "Clear note",
        reasonPlaceholder: "Explain why the duplicate flag is being cleared.",
        requiresReason: true,
        tone: "default",
      };
    case "cancel_appointment":
      return {
        title: "Cancel consultation",
        helper:
          "This is the final admin cancellation step. Use it after reviewing any patient request, payment handling, and refund impact.",
        submitLabel: "Approve and cancel",
        reasonLabel: "Required reason",
        reasonPlaceholder:
          "Document the refund, payment, or operational reason for approving this cancellation.",
        requiresReason: true,
        tone: "danger",
      };
    case "retry_notification":
      return {
        title: "Retry patient notification",
        helper:
          "This replays the selected email notification if the recipient is not actively suppressed.",
        submitLabel: "Retry notification",
        reasonLabel: "Optional note",
        reasonPlaceholder: "Optional context for the retry audit trail.",
        requiresReason: false,
        tone: "default",
      };
    default:
      return {
        title: "Update patient record",
        helper: "Save this patient-support action.",
        submitLabel: "Save",
        reasonLabel: "Reason",
        reasonPlaceholder: "Add context for this admin action.",
        requiresReason: false,
        tone: "default",
      };
  }
}

function PatientDetailSkeleton() {
  return (
    <div className={styles.detailWorkspace} aria-hidden="true">
      <section className={styles.detailHero}>
        <div className={styles.detailHeroMain}>
          <div
            className={`${styles.detailAvatarSkeleton} ${styles.skeletonShimmer}`.trim()}
          />
          <div className={styles.detailHeroCopy}>
            <div
              className={`${styles.detailTitleSkeleton} ${styles.skeletonShimmer}`.trim()}
            />
            <div
              className={`${styles.detailMetaSkeleton} ${styles.skeletonShimmer}`.trim()}
            />
            <div
              className={`${styles.detailBodySkeleton} ${styles.skeletonShimmer}`.trim()}
            />
            <div
              className={`${styles.detailBodySkeleton} ${styles.skeletonShimmer}`.trim()}
            />
          </div>
        </div>
        <div className={styles.detailHeroAside}>
          <div
            className={`${styles.summaryCardSkeleton} ${styles.skeletonShimmer}`.trim()}
          />
          <div
            className={`${styles.summaryCardSkeleton} ${styles.skeletonShimmer}`.trim()}
          />
        </div>
      </section>

      <section className={styles.panel}>
        <div
          className={`${styles.detailPanelSkeleton} ${styles.skeletonShimmer}`.trim()}
        />
      </section>

      <div className={styles.detailContentGrid}>
        <div className={styles.detailPrimaryColumn}>
          {Array.from({ length: 2 }, (_, index) => (
            <section key={index} className={styles.panel}>
              <div
                className={`${styles.detailPanelSkeletonTall} ${styles.skeletonShimmer}`.trim()}
              />
            </section>
          ))}
        </div>
        <div className={styles.detailSecondaryColumn}>
          {Array.from({ length: 2 }, (_, index) => (
            <section key={index} className={styles.panel}>
              <div
                className={`${styles.detailPanelSkeleton} ${styles.skeletonShimmer}`.trim()}
              />
            </section>
          ))}
        </div>
      </div>
    </div>
  );
}

export default function AdminPatientWorkspacePage({
  patientUserId,
}: AdminPatientWorkspacePageProps) {
  const router = useRouter();
  const detailState = useAdminPatientDetail(patientUserId);
  const selectedPatient = detailState.detail?.patient ?? null;
  const [activeSection, setActiveSection] = useState<DetailSection>("overview");
  const [pendingModalTarget, setPendingModalTarget] =
    useState<ModalActionTarget | null>(null);
  const [modalReason, setModalReason] = useState("");
  const [modalError, setModalError] = useState<string | null>(null);
  const [outreachStatus, setOutreachStatus] =
    useState<PatientOutreachStatus>("new");
  const [outreachNote, setOutreachNote] = useState("");

  useEffect(() => {
    if (!selectedPatient) {
      return;
    }

    setOutreachStatus(selectedPatient.controls.outreach_status);
    setOutreachNote(selectedPatient.controls.outreach_note ?? "");
  }, [selectedPatient]);

  async function handleActionSubmit() {
    if (!pendingModalTarget) {
      return;
    }

    const config = getActionConfig(pendingModalTarget);
    const trimmedReason = modalReason.trim();

    if (config.requiresReason && !trimmedReason) {
      setModalError("Add a reason before saving this action.");
      return;
    }

    setModalError(null);

    try {
      if (pendingModalTarget.kind === "appointment") {
        await detailState.runAction({
          action: "cancel_appointment",
          reason: trimmedReason,
          appointmentId: pendingModalTarget.appointmentId,
        });
      } else if (pendingModalTarget.kind === "notification") {
        await detailState.runAction({
          action: "retry_notification",
          reason: trimmedReason,
          notificationId: pendingModalTarget.notificationId,
        });
      } else if (pendingModalTarget.kind === "delete_user") {
        const patientToDelete = selectedPatient;

        if (!patientToDelete) {
          throw new Error("Patient record is unavailable.");
        }

        await detailState.deleteUser({
          fullName: patientToDelete.full_name,
          email: patientToDelete.email,
          phoneNumber: patientToDelete.phone_number,
        });
        router.push("/admin?workspace=patients");
        return;
      } else {
        await detailState.runAction({
          action: pendingModalTarget.action,
          reason: trimmedReason,
        });
      }

      setPendingModalTarget(null);
      setModalReason("");
      setModalError(null);
    } catch (caughtError) {
      setModalError(
        caughtError instanceof Error
          ? caughtError.message
          : "Something went wrong while saving this action.",
      );
    }
  }

  async function handleOutreachSave() {
    await detailState.runAction({
      action: "update_outreach_status",
      outreachStatus,
      reason: outreachNote.trim() || null,
    });
  }

  if (detailState.loading && !selectedPatient) {
    return <PatientDetailSkeleton />;
  }

  if (!selectedPatient) {
    return (
      <section className={styles.detailPlaceholder}>
        <p className={styles.sectionEyebrow}>Patient workspace</p>
        <h3 className={styles.sectionTitle}>Loading patient workspace</h3>
        <p className={styles.sectionBody}>
          {detailState.error ??
            "Pulling together the patient record, support controls, and audit history."}
        </p>
      </section>
    );
  }

  const overviewControlRows: Array<{
    label: string;
    description: string;
    enabled: boolean;
    action: PatientControlAction;
  }> = [
    {
      label: "Allow patient access",
      description:
        selectedPatient.controls.access_status === "suspended"
          ? "Patient access is paused until support restores it."
          : "Patient can sign in and use the patient workspace.",
      enabled: selectedPatient.controls.access_status !== "suspended",
      action:
        selectedPatient.controls.access_status === "suspended"
          ? "restore_access"
          : "suspend_access",
    },
    {
      label: "Allow bookings",
      description:
        selectedPatient.controls.bookings_status === "paused"
          ? "New bookings are paused until support resumes them."
          : "Patient can book new consultations.",
      enabled: selectedPatient.controls.bookings_status !== "paused",
      action:
        selectedPatient.controls.bookings_status === "paused"
          ? "resume_bookings"
          : "pause_bookings",
    },
    {
      label: "Allow Saheli chat",
      description:
        selectedPatient.controls.chat_status === "paused"
          ? "Saheli chat is paused until support resumes it."
          : "Patient can continue Saheli chat.",
      enabled: selectedPatient.controls.chat_status !== "paused",
      action:
        selectedPatient.controls.chat_status === "paused"
          ? "resume_chat"
          : "pause_chat",
    },
    {
      label: "Require manual review",
      description: selectedPatient.controls.manual_review_required
        ? "Bookings and chat are held for care-team review."
        : "No manual review hold is active.",
      enabled: selectedPatient.controls.manual_review_required,
      action: selectedPatient.controls.manual_review_required
        ? "clear_manual_review"
        : "require_manual_review",
    },
    {
      label: "Flag duplicate account",
      description:
        selectedPatient.controls.duplicate_status === "flagged"
          ? "This account is flagged for duplicate follow-up."
          : "No duplicate-account review is active.",
      enabled: selectedPatient.controls.duplicate_status === "flagged",
      action:
        selectedPatient.controls.duplicate_status === "flagged"
          ? "clear_duplicate"
          : "flag_duplicate",
    },
  ];

  return (
    <div className={styles.detailWorkspace}>
      <section className={styles.detailHero}>
        <div className={styles.detailHeroMain}>
          <div className={styles.detailAvatarWrap}>
            {selectedPatient.photo_url ? (
              <img
                src={selectedPatient.photo_url}
                alt={selectedPatient.full_name}
                className={styles.detailAvatar}
              />
            ) : (
              <span className={styles.detailAvatarFallback}>
                {getInitials(selectedPatient.full_name)}
              </span>
            )}
          </div>

          <div className={styles.detailHeroCopy}>
            <div>
              <p className={styles.sectionEyebrow}>Patient workspace</p>
              <h2 className={styles.detailTitle}>
                {selectedPatient.full_name}
              </h2>
              <p className={styles.detailSubmeta}>
                {selectedPatient.email ?? "Email unavailable"}{" "}
                {selectedPatient.age !== null
                  ? `• ${selectedPatient.age} years`
                  : ""}
                {selectedPatient.gender_label
                  ? ` • ${selectedPatient.gender_label}`
                  : ""}
              </p>
            </div>

            <div className={styles.detailBadgeRow}>
              <span
                className={`${styles.statusBadge} ${getAccessToneClass(
                  selectedPatient.controls.access_status,
                )}`.trim()}
              >
                {selectedPatient.controls.access_status === "suspended"
                  ? "Access paused"
                  : "Active"}
              </span>
              <span
                className={`${styles.statusBadge} ${getSafetyToneClass({
                  riskStatus: selectedPatient.controls.risk_status,
                  manualReviewRequired:
                    selectedPatient.controls.manual_review_required,
                })}`.trim()}
              >
                {getSafetyLabel({
                  riskStatus: selectedPatient.controls.risk_status,
                  manualReviewRequired:
                    selectedPatient.controls.manual_review_required,
                })}
              </span>
              {selectedPatient.controls.duplicate_status === "flagged" ? (
                <span
                  className={`${styles.statusBadge} ${styles.statusPending}`.trim()}
                >
                  Duplicate flagged
                </span>
              ) : null}
            </div>
          </div>
        </div>

        <div className={styles.detailHeroAside}>
          <div className={styles.summaryCard}>
            <p className={styles.summaryLabel}>Last activity</p>
            <p className={styles.summaryValue}>
              {formatActivity(selectedPatient.last_activity_at)}
            </p>
          </div>
          <div className={styles.summaryCard}>
            <p className={styles.summaryLabel}>Outreach status</p>
            <p className={styles.summaryValue}>
              {selectedPatient.controls.outreach_status.replace(/_/g, " ")}
            </p>
          </div>
        </div>
      </section>

      <section className={styles.panel}>
        <div className={styles.pageTabs}>
          {detailSectionLabels.map((section) => (
            <button
              key={section.id}
              type="button"
              className={`${styles.pageTab} ${
                activeSection === section.id ? styles.pageTabActive : ""
              }`.trim()}
              onClick={() => setActiveSection(section.id)}
            >
              <span className={styles.pageTabLabel}>{section.label}</span>
              <span className={styles.pageTabHelper}>{section.helper}</span>
            </button>
          ))}
        </div>
      </section>

      {detailState.error ? (
        <div className={styles.errorBanner}>
          <p className={styles.noticeTitle}>Patient detail error</p>
          <p className={styles.helperText}>{detailState.error}</p>
        </div>
      ) : null}

      {activeSection === "overview" ? (
        <div className={styles.detailContentGrid}>
          <div className={styles.detailPrimaryColumn}>
            <section className={styles.panel}>
              <div className={styles.sectionHeader}>
                <div>
                  <p className={styles.sectionEyebrow}>Overview</p>
                  <h3 className={styles.sectionTitle}>Profile and consent</h3>
                  <p className={styles.sectionBody}>
                    High-level patient account context for support and safety
                    work.
                  </p>
                </div>
              </div>

              <div className={styles.detailInfoGrid}>
                <div className={styles.detailInfoItem}>
                  <p className={styles.detailInfoLabel}>Phone number:</p>
                  <p className={styles.detailInfoValue}>
                    {selectedPatient.phone_number ?? "Not provided"}
                  </p>
                </div>
                <div className={styles.detailInfoItem}>
                  <p className={styles.detailInfoLabel}>Created at:</p>
                  <p className={styles.detailInfoValue}>
                    {formatActivity(selectedPatient.created_at)}
                  </p>
                </div>
                <div className={styles.detailInfoItem}>
                  <p className={styles.detailInfoLabel}>Consent to AI:</p>
                  <p className={styles.detailInfoValue}>
                    {selectedPatient.consent_to_ai
                      ? "Accepted"
                      : "Not accepted"}
                  </p>
                </div>
                <div className={styles.detailInfoItem}>
                  <p className={styles.detailInfoLabel}>
                    Consent to data processing:
                  </p>
                  <p className={styles.detailInfoValue}>
                    {selectedPatient.consent_to_data_processing
                      ? "Accepted"
                      : "Not accepted"}
                  </p>
                </div>
                <div className={styles.detailInfoItem}>
                  <p className={styles.detailInfoLabel}>
                    Consultation profile:
                  </p>
                  <p className={styles.detailInfoValue}>
                    {selectedPatient.consultation_profile_complete
                      ? "Complete"
                      : selectedPatient.missing_profile_fields.join(", ")}
                  </p>
                </div>
                <div className={styles.detailInfoItem}>
                  <p className={styles.detailInfoLabel}>Latest chat signal:</p>
                  <p className={styles.detailInfoValue}>
                    {selectedPatient.latest_chat_escalation
                      ? "Escalation suggested"
                      : selectedPatient.latest_chat_severity
                        ? selectedPatient.latest_chat_severity
                        : "No active signal"}
                  </p>
                </div>
              </div>
            </section>
          </div>

          <div className={styles.detailSecondaryColumn}>
            <section className={styles.panel}>
              <div className={styles.sectionHeader}>
                <div>
                  <p className={styles.sectionEyebrow}>Snapshot</p>
                  <h3 className={styles.sectionTitle}>Current metrics</h3>
                </div>
              </div>

              <div className={styles.detailMetricsGrid}>
                <div className={styles.summaryCard}>
                  <p className={styles.summaryLabel}>Assessments</p>
                  <p className={styles.summaryValue}>
                    {selectedPatient.metrics.completed_assessments}
                  </p>
                </div>
                <div className={styles.summaryCard}>
                  <p className={styles.summaryLabel}>Chats</p>
                  <p className={styles.summaryValue}>
                    {selectedPatient.metrics.active_chats}
                  </p>
                </div>
                <div className={styles.summaryCard}>
                  <p className={styles.summaryLabel}>Upcoming bookings</p>
                  <p className={styles.summaryValue}>
                    {selectedPatient.metrics.upcoming_appointments}
                  </p>
                </div>
                <div className={styles.summaryCard}>
                  <p className={styles.summaryLabel}>Failed notifications</p>
                  <p className={styles.summaryValue}>
                    {selectedPatient.metrics.failed_notifications}
                  </p>
                </div>
              </div>
            </section>
          </div>

          <section
            className={`${styles.panel} ${styles.detailFullRowPanel}`.trim()}
          >
            <div className={styles.sectionHeader}>
              <div>
                <p className={styles.sectionEyebrow}>Controls</p>
                <h3 className={styles.sectionTitle}>
                  Support and access actions
                </h3>
                <p className={styles.sectionBody}>
                  Use reasoned controls for support and safety without changing
                  clinical history.
                </p>
              </div>
            </div>

            <div className={styles.controlRows}>
              {overviewControlRows.map((control) => (
                <article key={control.label} className={styles.controlRow}>
                  <div className={styles.controlRowCopy}>
                    <p className={styles.controlRowTitle}>{control.label}</p>
                    <p className={styles.controlRowDescription}>
                      {control.description}
                    </p>
                  </div>

                  <button
                    type="button"
                    role="switch"
                    aria-checked={control.enabled}
                    aria-label={control.label}
                    className={`${styles.controlToggle} ${
                      control.enabled ? styles.controlToggleActive : ""
                    }`.trim()}
                    onClick={() =>
                      setPendingModalTarget({
                        kind: "patient",
                        action: control.action,
                      })
                    }
                  >
                    <span
                      className={styles.controlToggleTrack}
                      aria-hidden="true"
                    >
                      <span className={styles.controlToggleThumb} />
                    </span>
                    <span className={styles.controlToggleText}>
                      {control.enabled ? "On" : "Off"}
                    </span>
                  </button>
                </article>
              ))}
            </div>

            <div className={`${styles.actionRow} ${styles.deleteActionsRow}`.trim()}>
              <button
                type="button"
                className={styles.dangerButton}
                onClick={() =>
                  setPendingModalTarget({
                    kind: "delete_user",
                    action: "delete_user",
                  })
                }
              >
                Delete user
              </button>
            </div>
          </section>
        </div>
      ) : null}

      {activeSection === "consultations" ? (
        <div className={styles.detailContentGrid}>
          <div className={styles.detailPrimaryColumn}>
            <section className={styles.panel}>
              <div className={styles.sectionHeader}>
                <div>
                  <p className={styles.sectionEyebrow}>Consultations</p>
                  <h3 className={styles.sectionTitle}>Booking support</h3>
                  <p className={styles.sectionBody}>
                    Upcoming and recent consultations, with admin-side cancel
                    support.
                  </p>
                </div>
              </div>

              <div className={styles.slotList}>
                {detailState.detail?.consultations.length === 0 ? (
                  <div className={styles.emptyState}>
                    <p className={styles.noticeTitle}>No consultations yet</p>
                    <p className={styles.helperText}>
                      This patient does not have consultation records yet.
                    </p>
                  </div>
                ) : (
                  detailState.detail?.consultations.map((consultation) => {
                    const cancellable = [
                      "payment_pending",
                      "requested",
                      "confirmed",
                    ].includes(consultation.status);
                    const hasPendingCancellation = hasPendingPatientCancellationRequest({
                      status: consultation.status,
                      patient_cancellation_requested_at:
                        consultation.patient_cancellation_requested_at,
                    });

                    return (
                      <article
                        key={consultation.id}
                        className={styles.slotCard}
                      >
                        <div className={styles.actionSummaryText}>
                          <p className={styles.actionSummaryTitle}>
                            {consultation.doctor_name}
                          </p>
                          <p className={styles.actionSummaryMeta}>
                            {formatAdminDateTime(consultation.starts_at)} •{" "}
                            {consultation.consultation_mode}
                          </p>
                          <p className={styles.actionSummaryBody}>
                            Status: {consultation.status}
                            {consultation.payment_status
                              ? ` • Payment ${consultation.payment_status}`
                              : ""}
                            {consultation.payment_source_label
                              ? ` • ${consultation.payment_source_label}`
                              : ""}
                          </p>
                          {consultation.booking_notes ? (
                            <p className={styles.actionSummaryBody}>
                              Patient note: {consultation.booking_notes}
                            </p>
                          ) : null}
                          {hasPendingCancellation ? (
                            <p className={styles.actionSummaryBody}>
                              Cancellation requested:{" "}
                              {formatAdminDateTime(
                                consultation.patient_cancellation_requested_at,
                              )}{" "}
                              • Review payment and refund handling before
                              cancelling.
                            </p>
                          ) : null}
                        </div>
                        <div className={styles.actionRow}>
                          {cancellable ? (
                            <button
                              type="button"
                              className={styles.dangerButton}
                              onClick={() =>
                                setPendingModalTarget({
                                  kind: "appointment",
                                  action: "cancel_appointment",
                                  appointmentId: consultation.id,
                                })
                              }
                            >
                              {hasPendingCancellation
                                ? "Approve and cancel"
                                : "Cancel"}
                            </button>
                          ) : null}
                        </div>
                      </article>
                    );
                  })
                )}
              </div>
            </section>
          </div>

          <div className={styles.detailSecondaryColumn}>
            <section className={styles.panel}>
              <div className={styles.sectionHeader}>
                <div>
                  <p className={styles.sectionEyebrow}>Notifications</p>
                  <h3 className={styles.sectionTitle}>
                    Failed delivery follow-up
                  </h3>
                  <p className={styles.sectionBody}>
                    Retry patient-facing emails that failed, bounced, or were
                    suppressed.
                  </p>
                </div>
              </div>

              <div className={styles.timelineList}>
                {detailState.detail?.notifications.length === 0 ? (
                  <div className={styles.emptyState}>
                    <p className={styles.noticeTitle}>
                      No notification history
                    </p>
                    <p className={styles.helperText}>
                      Email notification records are not available yet for this
                      patient.
                    </p>
                  </div>
                ) : (
                  detailState.detail?.notifications.map((notification) => {
                    const retryable =
                      notification.queue_status === "failed" ||
                      notification.delivery_status === "bounced" ||
                      notification.delivery_status === "complained" ||
                      notification.delivery_status === "suppressed";

                    return (
                      <article
                        key={notification.id}
                        className={styles.timelineItem}
                      >
                        <div className={styles.timelineHeader}>
                          <div>
                            <h3 className={styles.timelineTitle}>
                              {notification.subject ??
                                notification.template_key}
                            </h3>
                            <p className={styles.timelineMeta}>
                              {formatAdminDateTime(notification.created_at)} •{" "}
                              {notification.queue_status} /{" "}
                              {notification.delivery_status}
                            </p>
                          </div>
                        </div>
                        <p className={styles.timelineBody}>
                          {notification.last_error ??
                            `Sent to ${notification.to_email}.`}
                        </p>
                        {retryable ? (
                          <div className={styles.actionRow}>
                            <button
                              type="button"
                              className={styles.secondaryButton}
                              onClick={() =>
                                setPendingModalTarget({
                                  kind: "notification",
                                  action: "retry_notification",
                                  notificationId: notification.id,
                                })
                              }
                            >
                              Retry email
                            </button>
                          </div>
                        ) : null}
                      </article>
                    );
                  })
                )}
              </div>
            </section>
          </div>
        </div>
      ) : null}

      {activeSection === "safety" ? (
        <div className={styles.detailContentGrid}>
          <div className={styles.detailPrimaryColumn}>
            <section className={styles.panel}>
              <div className={styles.sectionHeader}>
                <div>
                  <p className={styles.sectionEyebrow}>Safety</p>
                  <h3 className={styles.sectionTitle}>Risk and escalation</h3>
                  <p className={styles.sectionBody}>
                    Review the latest assessment and Saheli signals before
                    taking safety actions.
                  </p>
                </div>
              </div>

              <div className={styles.timelineList}>
                {detailState.detail?.risk_signals.length === 0 ? (
                  <div className={styles.emptyState}>
                    <p className={styles.noticeTitle}>
                      No current safety signals
                    </p>
                    <p className={styles.helperText}>
                      We have not recorded recent assessment or Saheli signals
                      that need review.
                    </p>
                  </div>
                ) : (
                  detailState.detail?.risk_signals.map((signal) => (
                    <article key={signal.id} className={styles.timelineItem}>
                      <div className={styles.timelineHeader}>
                        <div>
                          <h3 className={styles.timelineTitle}>
                            {signal.title}
                          </h3>
                          <p className={styles.timelineMeta}>
                            {formatAdminDateTime(signal.timestamp)} •{" "}
                            {signal.source} • {signal.severity}
                          </p>
                        </div>
                      </div>
                      <p className={styles.timelineBody}>{signal.summary}</p>
                    </article>
                  ))
                )}
              </div>
            </section>
          </div>

          <div className={styles.detailSecondaryColumn}>
            <section className={styles.panel}>
              <div className={styles.sectionHeader}>
                <div>
                  <p className={styles.sectionEyebrow}>Case management</p>
                  <h3 className={styles.sectionTitle}>
                    Outreach and review state
                  </h3>
                  <p className={styles.sectionBody}>
                    Track follow-up ownership without editing patient-authored
                    history.
                  </p>
                </div>
              </div>

              <div className={styles.summaryCard}>
                <p className={styles.summaryLabel}>Safety case</p>
                <p className={styles.summaryValue}>
                  {detailState.detail?.safety_case.status === "none"
                    ? "No open case"
                    : detailState.detail?.safety_case.status.replace(/_/g, " ")}
                </p>
                <p className={styles.summaryMeta}>
                  {detailState.detail?.safety_case.updated_at
                    ? `Updated ${formatAdminDateTime(detailState.detail.safety_case.updated_at)}`
                    : "No patient risk case has been created yet."}
                </p>
              </div>

              <div className={styles.formStack}>
                <label className={styles.field}>
                  <span className={styles.fieldLabel}>Outreach status</span>
                  <select
                    className={styles.selectField}
                    value={outreachStatus}
                    onChange={(event) =>
                      setOutreachStatus(
                        event.target.value as PatientOutreachStatus,
                      )
                    }
                  >
                    <option value="new">New</option>
                    <option value="under_review">Under review</option>
                    <option value="contact_attempted">Contact attempted</option>
                    <option value="resolved">Resolved</option>
                  </select>
                </label>

                <label className={styles.field}>
                  <span className={styles.fieldLabel}>Outreach note</span>
                  <textarea
                    className={styles.textArea}
                    value={outreachNote}
                    onChange={(event) => setOutreachNote(event.target.value)}
                    placeholder="Add a brief outreach or safety handoff note."
                  />
                </label>

                <div className={styles.actionRow}>
                  <button
                    type="button"
                    className={styles.primaryButton}
                    onClick={() => void handleOutreachSave()}
                    disabled={detailState.actionPending}
                  >
                    Save outreach status
                  </button>
                </div>
              </div>

              <div className={styles.actionCardGrid}>
                <article className={styles.actionCard}>
                  <div className={styles.actionSummaryText}>
                    <p className={styles.actionSummaryTitle}>Urgent review</p>
                    <p className={styles.actionSummaryMeta}>
                      Open a patient risk case when support or safety review is
                      needed now.
                    </p>
                  </div>
                  <div className={styles.actionRow}>
                    <button
                      type="button"
                      className={styles.dangerButton}
                      onClick={() =>
                        setPendingModalTarget({
                          kind: "patient",
                          action: "flag_risk",
                        })
                      }
                    >
                      Flag urgent review
                    </button>
                    <button
                      type="button"
                      className={styles.secondaryButton}
                      onClick={() =>
                        setPendingModalTarget({
                          kind: "patient",
                          action: "resolve_risk",
                        })
                      }
                    >
                      Resolve review
                    </button>
                  </div>
                </article>
              </div>
            </section>
          </div>
        </div>
      ) : null}

      {activeSection === "notes" ? (
        <AdminNotesPanel
          title="Internal patient notes"
          notes={detailState.detail?.notes ?? []}
          onSubmit={(noteText) => detailState.addNote(noteText)}
        />
      ) : null}

      {activeSection === "audit" ? (
        <section className={styles.panel}>
          <div className={styles.sectionHeader}>
            <div>
              <p className={styles.sectionEyebrow}>Audit</p>
              <h3 className={styles.sectionTitle}>Recent admin actions</h3>
              <p className={styles.sectionBody}>
                Every sensitive support or safety action is logged with actor,
                time, and reason.
              </p>
            </div>
          </div>

          <div className={styles.timelineList}>
            {detailState.detail?.recent_actions.length === 0 ? (
              <div className={styles.emptyState}>
                <p className={styles.noticeTitle}>No admin actions yet</p>
                <p className={styles.helperText}>
                  This patient record does not have audit entries yet.
                </p>
              </div>
            ) : (
              detailState.detail?.recent_actions.map((action) => (
                <article key={action.id} className={styles.timelineItem}>
                  <div className={styles.timelineHeader}>
                    <div>
                      <h3 className={styles.timelineTitle}>
                        {action.action_type.replace(/_/g, " ")}
                      </h3>
                      <p className={styles.timelineMeta}>
                        {formatAdminDateTime(action.created_at)} •{" "}
                        {action.actor.full_name ??
                          action.actor.email ??
                          "Admin"}
                      </p>
                    </div>
                  </div>
                  <p className={styles.timelineBody}>
                    {action.reason ??
                      "No explicit reason was recorded for this action."}
                  </p>
                </article>
              ))
            )}
          </div>
        </section>
      ) : null}

      {pendingModalTarget ? (
        <div className={styles.modalOverlay} role="presentation">
          <div className={`${styles.modalCard} ${styles.panel}`.trim()}>
            <div className={styles.sectionHeader}>
              <div>
                <p className={styles.sectionEyebrow}>
                  {pendingModalTarget.kind === "delete_user"
                    ? "Delete account"
                    : "Confirm action"}
                </p>
                <h3 className={styles.sectionTitle}>
                  {pendingModalTarget.kind === "delete_user"
                    ? "Are you sure you want to Delete this patient?"
                    : getActionConfig(pendingModalTarget).title}
                </h3>
                {pendingModalTarget.kind === "delete_user" ? null : (
                  <p className={styles.sectionBody}>
                    {getActionConfig(pendingModalTarget).helper}
                  </p>
                )}
              </div>
            </div>

            {pendingModalTarget.kind === "delete_user" ? (
              <div className={styles.deleteWarningCard}>
                <div className={styles.deleteWarningCopy}>
                  <p className={styles.deleteWarningTitle}>This action is permanent</p>
                  <p className={styles.deleteWarningBody}>
                    This action cannot be undone. The patient's data will be
                    permanently removed.
                  </p>
                </div>
              </div>
            ) : (
              <label className={styles.modalField}>
                <span className={styles.fieldLabel}>
                  {getActionConfig(pendingModalTarget).reasonLabel}
                </span>
                <textarea
                  className={styles.modalTextArea}
                  value={modalReason}
                  onChange={(event) => setModalReason(event.target.value)}
                  placeholder={
                    getActionConfig(pendingModalTarget).reasonPlaceholder
                  }
                />
              </label>
            )}

            {modalError ? (
              <p className={styles.modalError}>{modalError}</p>
            ) : null}

            <div className={`${styles.actionRow} ${styles.modalActionRow}`.trim()}>
              <button
                type="button"
                className={styles.secondaryButton}
                onClick={() => {
                  setPendingModalTarget(null);
                  setModalReason("");
                  setModalError(null);
                }}
                disabled={detailState.actionPending}
              >
                Cancel
              </button>
              <button
                type="button"
                className={
                  pendingModalTarget.kind === "delete_user" ||
                  getActionConfig(pendingModalTarget).tone === "danger"
                    ? styles.dangerButton
                    : styles.primaryButton
                }
                onClick={() => void handleActionSubmit()}
                disabled={detailState.actionPending}
              >
                {detailState.actionPending
                  ? pendingModalTarget.kind === "delete_user"
                    ? "Deleting..."
                    : "Saving..."
                  : pendingModalTarget.kind === "delete_user"
                    ? "Delete"
                    : getActionConfig(pendingModalTarget).submitLabel}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
