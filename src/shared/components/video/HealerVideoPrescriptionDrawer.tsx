"use client";

import { useCallback, useEffect, useMemo, useState } from "react";

import detailStyles from "@/src/features/healer/components/HealerConsultationDetailPage.module.css";
import healerStyles from "@/src/features/healer/components/HealerPortalPage.module.css";
import {
  buildFollowUpPresetDateIso,
  createMedicationRow,
  formatDateTime,
  formatMedicationRows,
  parseMedicationRows,
  type FollowUpPresetId,
  type MedicationRow,
} from "@/src/features/healer/lib/healerConsultationDetailHelpers";
import type {
  HealerCareStatus,
  HealerConsultationDetail,
} from "@/src/features/healer/lib/healerPortal";
import {
  buildVideoPrescriptionDraftPayload,
  buildVideoPrescriptionFinalizePayload,
  shouldShowVideoPrescriptionDrawer,
} from "@/src/features/healer/lib/videoPrescriptionDrawer";
import styles from "@/src/shared/components/video/ConsultationVideoPage.module.css";
import { clientAuthedFetchJson } from "@/src/shared/lib/clientSession";

type HealerVideoPrescriptionDrawerProps = {
  appointmentId: string;
  initialDetail: HealerConsultationDetail;
  triggerInSidebar?: boolean;
};

type DrawerStep = "draft" | "preview" | "success";
type DraftSaveState = "idle" | "dirty" | "saving" | "saved" | "error";

function getDraftSaveLabel(state: DraftSaveState): string {
  switch (state) {
    case "dirty":
      return "Unsaved changes";
    case "saving":
      return "Saving...";
    case "saved":
      return "Draft saved";
    case "error":
      return "Could not save draft";
    case "idle":
    default:
      return "Private draft";
  }
}

export default function HealerVideoPrescriptionDrawer({
  appointmentId,
  initialDetail,
  triggerInSidebar = false,
}: HealerVideoPrescriptionDrawerProps) {
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState<DrawerStep>("draft");
  const [detail, setDetail] = useState(initialDetail);
  const [savingDraft, setSavingDraft] = useState(false);
  const [finalizing, setFinalizing] = useState(false);
  const [draftSaveState, setDraftSaveState] = useState<DraftSaveState>("idle");
  const [hasDraftChanges, setHasDraftChanges] = useState(false);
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
  const [careStatus, setCareStatus] = useState<HealerCareStatus>(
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
    role: "healer",
    notesAvailable: detail.notes_available,
    appointmentStatus: detail.appointment.status,
  });
  const disabled = savingDraft || finalizing || !canShowDrawer;
  const followUpAt =
    followUpPreset !== ""
      ? buildFollowUpPresetDateIso(followUpPreset, detail.appointment.starts_at)
      : (detail.note?.follow_up_at ?? null);
  const medicationPreviewRows = useMemo(
    () => medicationRows.filter((row) => row.medicine.trim() !== ""),
    [medicationRows],
  );
  const hasFinalizeContent = Boolean(
    noteText.trim() ||
      presentingConcern.trim() ||
      clinicalObservations.trim() ||
      carePlan.trim() ||
      followUpAt ||
      medicationPreviewRows.length > 0,
  );

  const markDraftDirty = useCallback(() => {
    setHasDraftChanges(true);
    setDraftSaveState("dirty");
  }, []);

  const saveDraft = useCallback(
    async (options?: { goToPreview?: boolean }) => {
      if (!canShowDrawer) {
        return false;
      }

      setSavingDraft(true);
      setDraftSaveState("saving");
      setError(null);

      try {
        const updatedDetail =
          await clientAuthedFetchJson<HealerConsultationDetail>(
            `/api/healer/appointments/${appointmentId}/prescription-draft`,
            {
              method: "PATCH",
              headers: {
                "Content-Type": "application/json",
              },
              onMissingSession: () => {
                window.location.href = `/auth?type=healer&next=${encodeURIComponent(`/healer/consultations/${appointmentId}/video`)}`;
              },
              defaultErrorMessage: "Failed to save prescription draft.",
              body: JSON.stringify(
                buildVideoPrescriptionDraftPayload({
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
        setHasDraftChanges(false);
        setDraftSaveState("saved");
        if (options?.goToPreview) {
          setStep("preview");
        }
        return true;
      } catch (caughtError) {
        setDraftSaveState("error");
        setError(
          caughtError instanceof Error
            ? caughtError.message
            : "Something went wrong while saving the prescription draft.",
        );
        return false;
      } finally {
        setSavingDraft(false);
      }
    },
    [
      appointmentId,
      canShowDrawer,
      carePlan,
      careStatus,
      careStatusNote,
      clinicalObservations,
      detail.appointment.status,
      followUpAt,
      followUpPlan,
      medicationRows,
      noteText,
      presentingConcern,
    ],
  );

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

  async function finalizePrescription() {
    if (!hasFinalizeContent) {
      setError("Add notes or medication before finalizing the prescription.");
      setStep("draft");
      return;
    }

    setFinalizing(true);
    setError(null);

    try {
      if (hasDraftChanges) {
        const saved = await saveDraft();
        if (!saved) {
          throw new Error("Save the draft before finalizing.");
        }
      }

      await clientAuthedFetchJson(
        `/api/healer/appointments/${appointmentId}/send-prescription`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          onMissingSession: () => {
            window.location.href = `/auth?type=healer&next=${encodeURIComponent(`/healer/consultations/${appointmentId}/video`)}`;
          },
          defaultErrorMessage: "Failed to finalize and send prescription.",
          body: JSON.stringify(
            buildVideoPrescriptionFinalizePayload({
              noteText,
              presentingConcern,
              clinicalObservations,
              carePlan,
              followUpAt,
              medicationRows,
            }),
          ),
        },
      );

      setStep("success");
    } catch (caughtError) {
      setError(
        caughtError instanceof Error
          ? caughtError.message
          : "Something went wrong while finalizing the prescription.",
      );
    } finally {
      setFinalizing(false);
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
            Draft privately during the call. Healies see it after finalizing.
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
          <div
            className={styles.drawerPanel}
            onClick={(event) => event.stopPropagation()}
          >
            <header className={styles.drawerHeader}>
              <div>
                <p className={styles.eyebrow}>
                  {step === "draft"
                    ? "Step 1: Draft"
                    : step === "preview"
                      ? "Step 2: Preview"
                      : "Completed"}
                </p>
                <h2 id="video-prescription-title" className={styles.drawerTitle}>
                  Create during consultation
                </h2>
                <p className={styles.drawerBodyText}>
                  Healie: {detail.appointment.healie_name} •{" "}
                  {formatDateTime(detail.appointment.starts_at)}
                </p>
              </div>
              <button
                className={styles.iconButton}
                type="button"
                aria-label="Close prescription drawer"
                onClick={() => setOpen(false)}
              >
                x
              </button>
            </header>

            {step === "success" ? (
              <div className={styles.drawerBody}>
                <section className={styles.drawerSuccess}>
                  <p className={styles.drawerSuccessTitle}>
                    Prescription finalized
                  </p>
                  <p className={styles.drawerBodyText}>
                    The prescription PDF was sent to{" "}
                    {detail.appointment.healie_name}, and the consultation was
                    marked completed.
                  </p>
                </section>
              </div>
            ) : null}

            {step === "draft" ? (
              <form
                className={styles.drawerForm}
                onSubmit={(event) => {
                  event.preventDefault();
                  void saveDraft({ goToPreview: true });
                }}
              >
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
                        className={`${healerStyles.textarea} ${styles.drawerTextarea}`}
                        value={presentingConcern}
                        onChange={(event) => {
                          setPresentingConcern(event.target.value);
                          markDraftDirty();
                        }}
                        disabled={disabled}
                      />
                    </label>
                    <label className={detailStyles.workflowField}>
                      <span className={detailStyles.workflowFieldLabel}>
                        Diagnosis
                      </span>
                      <textarea
                        className={`${healerStyles.textarea} ${styles.drawerTextarea}`}
                        value={clinicalObservations}
                        onChange={(event) => {
                          setClinicalObservations(event.target.value);
                          markDraftDirty();
                        }}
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
                            className={healerStyles.input}
                            type="text"
                            value={row.medicine}
                            onChange={(event) => {
                              setMedicationRows((current) =>
                                current.map((entry) =>
                                  entry.id === row.id
                                    ? { ...entry, medicine: event.target.value }
                                    : entry,
                                ),
                              );
                              markDraftDirty();
                            }}
                            placeholder="Medicine"
                            disabled={disabled}
                          />
                          <input
                            className={healerStyles.input}
                            type="text"
                            value={row.dosage}
                            onChange={(event) => {
                              setMedicationRows((current) =>
                                current.map((entry) =>
                                  entry.id === row.id
                                    ? { ...entry, dosage: event.target.value }
                                    : entry,
                                ),
                              );
                              markDraftDirty();
                            }}
                            placeholder="Dosage"
                            disabled={disabled}
                          />
                          <input
                            className={healerStyles.input}
                            type="text"
                            value={row.frequency}
                            onChange={(event) => {
                              setMedicationRows((current) =>
                                current.map((entry) =>
                                  entry.id === row.id
                                    ? { ...entry, frequency: event.target.value }
                                    : entry,
                                ),
                              );
                              markDraftDirty();
                            }}
                            placeholder="Frequency"
                            disabled={disabled}
                          />
                          <div className={styles.drawerMedicationDuration}>
                            <input
                              className={healerStyles.input}
                              type="text"
                              value={row.duration}
                              onChange={(event) => {
                                setMedicationRows((current) =>
                                  current.map((entry) =>
                                    entry.id === row.id
                                      ? { ...entry, duration: event.target.value }
                                      : entry,
                                  ),
                                );
                                markDraftDirty();
                              }}
                              placeholder="Duration"
                              disabled={disabled}
                            />
                            {medicationRows.length > 1 ? (
                              <button
                                className={styles.iconButton}
                                type="button"
                                aria-label="Remove medication"
                                onClick={() => {
                                  setMedicationRows((current) =>
                                    current.filter((entry) => entry.id !== row.id),
                                  );
                                  markDraftDirty();
                                }}
                                disabled={disabled}
                              >
                                x
                              </button>
                            ) : null}
                          </div>
                        </div>
                      ))}
                    </div>
                    <button
                      className={styles.secondaryButton}
                      type="button"
                      onClick={() => {
                        setMedicationRows((current) => [
                          ...current,
                          createMedicationRow(),
                        ]);
                        markDraftDirty();
                      }}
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
                      <span className={detailStyles.workflowFieldLabel}>
                        Care status
                      </span>
                      <select
                        className={healerStyles.input}
                        value={careStatus}
                        onChange={(event) => {
                          setCareStatus(event.target.value as HealerCareStatus);
                          markDraftDirty();
                        }}
                        disabled={disabled}
                      >
                        <option value="new_healie">New healie</option>
                        <option value="ongoing_care">Ongoing care</option>
                        <option value="high_attention">High attention</option>
                        <option value="awaiting_response">Awaiting response</option>
                        <option value="completed_care">Completed care</option>
                      </select>
                    </label>
                    <label className={detailStyles.workflowField}>
                      <span className={detailStyles.workflowFieldLabel}>Care plan</span>
                      <textarea
                        className={`${healerStyles.textarea} ${styles.drawerTextarea}`}
                        value={carePlan}
                        onChange={(event) => {
                          setCarePlan(event.target.value);
                          markDraftDirty();
                        }}
                        disabled={disabled}
                      />
                    </label>
                    <label className={detailStyles.workflowField}>
                      <span className={detailStyles.workflowFieldLabel}>
                        Additional notes
                      </span>
                      <textarea
                        className={`${healerStyles.textarea} ${styles.drawerTextarea}`}
                        value={noteText}
                        onChange={(event) => {
                          setNoteText(event.target.value);
                          markDraftDirty();
                        }}
                        disabled={disabled}
                      />
                    </label>
                    <label className={detailStyles.workflowField}>
                      <span className={detailStyles.workflowFieldLabel}>
                        Follow-up guidance
                      </span>
                      <textarea
                        className={`${healerStyles.textarea} ${styles.drawerTextarea}`}
                        value={followUpPlan}
                        onChange={(event) => {
                          setFollowUpPlan(event.target.value);
                          markDraftDirty();
                        }}
                        disabled={disabled}
                      />
                    </label>
                    <label className={detailStyles.workflowField}>
                      <span className={detailStyles.workflowFieldLabel}>
                        Follow-up timeline
                      </span>
                      <select
                        className={healerStyles.input}
                        value={followUpPreset}
                        onChange={(event) => {
                          setFollowUpPreset(event.target.value as FollowUpPresetId);
                          markDraftDirty();
                        }}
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
                        className={`${healerStyles.textarea} ${styles.drawerTextarea}`}
                        value={careStatusNote}
                        onChange={(event) => {
                          setCareStatusNote(event.target.value);
                          markDraftDirty();
                        }}
                        disabled={disabled}
                      />
                    </label>
                  </section>

                  {error ? <p className={styles.errorText}>{error}</p> : null}
                </div>

                <footer className={styles.drawerFooter}>
                  <span className={styles.savedText}>
                    {getDraftSaveLabel(draftSaveState)}
                  </span>
                  <div className={styles.drawerFooterActions}>
                    <button
                      className={styles.primaryButton}
                      type="submit"
                      disabled={disabled}
                    >
                      Save Draft &amp; Preview
                    </button>
                  </div>
                </footer>
              </form>
            ) : null}

            {step === "preview" ? (
              <>
                <div className={styles.drawerBody}>
                  <section className={styles.prescriptionPreview}>
                    <div className={styles.prescriptionPreviewHeader}>
                      <div>
                        <p className={styles.eyebrow}>SheHealy Prescription</p>
                        <h3>{detail.appointment.healer_name}</h3>
                      </div>
                      <p>{formatDateTime(new Date().toISOString())}</p>
                    </div>
                    <div className={styles.prescriptionPreviewGrid}>
                      <div>
                        <p className={styles.drawerSectionTitle}>Healie</p>
                        <p>{detail.appointment.healie_name}</p>
                      </div>
                      <div>
                        <p className={styles.drawerSectionTitle}>Follow-up</p>
                        <p>{followUpAt ? formatDateTime(followUpAt) : "Not required"}</p>
                      </div>
                    </div>
                    <div className={styles.prescriptionPreviewBlock}>
                      <p className={styles.drawerSectionTitle}>Present concerns</p>
                      <p>{presentingConcern.trim() || "Not recorded"}</p>
                    </div>
                    <div className={styles.prescriptionPreviewBlock}>
                      <p className={styles.drawerSectionTitle}>Diagnosis</p>
                      <p>{clinicalObservations.trim() || "Not recorded"}</p>
                    </div>
                    <div className={styles.prescriptionPreviewBlock}>
                      <p className={styles.drawerSectionTitle}>Care plan</p>
                      <p>{carePlan.trim() || "Not recorded"}</p>
                    </div>
                    <div className={styles.prescriptionPreviewBlock}>
                      <p className={styles.drawerSectionTitle}>Medications</p>
                      {medicationPreviewRows.length > 0 ? (
                        <div className={styles.previewMedicationRows}>
                          {medicationPreviewRows.map((row) => (
                            <div key={row.id} className={styles.previewMedicationRow}>
                              <span>{row.medicine}</span>
                              <span>{row.dosage || "-"}</span>
                              <span>{row.frequency || "-"}</span>
                              <span>{row.duration || "-"}</span>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <p>No medications added.</p>
                      )}
                    </div>
                    <div className={styles.prescriptionPreviewBlock}>
                      <p className={styles.drawerSectionTitle}>Additional notes</p>
                      <p>{noteText.trim() || "Not recorded"}</p>
                    </div>
                  </section>

                  {error ? <p className={styles.errorText}>{error}</p> : null}
                </div>

                <footer className={styles.drawerFooter}>
                  <span className={styles.savedText}>
                    {getDraftSaveLabel(draftSaveState)}
                  </span>
                  <div className={styles.drawerFooterActions}>
                    <button
                      className={styles.secondaryButton}
                      type="button"
                      disabled={finalizing}
                      onClick={() => setStep("draft")}
                    >
                      Edit Draft
                    </button>
                    <button
                      className={styles.primaryButton}
                      type="button"
                      disabled={finalizing}
                      onClick={() => {
                        void finalizePrescription();
                      }}
                    >
                      {finalizing ? (
                        "Finalizing..."
                      ) : (
                        <>Finalize &amp; Complete Consultation</>
                      )}
                    </button>
                  </div>
                </footer>
              </>
            ) : null}
          </div>
        </div>
      ) : null}
    </>
  );
}
