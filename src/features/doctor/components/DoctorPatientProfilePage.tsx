"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";

import styles from "@/src/features/doctor/components/DoctorPortalPage.module.css";
import detailStyles from "@/src/features/doctor/components/DoctorConsultationDetailPage.module.css";
import { DoctorPortalLoadingState } from "@/src/features/doctor/components/DoctorPortalStates";
import type { DoctorPatientProfileDetail } from "@/src/features/doctor/lib/doctorPortal";
import { hasInitialPatientProfileData } from "@/src/features/doctor/lib/doctorPortalInitialState";
import {
  countPrescriptionMedications,
  getPrescriptionPreviewText,
  parsePrescriptionMedicationRows,
} from "@/src/features/doctor/lib/prescriptions";
import { clientAuthedFetchJson } from "@/src/shared/lib/clientSession";

type DoctorPatientProfilePageProps = {
  patientUserId: string;
  initialDetail?: DoctorPatientProfileDetail | null;
};

type DoctorPatientProfileResponse =
  | DoctorPatientProfileDetail
  | { error: string };

function formatDateTime(value: string | null): string {
  if (!value) {
    return "Not available";
  }

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "Not available";
  }

  return new Intl.DateTimeFormat("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}

function formatModeLabel(value: string): string {
  switch (value) {
    case "in_person":
      return "In person";
    default:
      return value.charAt(0).toUpperCase() + value.slice(1);
  }
}

function isFutureConsultation(startsAt: string): boolean {
  const timestamp = Date.parse(startsAt);

  return Number.isFinite(timestamp) && timestamp > Date.now();
}

function isCancelledConsultation(status: string): boolean {
  return ["cancelled", "no_show", "payment_failed", "payment_expired"].includes(
    status,
  );
}

function getConsultationStatusClassName(status: string): string {
  switch (status) {
    case "cancelled":
    case "no_show":
    case "payment_failed":
    case "payment_expired":
      return styles.scheduleStatusCancelled;
    case "completed":
      return styles.scheduleStatusConfirmed;
    case "confirmed":
      return styles.scheduleStatusConfirmed;
    default:
      return styles.scheduleStatusNeutral;
  }
}

function formatConsultationStatusLabel(status: string): string {
  switch (status) {
    case "cancelled":
      return "Cancelled";
    case "no_show":
      return "No show";
    case "payment_failed":
      return "Payment failed";
    case "payment_expired":
      return "Payment expired";
    case "completed":
      return "Completed";
    case "confirmed":
      return "Confirmed";
    default:
      return status.charAt(0).toUpperCase() + status.slice(1);
  }
}

export default function DoctorPatientProfilePage({
  patientUserId,
  initialDetail = null,
}: DoctorPatientProfilePageProps) {
  const [loading, setLoading] = useState(
    !hasInitialPatientProfileData(initialDetail),
  );
  const [error, setError] = useState<string | null>(null);
  const [detail, setDetail] = useState<DoctorPatientProfileDetail | null>(
    initialDetail,
  );
  const [selectedPrescriptionId, setSelectedPrescriptionId] = useState<
    string | null
  >(null);

  useEffect(() => {
    if (hasInitialPatientProfileData(initialDetail)) {
      return;
    }

    let active = true;

    async function loadDetail() {
      setLoading(true);
      setError(null);

      try {
        const data = (await clientAuthedFetchJson(
          `/api/doctor/patients/${patientUserId}`,
          {
            onMissingSession: () => {
              window.location.href = `/auth?type=doctor&next=%2Fdoctor%2Fpatients%2F${patientUserId}`;
            },
            defaultErrorMessage: "Failed to load the patient profile.",
          },
        )) as DoctorPatientProfileResponse;

        if (!active) {
          return;
        }

        if ("error" in data) {
          throw new Error(data.error);
        }

        setDetail(data);
      } catch (caughtError) {
        if (!active) {
          return;
        }

        setError(
          caughtError instanceof Error
            ? caughtError.message
            : "Something went wrong while loading the patient profile.",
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
  }, [initialDetail, patientUserId]);

  const latestConsultation = useMemo(
    () => detail?.consultations[0] ?? null,
    [detail],
  );
  const selectedPrescription = useMemo(
    () =>
      detail?.prescription_history.find(
        (entry) => entry.id === selectedPrescriptionId,
      ) ?? null,
    [detail, selectedPrescriptionId],
  );
  const selectedPrescriptionRows = useMemo(
    () =>
      parsePrescriptionMedicationRows(
        selectedPrescription?.prescription_text ?? null,
      ),
    [selectedPrescription],
  );

  function closePrescriptionModal() {
    setSelectedPrescriptionId(null);
  }

  if (loading) {
    return (
      <DoctorPortalLoadingState
        title="Loading patient profile"
        body="Pulling together profile details, care status, and history."
      />
    );
  }

  if (error || !detail) {
    return (
      <section className={`${styles.infoCard} ${styles.errorCard}`}>
        <h2 className={styles.sectionTitle}>Patient profile issue</h2>
        <p className={styles.sectionBody}>
          {error ?? "Unable to load the patient profile."}
        </p>
      </section>
    );
  }

  return (
    <>
      <section className={`${styles.hero} ${styles.dashboardHero}`}>
        <div className={styles.heroCopy}>
          <p className={styles.eyebrow}>Patient profile</p>
          <div className={styles.heroHeader}>
            <div className={styles.heroTitleBlock}>
              <h1 className={`${styles.title} ${styles.dashboardTitle}`}>
                {detail.patient.name}
              </h1>
              <p className={`${styles.body} ${styles.dashboardBody}`}>
                Review the patient snapshot, care context, and consultation
                history before the next clinical step.
              </p>
            </div>
            <div className={styles.dashboardActions}>
              <Link className={styles.secondaryAction} href="/doctor/patients">
                Back to patients
              </Link>
              {latestConsultation ? (
                <Link
                  className={styles.primaryButton}
                  href={`/doctor/consultations/${latestConsultation.id}`}
                >
                  Open last consultation
                </Link>
              ) : null}
            </div>
          </div>
        </div>
      </section>

      <section className={styles.summaryGrid}>
        <article className={styles.summaryCard}>
          <p className={styles.summaryLabel}>Care status</p>
          <p className={styles.summaryValue}>
            {detail.care_status?.status?.replaceAll("_", " ") ?? "New patient"}
          </p>
          <p className={styles.utilityMeta}>
            Review due{" "}
            {formatDateTime(detail.care_status?.next_review_due_at ?? null)}
          </p>
        </article>
        <article className={styles.summaryCard}>
          <p className={styles.summaryLabel}>Last contact</p>
          <p className={styles.summaryValue}>
            {formatDateTime(detail.patient.last_contact_at)}
          </p>
          <p className={styles.utilityMeta}>
            Assessment {formatDateTime(detail.patient.latest_assessment_at)}
          </p>
        </article>
        <article className={styles.summaryCard}>
          <p className={styles.summaryLabel}>Follow-ups</p>
          <p className={styles.summaryValue}>
            {detail.patient.due_follow_up_count}
          </p>
          <p className={styles.utilityMeta}>
            {detail.patient.open_follow_up_count} open task
            {detail.patient.open_follow_up_count === 1 ? "" : "s"}
          </p>
        </article>
      </section>

      <div className={styles.consultationWorkspace}>
        <div className={styles.availabilityMain}>
          <section className={styles.panel}>
            <div className={styles.panelHeader}>
              <div>
                <p className={styles.kicker}>Overview</p>
                <h2 className={styles.sectionTitle}>Patient snapshot</h2>
              </div>
            </div>

            <div className={styles.detailListCompact}>
              <div className={styles.detailRowCompact}>
                <p className={styles.detailLabel}>Contact</p>
                <p className={styles.detailValue}>
                  {[detail.patient.email, detail.patient.phone_number]
                    .filter(Boolean)
                    .join(" • ") || "No contact details"}
                </p>
              </div>
              <div className={styles.detailRowCompact}>
                <p className={styles.detailLabel}>Demographics</p>
                <p className={styles.detailValue}>
                  {[
                    detail.patient.age !== null
                      ? `${detail.patient.age} years`
                      : null,
                    detail.patient.gender,
                  ]
                    .filter(Boolean)
                    .join(" • ") || "Not available"}
                </p>
              </div>
              <div className={styles.detailRowCompact}>
                <p className={styles.detailLabel}>Doctor brief</p>
                <p className={styles.detailValue}>
                  {detail.doctor_brief.summary ??
                    "No doctor brief available yet."}
                </p>
              </div>
              <div className={styles.detailRowCompact}>
                <p className={styles.detailLabel}>Since last visit</p>
                <p className={styles.detailValue}>
                  {detail.doctor_brief.since_last_visit ??
                    "No change summary available yet."}
                </p>
              </div>
              {detail.care_status?.notes?.trim() ? (
                <div className={styles.detailRowCompact}>
                  <p className={styles.detailLabel}>Care note</p>
                  <p className={styles.detailValue}>
                    {detail.care_status.notes}
                  </p>
                </div>
              ) : null}
            </div>

            {detail.doctor_brief.risk_flags.length > 0 ? (
              <div className={styles.selectionSummary}>
                <span className={styles.summaryChipLabel}>Risk flags</span>
                <div className={styles.tagRow}>
                  {detail.doctor_brief.risk_flags.map((flag) => (
                    <span
                      key={flag}
                      className={`${styles.tag} ${styles.warningTag}`}
                    >
                      {flag}
                    </span>
                  ))}
                </div>
              </div>
            ) : null}

            {detail.doctor_brief.snapshot_points.length > 0 ? (
              <div className={styles.selectionSummary}>
                <span className={styles.summaryChipLabel}>Snapshot points</span>
                <div className={styles.tagRow}>
                  {detail.doctor_brief.snapshot_points.map((point) => (
                    <span key={point} className={styles.tag}>
                      {point}
                    </span>
                  ))}
                </div>
              </div>
            ) : null}
          </section>

          <section className={styles.panel}>
            <div className={styles.panelHeader}>
              <div>
                <p className={styles.kicker}>Prescription history</p>
                <h2 className={styles.sectionTitle}>
                  Previous consultation prescriptions
                </h2>
              </div>
            </div>

            <div className={styles.stack}>
              {detail.prescription_history.length > 0 ? (
                <div className={styles.stack}>
                  {detail.prescription_history.map((prescription) => {
                    const medicationCount = countPrescriptionMedications(
                      prescription.prescription_text,
                    );

                    return (
                      <button
                        key={prescription.id}
                        type="button"
                        className={styles.compactListItem}
                        onClick={() =>
                          setSelectedPrescriptionId(prescription.id)
                        }
                      >
                        <div>
                          <p className={styles.itemTitle}>
                            {prescription.starts_at
                              ? formatDateTime(prescription.starts_at)
                              : "Date not available"}
                          </p>
                          <p className={styles.itemMeta}>
                            Updated {formatDateTime(prescription.updated_at)}
                          </p>
                          <p className={styles.itemBody}>
                            {getPrescriptionPreviewText({
                              prescriptionText: prescription.prescription_text,
                              carePlan: prescription.care_plan,
                            })}
                          </p>
                        </div>
                        <span className={styles.listArrow}>
                          {medicationCount > 0
                            ? `${medicationCount} medication${medicationCount > 1 ? "s" : ""}`
                            : "Care guidance"}
                        </span>
                      </button>
                    );
                  })}
                </div>
              ) : (
                <article className={styles.emptyWorkflowItem}>
                  <p className={styles.itemTitle}>
                    No prescription history yet
                  </p>
                  <p className={styles.itemMeta}>
                    The latest prescription record from each consultation will
                    appear here.
                  </p>
                </article>
              )}
            </div>
          </section>
        </div>

        <div className={styles.consultationTimelineRail}>
          <section
            className={`${styles.panel} ${styles.consultationTimelinePanel}`}
          >
            <div className={styles.panelHeader}>
              <div>
                <p className={styles.kicker}>Consultations</p>
                <h2 className={styles.sectionTitle}>Recent consultations</h2>
              </div>
            </div>

            <div className={styles.compactList}>
              {detail.consultations.length > 0 ? (
                detail.consultations.slice(0, 6).map((consultation) => {
                  const isFuture = isFutureConsultation(consultation.starts_at);
                  const isCancelled = isCancelledConsultation(
                    consultation.status,
                  );

                  return (
                    <Link
                      key={consultation.id}
                      href={`/doctor/consultations/${consultation.id}`}
                      className={`${styles.compactListItem} ${
                        isCancelled
                          ? styles.cancelledConsultationCard
                          : isFuture
                            ? styles.futureConsultationCard
                            : styles.pastConsultationCard
                      }`.trim()}
                    >
                      <div>
                        <p className={styles.itemTitle}>
                          {formatDateTime(consultation.starts_at)}
                        </p>
                        <p className={styles.itemMeta}>
                          {formatModeLabel(consultation.mode)}
                        </p>
                      </div>
                      <div className={styles.futureConsultationMeta}>
                        <span
                          className={`${styles.scheduleStatusBadge} ${getConsultationStatusClassName(
                            consultation.status,
                          )}`.trim()}
                        >
                          {formatConsultationStatusLabel(consultation.status)}
                        </span>
                        <span className={styles.listArrow}>Open</span>
                      </div>
                    </Link>
                  );
                })
              ) : (
                <article className={styles.emptyWorkflowItem}>
                  <p className={styles.itemTitle}>No consultations yet</p>
                  <p className={styles.itemMeta}>
                    Consultation history will show up once this patient has
                    booked care.
                  </p>
                </article>
              )}
            </div>
          </section>
        </div>
      </div>

      {selectedPrescriptionId ? (
        <div
          className={detailStyles.modalOverlay}
          role="dialog"
          aria-modal="true"
          aria-labelledby="doctor-patient-prescription-modal-title"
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
                  id="doctor-patient-prescription-modal-title"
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
                    href={`/doctor/consultations/${selectedPrescription.appointment_id}/prescriptions/${selectedPrescription.id}`}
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
    </>
  );
}
