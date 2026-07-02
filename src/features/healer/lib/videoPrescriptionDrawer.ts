import type {
  HealerCareStatus,
  HealerConsultationDetail,
} from "./healerPortal.ts";
import type { MedicationRow } from "./healerConsultationDetailHelpers.ts";
import type { AppointmentVideoRole } from "@/src/shared/lib/videoConsultations";

type AppointmentStatus = HealerConsultationDetail["appointment"]["status"];

export type VideoPrescriptionSaveInput = {
  appointmentStatus: AppointmentStatus;
  noteText: string;
  prescriptionText: string;
  followUpPlan: string;
  presentingConcern: string;
  clinicalObservations: string;
  carePlan: string;
  followUpAt: string | null;
  careStatus: HealerCareStatus | null;
  careStatusNote: string;
  nextReviewDueAt: string | null;
};

export type VideoPrescriptionFinalizeInput = {
  noteText: string;
  presentingConcern: string;
  clinicalObservations: string;
  carePlan: string;
  followUpAt: string | null;
  medicationRows: MedicationRow[];
};

export function shouldShowVideoPrescriptionDrawer(params: {
  role: AppointmentVideoRole;
  notesAvailable: boolean;
  appointmentStatus: AppointmentStatus;
}): boolean {
  return (
    params.role === "healer" &&
    params.notesAvailable &&
    params.appointmentStatus !== "no_show"
  );
}

export function buildVideoPrescriptionDraftPayload(
  input: VideoPrescriptionSaveInput,
) {
  return {
    status: input.appointmentStatus,
    note_text: input.noteText,
    prescription_text: input.prescriptionText,
    follow_up_plan: input.followUpPlan,
    presenting_concern: input.presentingConcern,
    clinical_observations: input.clinicalObservations,
    care_plan: input.carePlan,
    follow_up_at: input.followUpAt,
    appointment_outcome: null,
    care_status: input.careStatus,
    care_status_note: input.careStatusNote,
    next_review_due_at: input.nextReviewDueAt,
    prescription_status: "draft",
  };
}

export function buildVideoPrescriptionSavePayload(
  input: VideoPrescriptionSaveInput,
) {
  return buildVideoPrescriptionDraftPayload(input);
}

export function buildVideoPrescriptionFinalizePayload(
  input: VideoPrescriptionFinalizeInput,
) {
  return {
    note_text: input.noteText,
    presenting_concern: input.presentingConcern,
    clinical_observations: input.clinicalObservations,
    care_plan: input.carePlan,
    follow_up_at: input.followUpAt,
    medications: input.medicationRows
      .filter((row) => row.medicine.trim() !== "")
      .map((row) => ({
        medicine: row.medicine,
        dosage: row.dosage,
        frequency: row.frequency,
        duration: row.duration,
      })),
  };
}
