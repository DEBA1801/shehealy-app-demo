"use client";

import { useEffect, useState } from "react";

import detailStyles from "@/src/features/doctor/components/DoctorConsultationDetailPage.module.css";
import doctorStyles from "@/src/features/doctor/components/DoctorPortalPage.module.css";
import {
  buildFollowUpPresetDateIso,
  createMedicationRow,
  formatDateTime,
  formatMedicationRows,
  parseMedicationRows,
  type FollowUpPresetId,
  type MedicationRow,
} from "@/src/features/doctor/lib/doctorConsultationDetailHelpers";
import type {
  DoctorCareStatus,
  DoctorConsultationDetail,
} from "@/src/features/doctor/lib/doctorPortal";
import {
  buildVideoPrescriptionSavePayload,
  shouldShowVideoPrescriptionDrawer,
} from "@/src/features/doctor/lib/videoPrescriptionDrawer";
import styles from "@/src/shared/components/video/ConsultationVideoPage.module.css";
import { clientAuthedFetchJson } from "@/src/shared/lib/clientSession";

type DoctorVideoPrescriptionDrawerProps = {
  appointmentId: string;
  initialDetail: DoctorConsultationDetail;
  triggerInSidebar?: boolean;
};

export default function DoctorVideoPrescriptionDrawer({
  appointmentId,
  initialDetail,
  triggerInSidebar = false,
}: DoctorVideoPrescriptionDrawerProps) {
  const [open, setOpen] = useState(false);
  const [detail, setDetail] = useState(initialDetail);
  const [saving, setSaving] = useState(false);
  const [saveState, setSaveState] = useState<"idle" | "saved">("idle");
  const [error, setError] = useState<string | null>(null);
  const [noteText, setNoteText] = useState(initialDetail.note?.note_text ?? "");
  const [followUpPlan, setFollowUpPlan] = useState(
    initialDetail.note?.follow_up_plan ?? "",
  );
  const [presentingConcern, setPresentingConcern] = useState(
    initialDetail.note?.presenting_concern ?? "",
  );
  const [clinicalObservations, setClinicalObservations] = useState(
    initialDetail.note?.clinical_observations ?? "",
  );
  const [carePlan, setCarePlan] = useState(initialDetail.note?.care_plan ?? "");
  const [careStatus, setCareStatus] = useState<DoctorCareStatus>(
    initialDetail.care_status?.status ?? "ongoing_care",
  );
  const [careStatusNote, setCareStatusNote] = useState(
    initialDetail.care_status?.notes ?? "",
  );
  const [followUpPreset, setFollowUpPreset] = useState<FollowUpPresetId>("");
  const [medicationRows, setMedicationRows] = useState<MedicationRow[]>(() =>
    parseMedicationRows(initialDetail.note?.prescription_text ?? null),
  );

  const canShowDrawer = shouldShowVideoPrescriptionDrawer({
    role: "doctor",
    notesAvailable: detail.notes_available,
    appointmentStatus: detail.appointment.status,
  });
  const disabled = saving || !canShowDrawer;
  const followUpAt =
    followUpPreset !== ""
      ? buildFollowUpPresetDateIso(followUpPreset, detail.appointment.starts_at)
      : (detail.note?.follow_up_at ?? null);

  useEffect(() => {
    if (!open) {
      return;
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setOpen(false);
      }
    }

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", handleKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  if (!canShowDrawer) {
    return null;
  }

  async function savePrescription(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setSaveState("idle");
    setError(null);

    try {
      const updatedDetail =
        await clientAuthedFetchJson<DoctorConsultationDetail>(
          `/api/doctor/appointments/${appointmentId}`,
          {
            method: "PATCH",
            headers: {
              "Content-Type": "application/json",
            },
            onMissingSession: () => {
              window.location.href = `/auth?type=doctor&next=${encodeURIComponent(`/doctor/consultations/${appointmentId}/video`)}`;
            },
            defaultErrorMessage: "Failed to save prescription.",
            body: JSON.stringify(
              buildVideoPrescriptionSavePayload({
                appointmentStatus: detail.appointment.status,
                noteText,
                prescriptionText: formatMedicationRows(medicationRows),
                followUpPlan,
                presentingConcern,
                clinicalObservations,
                carePlan,
                followUpAt,
                careStatus,
                careStatusNote,
                nextReviewDueAt: followUpAt,
              }),
            ),
          },
        );

      setDetail(updatedDetail);
      setSaveState("saved");
    } catch (caughtError) {
      setError(
        caughtError instanceof Error
          ? caughtError.message
          : "Something went wrong while saving the prescription.",
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <div
        className={
          triggerInSidebar
            ? `${styles.prescriptionDock} ${styles.prescriptionDockSidebar}`.trim()
            : styles.prescriptionDock
        }
      >
        <button
          className={styles.primaryButton}
          type="button"
          onClick={() => setOpen(true)}
        >
          Create Prescription
        </button>
        {triggerInSidebar ? null : (
          <p className={styles.prescriptionDockText}>
            Draft privately during the call. Patients see it after save.
          </p>
        )}
      </div>

      {open ? (
        <div
          className={styles.drawerOverlay}
          role="dialog"
          aria-modal="true"
          aria-labelledby="video-prescription-title"
          onClick={() => setOpen(false)}
        >
          <form
            className={styles.drawerPanel}
            onClick={(event) => event.stopPropagation()}
            onSubmit={(event) => {
              void savePrescription(event);
            }}
          >
            <header className={styles.drawerHeader}>
              <div>
                <p className={styles.eyebrow}>Prescription</p>
                <h2 id="video-prescription-title" className={styles.drawerTitle}>
                  Create during consultation
                </h2>
                <p className={styles.drawerBodyText}>
                  Patient: {detail.appointment.patient_name} •{" "}
                  {formatDateTime(detail.appointment.starts_at)}
                </p>
              </div>
              <button
                className={styles.iconButton}
                type="button"
                aria-label="Close prescription drawer"
                onClick={() => setOpen(false)}
              >
                ×
              </button>
            </header>

            <div className={styles.drawerBody}>
              <section className={styles.drawerSection}>
                <p className={styles.drawerSectionTitle}>
                  Present Concerns &amp; Diagnosis
                </p>
                <label className={detailStyles.workflowField}>
                  <span className={detailStyles.workflowFieldLabel}>
                    Present concerns
                  </span>
                  <textarea
                    className={`${doctorStyles.textarea} ${styles.drawerTextarea}`}
                    value={presentingConcern}
                    onChange={(event) => setPresentingConcern(event.target.value)}
                    disabled={disabled}
                  />
                </label>
                <label className={detailStyles.workflowField}>
                  <span className={detailStyles.workflowFieldLabel}>
                    Diagnosis
                  </span>
                  <textarea
                    className={`${doctorStyles.textarea} ${styles.drawerTextarea}`}
                    value={clinicalObservations}
                    onChange={(event) =>
                      setClinicalObservations(event.target.value)
                    }
                    disabled={disabled}
                  />
                </label>
              </section>

              <section className={styles.drawerSection}>
                <p className={styles.drawerSectionTitle}>Medication</p>
                <div className={styles.drawerMedicationRows}>
                  {medicationRows.map((row) => (
                    <div key={row.id} className={styles.drawerMedicationRow}>
                      <input
                        className={doctorStyles.input}
                        type="text"
                        value={row.medicine}
                        onChange={(event) =>
                          setMedicationRows((current) =>
                            current.map((entry) =>
                              entry.id === row.id
                                ? { ...entry, medicine: event.target.value }
                                : entry,
                            ),
                          )
                        }
                        placeholder="Medicine"
                        disabled={disabled}
                      />
                      <input
                        className={doctorStyles.input}
                        type="text"
                        value={row.dosage}
                        onChange={(event) =>
                          setMedicationRows((current) =>
                            current.map((entry) =>
                              entry.id === row.id
                                ? { ...entry, dosage: event.target.value }
                                : entry,
                            ),
                          )
                        }
                        placeholder="Dosage"
                        disabled={disabled}
                      />
                      <input
                        className={doctorStyles.input}
                        type="text"
                        value={row.frequency}
                        onChange={(event) =>
                          setMedicationRows((current) =>
                            current.map((entry) =>
                              entry.id === row.id
                                ? { ...entry, frequency: event.target.value }
                                : entry,
                            ),
                          )
                        }
                        placeholder="Frequency"
                        disabled={disabled}
                      />
                      <div className={styles.drawerMedicationDuration}>
                        <input
                          className={doctorStyles.input}
                          type="text"
                          value={row.duration}
                          onChange={(event) =>
                            setMedicationRows((current) =>
                              current.map((entry) =>
                                entry.id === row.id
                                  ? { ...entry, duration: event.target.value }
                                  : entry,
                              ),
                            )
                          }
                          placeholder="Duration"
                          disabled={disabled}
                        />
                        {medicationRows.length > 1 ? (
                          <button
                            className={styles.iconButton}
                            type="button"
                            aria-label="Remove medication"
                            onClick={() =>
                              setMedicationRows((current) =>
                                current.filter((entry) => entry.id !== row.id),
                              )
                            }
                            disabled={disabled}
                          >
                            ×
                          </button>
                        ) : null}
                      </div>
                    </div>
                  ))}
                </div>
                <button
                  className={styles.secondaryButton}
                  type="button"
                  onClick={() =>
                    setMedicationRows((current) => [
                      ...current,
                      createMedicationRow(),
                    ])
                  }
                  disabled={disabled}
                >
                  Add medication
                </button>
              </section>

              <section className={styles.drawerSection}>
                <p className={styles.drawerSectionTitle}>
                  Care Plan &amp; Follow-up
                </p>
                <label className={detailStyles.workflowField}>
                  <span className={detailStyles.workflowFieldLabel}>Care plan</span>
                  <textarea
                    className={`${doctorStyles.textarea} ${styles.drawerTextarea}`}
                    value={carePlan}
                    onChange={(event) => setCarePlan(event.target.value)}
                    disabled={disabled}
                  />
                </label>
                <label className={detailStyles.workflowField}>
                  <span className={detailStyles.workflowFieldLabel}>
                    Additional notes
                  </span>
                  <textarea
                    className={`${doctorStyles.textarea} ${styles.drawerTextarea}`}
                    value={noteText}
                    onChange={(event) => setNoteText(event.target.value)}
                    disabled={disabled}
                  />
                </label>
                <label className={detailStyles.workflowField}>
                  <span className={detailStyles.workflowFieldLabel}>
                    Follow-up guidance
                  </span>
                  <textarea
                    className={`${doctorStyles.textarea} ${styles.drawerTextarea}`}
                    value={followUpPlan}
                    onChange={(event) => setFollowUpPlan(event.target.value)}
                    disabled={disabled}
                  />
                </label>
                <label className={detailStyles.workflowField}>
                  <span className={detailStyles.workflowFieldLabel}>
                    Follow-up timeline
                  </span>
                  <select
                    className={doctorStyles.input}
                    value={followUpPreset}
                    onChange={(event) =>
                      setFollowUpPreset(event.target.value as FollowUpPresetId)
                    }
                    disabled={disabled}
                  >
                    <option value="">Keep current / not required</option>
                    <option value="7_days">7 days</option>
                    <option value="1_month">1 month</option>
                    <option value="3_months">3 months</option>
                    <option value="6_months">6 months</option>
                    <option value="1_year">1 year</option>
                  </select>
                </label>
                <label className={detailStyles.workflowField}>
                  <span className={detailStyles.workflowFieldLabel}>
                    Care status note
                  </span>
                  <textarea
                    className={`${doctorStyles.textarea} ${styles.drawerTextarea}`}
                    value={careStatusNote}
                    onChange={(event) => setCareStatusNote(event.target.value)}
                    disabled={disabled}
                  />
                </label>
              </section>

              {error ? <p className={styles.errorText}>{error}</p> : null}
            </div>

            <footer className={styles.drawerFooter}>
              {saveState === "saved" ? (
                <span className={styles.savedText}>Prescription saved</span>
              ) : (
                <span className={styles.drawerBodyText}>
                  Visible to the patient only after saving.
                </span>
              )}
              <button
                className={styles.primaryButton}
                type="submit"
                disabled={disabled}
              >
                {saving ? "Saving..." : "Save prescription"}
              </button>
            </footer>
          </form>
        </div>
      ) : null}
    </>
  );
}
