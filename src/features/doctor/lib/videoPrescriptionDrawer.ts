import type {
  DoctorCareStatus,
  DoctorConsultationDetail,
} from "@/src/features/doctor/lib/doctorPortal";
import type { AppointmentVideoRole } from "@/src/shared/lib/videoConsultations";

type AppointmentStatus = DoctorConsultationDetail["appointment"]["status"];

export type VideoPrescriptionSaveInput = {
  appointmentStatus: AppointmentStatus;
  noteText: string;
  prescriptionText: string;
  followUpPlan: string;
  presentingConcern: string;
  clinicalObservations: string;
  carePlan: string;
  followUpAt: string | null;
  careStatus: DoctorCareStatus | null;
  careStatusNote: string;
  nextReviewDueAt: string | null;
};

export function shouldShowVideoPrescriptionDrawer(params: {
  role: AppointmentVideoRole;
  notesAvailable: boolean;
  appointmentStatus: AppointmentStatus;
}): boolean {
  return (
    params.role === "doctor" &&
    params.notesAvailable &&
    params.appointmentStatus !== "no_show"
  );
}

export function buildVideoPrescriptionSavePayload(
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
  };
}
