import { unstable_cache } from "next/cache";

import { supabaseServer } from "@/lib/supabase-server";
import { withTimeout } from "@/lib/withTimeout";
import { invalidateAdminWorkspaceCache } from "@/src/features/admin/lib/adminPortal";
import {
  buildDoctorBrief,
  formatAppointmentStatusLabel,
  formatCareStatusLabel,
  formatModeLabel,
  formatTaskTypeLabel,
  getTimestampMs,
  pickLatestTimestamp,
  truncateText,
} from "@/src/features/doctor/lib/doctorPortalHelpers";
import {
  buildDoctorConsultationNotification,
  buildDoctorDocumentationPendingNotification,
  buildDoctorFollowUpNotification,
  buildDoctorPatientAttentionNotification,
} from "@/src/features/doctor/lib/doctorPortalNotifications";
import {
  DOCTOR_WORKSPACE_REVALIDATE_SECONDS,
  getDoctorWorkspaceTag,
  invalidateDoctorWorkspaceCache,
} from "@/src/features/doctor/lib/doctorWorkspaceCache";
import {
  computeAgeFromDateOfBirth,
  formatPatientGenderLabel,
  type PatientConsultationGender,
} from "@/src/features/patient/lib/patientProfile";
import { getDoctorProfileByUserId } from "@/src/features/doctor/lib/doctorAuth";
import { createDoctorProfilePhotoSignedUrl } from "@/src/features/doctor/lib/doctorPhotos";
import { createPatientProfilePhotoSignedUrl } from "@/src/features/patient/lib/patientPhotos";
import {
  dispatchEmailNotificationsByIds,
  queueAppointmentRescheduledNotifications,
  queueAppointmentStatusChangedNotification,
  queueConsultationNoteAvailableNotification,
  queueDoctorAppointmentStatusChangedNotification,
  queuePatientPrescriptionPdfNotification,
} from "@/src/shared/lib/notifications";
import {
  buildAssessmentSummary,
  extractAssessmentSignals,
  type AssessmentAnswerRecord,
  type AssessmentSignalSnapshot,
} from "@/src/shared/lib/assessmentSummary";
import { normalizeOverdueAppointmentsStatus } from "@/src/shared/lib/appointments";
import {
  expirePendingPaymentHolds,
  getLatestAppointmentPaymentSummary,
  getLatestAppointmentPaymentSummaryMap,
  isAppointmentPaymentCapturedOrNotRequired,
  type AppointmentPaymentStatus,
} from "@/src/shared/lib/payments/appointmentPayments";
import {
  invalidateDoctorDirectoryCache,
  normalizeLegacyAvailableSlots,
  type DoctorConsultationMode,
} from "@/src/shared/lib/doctors";
import {
  ensureRecurringAvailabilitySlots,
  getDoctorRecurringAvailabilityRule as loadDoctorRecurringAvailabilityRule,
  upsertDoctorRecurringAvailabilityRule,
  type DoctorRecurringAvailabilityRule,
} from "@/src/shared/lib/doctorRecurringAvailability";
import { formatDoctorDisplayName } from "@/src/shared/lib/doctorName";
import {
  getUserDirectoryEntries,
  type UserDirectoryEntry,
} from "@/src/shared/lib/userDirectory";
import { parsePrescriptionMedicationRows } from "@/src/features/doctor/lib/prescriptions";
import {
  listPersistedUserNotifications,
  type PersistedUserNotification,
  type UserNotificationDraft,
} from "@/src/shared/lib/userNotifications";
import {
  enqueueAppointmentGoogleCalendarSyncFromStatusChange,
  queueAppointmentGoogleCalendarSyncJob,
} from "@/src/shared/lib/googleCalendarSync";
import {
  getVideoAccessStateForAppointment,
  type AppointmentVideoAccessState,
  type AppointmentVideoMode,
  type AppointmentVideoStatus,
} from "@/src/shared/lib/videoConsultations";

export type DoctorAvailabilitySlot = {
  id: string;
  starts_at: string;
  ends_at: string;
  mode: DoctorConsultationMode;
  status: "available" | "blocked" | "booked" | "cancelled";
  location_label: string | null;
  meeting_provider: string | null;
};

export type { DoctorRecurringAvailabilityRule };
export { invalidateDoctorWorkspaceCache };

export type DoctorAssignedPatient = {
  patient_user_id: string;
  patient_name: string;
  patient_photo_url: string | null;
  patient_email: string | null;
  patient_age: number | null;
  patient_gender: string | null;
  patient_phone_number: string | null;
  latest_appointment: {
    id: string;
    starts_at: string;
    status: string;
    mode: DoctorConsultationMode;
  };
  latest_assessment_summary: string | null;
  latest_assessment_at: string | null;
  latest_chat_severity: string | null;
  latest_chat_escalation: boolean;
  care_status: DoctorCareStatus;
  care_status_note: string | null;
  last_reviewed_at: string | null;
  next_review_due_at: string | null;
  open_follow_up_count: number;
  due_follow_up_count: number;
  last_contact_at: string | null;
  doctor_brief: DoctorPatientBrief;
};

export type DoctorCareStatus =
  | "new_patient"
  | "ongoing_care"
  | "high_attention"
  | "awaiting_response"
  | "completed_care";

export type DoctorFollowUpTaskType =
  | "check_in"
  | "medication_review"
  | "reassess_sleep"
  | "follow_up_visit"
  | "care_plan_review"
  | "custom";

export type DoctorFollowUpTaskStatus = "open" | "completed" | "cancelled";

export type DoctorAppointmentOutcome =
  | "routine_follow_up"
  | "requires_follow_up"
  | "referred_out"
  | "self_help_plan_given"
  | "urgent_review_needed";

export type DoctorPatientBrief = {
  summary: string | null;
  risk_flags: string[];
  snapshot_points: string[];
  since_last_visit: string | null;
  latest_chat_severity: string | null;
  latest_chat_escalation: boolean;
  last_chat_activity_at: string | null;
};

export type DoctorPatientTimelineEvent = {
  id: string;
  kind:
    | "assessment"
    | "chat"
    | "appointment"
    | "consultation_note"
    | "follow_up";
  title: string;
  timestamp: string;
  href: string | null;
  tone: "default" | "attention" | "positive";
  source: string | null;
  meta: string | null;
};

export type DoctorFollowUpTask = {
  id: string;
  appointment_id: string | null;
  task_type: DoctorFollowUpTaskType;
  title: string;
  notes: string | null;
  due_at: string;
  status: DoctorFollowUpTaskStatus;
  completed_at: string | null;
  created_at: string;
  updated_at: string;
};

export type DoctorPatientCareStatusDetail = {
  status: DoctorCareStatus;
  notes: string | null;
  last_reviewed_at: string | null;
  next_review_due_at: string | null;
};

export type DoctorConsultationNote = {
  id: string;
  note_text: string | null;
  prescription_text: string | null;
  follow_up_plan: string | null;
  presenting_concern: string | null;
  clinical_observations: string | null;
  care_plan: string | null;
  follow_up_at: string | null;
  appointment_outcome: DoctorAppointmentOutcome | null;
  created_at: string;
  updated_at: string;
};

export type DoctorConsultationDetail = {
  appointment: {
    id: string;
    patient_user_id: string;
    patient_name: string;
    patient_photo_url: string | null;
    patient_email: string | null;
    patient_age: number | null;
    patient_gender: string | null;
    patient_phone_number: string | null;
    doctor_name: string;
    doctor_email: string | null;
    doctor_photo_url: string | null;
    starts_at: string;
    ends_at: string | null;
    created_at: string;
    duration_minutes: number | null;
    mode: DoctorConsultationMode;
    status: string;
    can_reschedule: boolean;
    appointment_type: string;
    payment_badge: DoctorAppointmentPaymentBadge | null;
    location_label: string | null;
    meeting_provider: string | null;
    booking_notes: string | null;
  };
  video_access: AppointmentVideoAccessState;
  latest_assessment_summary: string | null;
  latest_assessment_at: string | null;
  doctor_brief: DoctorPatientBrief;
  note: DoctorConsultationNote | null;
  care_status: DoctorPatientCareStatusDetail | null;
  follow_up_tasks: DoctorFollowUpTask[];
  timeline: DoctorPatientTimelineEvent[];
  prescription_history: Array<{
    id: string;
    appointment_id: string;
    starts_at: string | null;
    prescription_text: string | null;
    presenting_concern: string | null;
    clinical_observations: string | null;
    care_plan: string | null;
    additional_notes: string | null;
    follow_up_at: string | null;
    updated_at: string;
  }>;
  notes_available: boolean;
};

export type DoctorPatientProfileDetail = {
  patient: {
    user_id: string;
    name: string;
    email: string | null;
    age: number | null;
    gender: string | null;
    phone_number: string | null;
    latest_assessment_summary: string | null;
    latest_assessment_at: string | null;
    last_contact_at: string | null;
    open_follow_up_count: number;
    due_follow_up_count: number;
  };
  doctor_brief: DoctorPatientBrief;
  care_status: DoctorPatientCareStatusDetail | null;
  consultations: Array<{
    id: string;
    starts_at: string;
    ends_at: string | null;
    mode: DoctorConsultationMode;
    status: string;
    booking_notes: string | null;
  }>;
  follow_up_tasks: DoctorFollowUpTask[];
  prescription_history: Array<{
    id: string;
    appointment_id: string;
    starts_at: string | null;
    prescription_text: string | null;
    presenting_concern: string | null;
    clinical_observations: string | null;
    care_plan: string | null;
    additional_notes: string | null;
    follow_up_at: string | null;
    updated_at: string;
  }>;
};

export type DoctorPrescriptionMedicationInput = {
  medicine: string;
  dosage: string;
  frequency: string;
  duration: string;
};

export type DoctorPrescriptionSendResult = {
  queued: boolean;
  patient_email: string;
};

export const DOCTOR_UNATTENDED_PRESCRIPTION_ERROR =
  "Prescription generation is disabled for unattended appointments.";

export type DoctorDashboardActionItem = {
  id: string;
  title: string;
  meta: string;
  href: string;
  tone?: "default" | "attention" | "positive";
};

export type DoctorAppointmentPaymentBadge = {
  label: string;
  tone: "success" | "pending" | "danger" | "muted";
};

export type DoctorDashboardScheduleAppointment = {
  id: string;
  patient_user_id: string;
  patient_name: string;
  patient_photo_url: string | null;
  starts_at: string;
  ends_at: string | null;
  duration_minutes: number | null;
  status: string;
  can_reschedule: boolean;
  consultation_mode: DoctorConsultationMode;
  appointment_type: string;
  payment_badge: DoctorAppointmentPaymentBadge | null;
  href: string;
};

export type DoctorNotification = PersistedUserNotification & {
  kind:
    | "consultation_request"
    | "consultation_status"
    | "follow_up_due"
    | "documentation_pending"
    | "patient_attention";
  tone: "default" | "attention" | "positive";
};

export type DoctorDashboardData = {
  availability_count: number;
  assigned_patients_count: number;
  upcoming_consultations_count: number;
  pending_consultations_count: number;
  confirmed_appointments_count: number;
  follow_ups_due_count: number;
  follow_up_patients_due_count: number;
  notes_pending_count: number;
  high_attention_patients_count: number;
  today_consultations_count: number;
  pending_schedule: DoctorDashboardScheduleAppointment[];
  today_schedule: DoctorDashboardScheduleAppointment[];
  upcoming_schedule: DoctorDashboardScheduleAppointment[];
  pending_notes_schedule: DoctorDashboardScheduleAppointment[];
  today_consultations: DoctorDashboardActionItem[];
  due_follow_ups: DoctorDashboardActionItem[];
  patients_requiring_review: DoctorDashboardActionItem[];
};

export class DoctorAppointmentTransitionError extends Error {
  statusCode: number;

  constructor(message: string, statusCode = 400) {
    super(message);
    this.name = "DoctorAppointmentTransitionError";
    this.statusCode = statusCode;
  }
}

export type DoctorAppointmentsIndexResponse = {
  generated_at: string;
  doctor_name: string;
  summary: {
    all_count: number;
    upcoming_count: number;
    today_count: number;
    past_count: number;
    completed_count: number;
    cancelled_count: number;
  };
  appointments: DoctorDashboardScheduleAppointment[];
};

export type DoctorAppointmentRescheduleData = {
  appointment: {
    id: string;
    patient_user_id: string;
    patient_name: string;
    patient_photo_url: string | null;
    doctor_name: string;
    starts_at: string;
    ends_at: string | null;
    duration_minutes: number | null;
    status: string;
    can_reschedule: boolean;
    consultation_mode: DoctorConsultationMode;
    appointment_type: string;
    location_label: string | null;
    meeting_provider: string | null;
    href: string;
  };
};

type RawSlotRecord = DoctorAvailabilitySlot & {
  doctor_user_id: string;
};

type RawDoctorAppointmentRecord = {
  id: string;
  patient_user_id: string;
  starts_at: string;
  ends_at: string | null;
  mode: DoctorConsultationMode;
  status: string;
  booking_notes: string | null;
};

type RawDoctorConsultationAppointmentRecord = RawDoctorAppointmentRecord & {
  slot_id: string | null;
  created_at: string;
};

type RawDoctorAppointmentRescheduleRecord = RawDoctorAppointmentRecord & {
  slot_id: string | null;
};

type RawDoctorNotificationAppointmentRecord = RawDoctorAppointmentRecord & {
  created_at: string;
  updated_at: string;
};

type ProfileRecord = {
  id: string;
  full_name: string | null;
};

type AuthUserLookup = UserDirectoryEntry;

type PatientConsultationProfileRecord = {
  user_id: string;
  photo_path: string | null;
  date_of_birth: string | null;
  gender: PatientConsultationGender | null;
  gender_self_describe: string | null;
  phone_number: string | null;
};

let patientProfilesSupportConsultationFields = true;
let patientProfilesSupportPhotoPath = true;

type AssessmentSessionLookup = {
  id: string;
  patient_user_id: string;
  completed_at: string | null;
  last_activity_at: string | null;
};

type AssessmentAnswerLookup = {
  assessment_session_id: string;
  response_value: AssessmentAnswerRecord["response_value"];
  answered_at: string;
};

type ConsultationNoteRecord = {
  id: string;
  appointment_id: string;
  doctor_user_id: string;
  patient_user_id: string;
  note_text: string | null;
  prescription_text: string | null;
  follow_up_plan: string | null;
  presenting_concern: string | null;
  clinical_observations: string | null;
  care_plan: string | null;
  follow_up_at: string | null;
  appointment_outcome: DoctorAppointmentOutcome | null;
  created_at: string;
  updated_at: string;
};

type PrescriptionEmailNotificationRecord = {
  id: string;
  payload: Record<string, unknown>;
  sent_at: string | null;
  created_at: string;
  queue_status: string | null;
  delivery_status: string | null;
};

type PrescriptionHistoryEntry = {
  id: string;
  appointment_id: string;
  starts_at: string | null;
  prescription_text: string | null;
  presenting_concern: string | null;
  clinical_observations: string | null;
  care_plan: string | null;
  additional_notes: string | null;
  follow_up_at: string | null;
  updated_at: string;
};

type CareStatusRecord = {
  patient_user_id: string;
  latest_appointment_id: string | null;
  care_status: DoctorCareStatus;
  notes: string | null;
  last_reviewed_at: string | null;
  next_review_due_at: string | null;
};

type FollowUpTaskRecord = {
  id: string;
  patient_user_id: string;
  appointment_id: string | null;
  task_type: DoctorFollowUpTaskType;
  title: string;
  notes: string | null;
  due_at: string;
  status: DoctorFollowUpTaskStatus;
  completed_at: string | null;
  created_at: string;
  updated_at: string;
};

type ChatSessionLookup = {
  id: string;
  patient_user_id: string;
  created_at: string;
  last_message_at: string | null;
  context_summary: string | null;
};

type ChatMessageLookup = {
  chat_session_id: string;
  sender_role: "assistant" | "patient";
  content: string;
  created_at: string;
  risk_level: string | null;
  escalation_recommended: boolean | null;
};

type PatientAssessmentContext = {
  latest_summary: string | null;
  latest_timestamp: string | null;
  latest_signals: AssessmentSignalSnapshot | null;
  previous_signals: AssessmentSignalSnapshot | null;
};

type PatientChatContext = {
  preview: string | null;
  latest_chat_severity: string | null;
  latest_chat_escalation: boolean;
  last_chat_activity_at: string | null;
};

function isMissingConsultationNotesTableError(error: unknown): boolean {
  return (
    error instanceof Error &&
    error.message.includes(
      "Could not find the table 'public.doctor_consultation_notes'",
    )
  );
}

function isMissingPatientConsultationProfileColumnError(
  error: {
    message?: string | null;
    details?: string | null;
  } | null,
): boolean {
  const combinedMessage =
    `${error?.message ?? ""} ${error?.details ?? ""}`.toLowerCase();

  return (
    combinedMessage.includes("patient_profiles.date_of_birth") ||
    combinedMessage.includes("patient_profiles.gender") ||
    combinedMessage.includes("patient_profiles.gender_self_describe") ||
    combinedMessage.includes("patient_profiles.phone_number") ||
    combinedMessage.includes("column date_of_birth does not exist") ||
    combinedMessage.includes("column gender does not exist") ||
    combinedMessage.includes("column gender_self_describe does not exist") ||
    combinedMessage.includes("column phone_number does not exist")
  );
}

function isMissingPatientProfilePhotoColumnError(
  error: {
    message?: string | null;
    details?: string | null;
  } | null,
): boolean {
  const combinedMessage =
    `${error?.message ?? ""} ${error?.details ?? ""}`.toLowerCase();

  return (
    combinedMessage.includes("patient_profiles.photo_path") ||
    combinedMessage.includes("column photo_path does not exist")
  );
}

async function getProfiles(
  userIds: string[],
): Promise<Map<string, ProfileRecord>> {
  const uniqueUserIds = [...new Set(userIds)];

  if (uniqueUserIds.length === 0) {
    return new Map();
  }

  const { data, error } = await withTimeout(
    (async () =>
      supabaseServer
        .from("profiles")
        .select("id, full_name")
        .in("id", uniqueUserIds))(),
    8000,
  );

  if (error) {
    throw new Error(error.message || "Failed to load profile records.");
  }

  return new Map(
    ((data ?? []) as ProfileRecord[]).map((entry) => [entry.id, entry]),
  );
}

async function getAuthUsers(
  userIds: string[],
): Promise<Map<string, AuthUserLookup>> {
  return getUserDirectoryEntries(userIds);
}

async function getPatientConsultationProfiles(
  userIds: string[],
): Promise<Map<string, PatientConsultationProfileRecord>> {
  const uniqueUserIds = [...new Set(userIds)];

  if (uniqueUserIds.length === 0) {
    return new Map();
  }

  if (patientProfilesSupportConsultationFields) {
    const selectColumns = patientProfilesSupportPhotoPath
      ? "user_id, photo_path, date_of_birth, gender, gender_self_describe, phone_number"
      : "user_id, date_of_birth, gender, gender_self_describe, phone_number";
    const { data, error } = await withTimeout(
      (async () =>
        supabaseServer
          .from("patient_profiles")
          .select(selectColumns)
          .in("user_id", uniqueUserIds))(),
      8000,
    );

    if (!error) {
      return new Map(
        (
          (data ?? []) as unknown as Array<
            Omit<PatientConsultationProfileRecord, "photo_path"> &
              Partial<Pick<PatientConsultationProfileRecord, "photo_path">>
          >
        ).map((entry) => [
          entry.user_id,
          {
            ...entry,
            photo_path: entry.photo_path ?? null,
          },
        ]),
      );
    }

    if (
      patientProfilesSupportPhotoPath &&
      isMissingPatientProfilePhotoColumnError(error)
    ) {
      patientProfilesSupportPhotoPath = false;
      return getPatientConsultationProfiles(uniqueUserIds);
    }

    if (!isMissingPatientConsultationProfileColumnError(error)) {
      throw new Error(
        error.message || "Failed to load patient consultation profiles.",
      );
    }

    patientProfilesSupportConsultationFields = false;
  }

  return new Map();
}

async function createPatientPhotoUrlById(
  consultationProfiles: Map<string, PatientConsultationProfileRecord>,
): Promise<Map<string, string>> {
  const entries = await Promise.all(
    [...consultationProfiles.entries()].map(async ([patientUserId, profile]) => {
      const photoUrl = await createPatientProfilePhotoSignedUrl(
        profile.photo_path,
      );

      return [patientUserId, photoUrl] as const;
    }),
  );

  return new Map(
    entries.filter((entry): entry is readonly [string, string] =>
      Boolean(entry[1]),
    ),
  );
}

function formatPrescriptionTextFromMedicationPayload(
  medications: unknown,
): string | null {
  if (!Array.isArray(medications)) {
    return null;
  }

  const rows = medications
    .map((entry) => {
      if (!entry || typeof entry !== "object") {
        return null;
      }

      const candidate = entry as Record<string, unknown>;
      const medicine =
        typeof candidate.medicine === "string" ? candidate.medicine.trim() : "";
      const dosage =
        typeof candidate.dosage === "string" ? candidate.dosage.trim() : "";
      const frequency =
        typeof candidate.frequency === "string"
          ? candidate.frequency.trim()
          : "";
      const duration =
        typeof candidate.duration === "string" ? candidate.duration.trim() : "";

      if (![medicine, dosage, frequency, duration].some(Boolean)) {
        return null;
      }

      return [medicine, dosage, frequency, duration].join(" | ");
    })
    .filter((row): row is string => Boolean(row));

  return rows.length > 0 ? rows.join("\n") : null;
}

function preferTrimmedValue(
  value: string | null | undefined,
  fallback: string | null | undefined,
): string | null {
  const trimmedValue = value?.trim();

  if (trimmedValue) {
    return trimmedValue;
  }

  return fallback?.trim() || null;
}

async function persistSentPrescriptionAsConsultationNote(params: {
  detail: DoctorConsultationDetail;
  doctorUserId: string;
  appointmentId: string;
  noteText?: string | null;
  presentingConcern?: string | null;
  clinicalObservations?: string | null;
  carePlan?: string | null;
  followUpAt?: string | null;
  medications: DoctorPrescriptionMedicationInput[];
}): Promise<ConsultationNoteRecord> {
  const existingNote = params.detail.note;
  const prescriptionText = formatPrescriptionTextFromMedicationPayload(
    params.medications,
  );

  const { data, error } = await withTimeout(
    (async () =>
      supabaseServer
        .from("doctor_consultation_notes")
        .upsert(
          {
            appointment_id: params.appointmentId,
            doctor_user_id: params.doctorUserId,
            patient_user_id: params.detail.appointment.patient_user_id,
            note_text: preferTrimmedValue(
              params.noteText,
              existingNote?.note_text,
            ),
            prescription_text: preferTrimmedValue(
              prescriptionText,
              existingNote?.prescription_text,
            ),
            follow_up_plan: existingNote?.follow_up_plan ?? null,
            presenting_concern: preferTrimmedValue(
              params.presentingConcern,
              existingNote?.presenting_concern,
            ),
            clinical_observations: preferTrimmedValue(
              params.clinicalObservations,
              existingNote?.clinical_observations,
            ),
            care_plan: preferTrimmedValue(
              params.carePlan,
              existingNote?.care_plan,
            ),
            follow_up_at:
              params.followUpAt ?? existingNote?.follow_up_at ?? null,
            appointment_outcome: existingNote?.appointment_outcome ?? null,
          },
          {
            onConflict: "appointment_id",
          },
        )
        .select(
          "id, appointment_id, doctor_user_id, patient_user_id, note_text, prescription_text, follow_up_plan, presenting_concern, clinical_observations, care_plan, follow_up_at, appointment_outcome, created_at, updated_at",
        )
        .single<ConsultationNoteRecord>())(),
    8000,
  );

  if (error || !data) {
    throw new Error(
      error.message || "Failed to save the prescription to consultation notes.",
    );
  }

  return data;
}

function getQueuedEmailNotificationIds(
  results: Array<{ recordId: string | null } | null | undefined>,
): string[] {
  return results.flatMap((result) =>
    result?.recordId ? [result.recordId] : [],
  );
}

async function dispatchQueuedEmailNotifications(params: {
  notificationIds: string[];
  warningMessage: string;
  metadata: Record<string, unknown>;
}): Promise<void> {
  if (params.notificationIds.length === 0) {
    return;
  }

  const dispatchResult = await dispatchEmailNotificationsByIds(
    params.notificationIds,
  );

  if (dispatchResult.failed > 0 || dispatchResult.suppressed > 0) {
    console.warn(params.warningMessage, {
      ...params.metadata,
      dispatchResult,
    });
  }
}

function getPrescriptionMedicationRowsFromNote(
  note: DoctorConsultationNote,
): DoctorPrescriptionMedicationInput[] {
  return parsePrescriptionMedicationRows(note.prescription_text).map((row) => ({
    medicine: row.medicine.trim(),
    dosage: row.dosage.trim(),
    frequency: row.frequency.trim(),
    duration: row.duration.trim(),
  }));
}

function hasPrescriptionPdfContent(note: DoctorConsultationNote): boolean {
  return Boolean(
    note.note_text?.trim() ||
      note.prescription_text?.trim() ||
      note.presenting_concern?.trim() ||
      note.clinical_observations?.trim() ||
      note.care_plan?.trim() ||
      note.follow_up_at,
  );
}

function toPrescriptionHistoryEntryFromNote(
  note: ConsultationNoteRecord,
  appointmentById: Map<string, { starts_at: string }>,
): PrescriptionHistoryEntry {
  return {
    id: note.id,
    appointment_id: note.appointment_id,
    starts_at: appointmentById.get(note.appointment_id)?.starts_at ?? null,
    prescription_text: note.prescription_text,
    presenting_concern: note.presenting_concern,
    clinical_observations: note.clinical_observations,
    care_plan: note.care_plan,
    additional_notes: note.note_text,
    follow_up_at: note.follow_up_at,
    updated_at: note.updated_at,
  };
}

async function getPrescriptionNotificationEvent(params: {
  patientUserId: string;
  appointmentId: string;
}): Promise<"created" | "updated"> {
  const priorPrescriptionEmails = await listPatientPrescriptionEmailHistory({
    patientUserId: params.patientUserId,
    appointmentIds: [params.appointmentId],
  });

  return priorPrescriptionEmails.some(
    (entry) => entry.appointment_id === params.appointmentId,
  )
    ? "updated"
    : "created";
}

function buildPrescriptionHistory(params: {
  appointmentById: Map<string, { starts_at: string }>;
  noteHistory: ConsultationNoteRecord[];
  prescriptionEmailHistory: PrescriptionHistoryEntry[];
  limit: number;
}): PrescriptionHistoryEntry[] {
  const historyByAppointmentId = new Map<string, PrescriptionHistoryEntry>();

  for (const note of params.noteHistory) {
    if (!note.prescription_text?.trim() && !note.care_plan?.trim()) {
      continue;
    }

    historyByAppointmentId.set(
      note.appointment_id,
      toPrescriptionHistoryEntryFromNote(note, params.appointmentById),
    );
  }

  for (const emailEntry of params.prescriptionEmailHistory) {
    if (historyByAppointmentId.has(emailEntry.appointment_id)) {
      continue;
    }

    historyByAppointmentId.set(emailEntry.appointment_id, emailEntry);
  }

  return [...historyByAppointmentId.values()]
    .sort(
      (left, right) =>
        getTimestampMs(right.updated_at) - getTimestampMs(left.updated_at),
    )
    .slice(0, params.limit);
}

async function queueCompletedConsultationPatientEmail(params: {
  detail: DoctorConsultationDetail;
  doctorName: string;
}): Promise<void> {
  const note = params.detail.note;

  if (!note) {
    return;
  }

  const patientEmail = params.detail.appointment.patient_email?.trim() || null;
  const medications = getPrescriptionMedicationRowsFromNote(note);
  const prescriptionEvent = await getPrescriptionNotificationEvent({
    patientUserId: params.detail.appointment.patient_user_id,
    appointmentId: params.detail.appointment.id,
  });
  const shouldSendPrescriptionPdf =
    Boolean(patientEmail) &&
    (hasPrescriptionPdfContent(note) || medications.length > 0);

  if (shouldSendPrescriptionPdf && patientEmail) {
    const result = await queuePatientPrescriptionPdfNotification({
      appointmentId: params.detail.appointment.id,
      patientUserId: params.detail.appointment.patient_user_id,
      patientEmail,
      patientName: params.detail.appointment.patient_name,
      doctorName: params.doctorName,
      prescriptionEvent,
      prescriptionUpdatedAt: note.updated_at,
      appointmentType: params.detail.appointment.appointment_type,
      startsAt: params.detail.appointment.starts_at,
      endsAt: params.detail.appointment.ends_at,
      consultationMode: params.detail.appointment.mode,
      locationLabel: params.detail.appointment.location_label,
      bookingNote: params.detail.appointment.booking_notes,
      presentingConcern: note.presenting_concern,
      clinicalObservations: note.clinical_observations,
      carePlan: note.care_plan,
      additionalNotes: note.note_text,
      followUpAt: note.follow_up_at,
      medications,
    });

    await dispatchQueuedEmailNotifications({
      notificationIds: getQueuedEmailNotificationIds([result]),
      warningMessage: "Completed consultation prescription email was not sent.",
      metadata: {
        appointmentId: params.detail.appointment.id,
        patientUserId: params.detail.appointment.patient_user_id,
      },
    });
    return;
  }

  if (!hasStructuredConsultationNoteContent(note)) {
    return;
  }

  const result = await queueConsultationNoteAvailableNotification({
    appointmentId: params.detail.appointment.id,
    patientUserId: params.detail.appointment.patient_user_id,
    patientName: params.detail.appointment.patient_name,
    patientEmail,
    doctorName: params.doctorName,
    startsAt: params.detail.appointment.starts_at,
    followUpPlan: note.follow_up_plan ?? null,
    noteUpdatedAt: note.updated_at,
  });

  await dispatchQueuedEmailNotifications({
    notificationIds: getQueuedEmailNotificationIds([result]),
    warningMessage: "Completed consultation note email was not sent.",
    metadata: {
      appointmentId: params.detail.appointment.id,
      patientUserId: params.detail.appointment.patient_user_id,
    },
  });
}

async function listPatientPrescriptionEmailHistory(params: {
  patientUserId: string;
  appointmentIds: string[];
}): Promise<
  Array<{
    id: string;
    appointment_id: string;
    starts_at: string | null;
    prescription_text: string | null;
    presenting_concern: string | null;
    clinical_observations: string | null;
    care_plan: string | null;
    additional_notes: string | null;
    follow_up_at: string | null;
    updated_at: string;
  }>
> {
  if (params.appointmentIds.length === 0) {
    return [];
  }

  const { data, error } = await withTimeout(
    (async () =>
      supabaseServer
        .from("email_notifications")
        .select(
          "id, payload, sent_at, created_at, queue_status, delivery_status",
        )
        .eq("recipient_user_id", params.patientUserId)
        .eq("recipient_role", "patient")
        .eq("template_key", "patient_prescription_pdf")
        .order("created_at", { ascending: false }))(),
    8000,
  );

  if (error) {
    if (isMissingNamedTableError(error, "email_notifications")) {
      return [];
    }

    throw new Error(
      error.message || "Failed to load prescription email history.",
    );
  }

  const appointmentIds = new Set(params.appointmentIds);

  return ((data ?? []) as PrescriptionEmailNotificationRecord[])
    .filter((entry) => {
      if (
        entry.queue_status === "failed" ||
        entry.queue_status === "cancelled"
      ) {
        return false;
      }

      const payloadAppointmentId =
        typeof entry.payload.appointment_id === "string"
          ? entry.payload.appointment_id
          : null;

      return Boolean(
        payloadAppointmentId && appointmentIds.has(payloadAppointmentId),
      );
    })
    .map((entry) => {
      const payloadAppointmentId =
        typeof entry.payload.appointment_id === "string"
          ? entry.payload.appointment_id
          : "";
      const startsAt =
        typeof entry.payload.starts_at === "string"
          ? entry.payload.starts_at
          : null;
      const carePlan =
        typeof entry.payload.care_plan === "string"
          ? entry.payload.care_plan.trim() || null
          : null;
      const presentingConcern =
        typeof entry.payload.presenting_concern === "string"
          ? entry.payload.presenting_concern.trim() || null
          : null;
      const clinicalObservations =
        typeof entry.payload.clinical_observations === "string"
          ? entry.payload.clinical_observations.trim() || null
          : null;
      const additionalNotes =
        typeof entry.payload.additional_notes === "string"
          ? entry.payload.additional_notes.trim() || null
          : null;
      const followUpAt =
        typeof entry.payload.follow_up_at === "string"
          ? entry.payload.follow_up_at
          : null;

      return {
        id: entry.id,
        appointment_id: payloadAppointmentId,
        starts_at: startsAt,
        prescription_text: formatPrescriptionTextFromMedicationPayload(
          entry.payload.medications,
        ),
        presenting_concern: presentingConcern,
        clinical_observations: clinicalObservations,
        care_plan: carePlan,
        additional_notes: additionalNotes,
        follow_up_at: followUpAt,
        updated_at: entry.sent_at ?? entry.created_at,
      };
    })
    .filter(
      (entry) => entry.prescription_text?.trim() || entry.care_plan?.trim(),
    );
}

function getAppointmentDurationMinutes(
  startsAt: string,
  endsAt: string | null | undefined,
): number | null {
  const start = getTimestampMs(startsAt);
  const end = getTimestampMs(endsAt);

  if (start <= 0 || end <= start) {
    return null;
  }

  return Math.round((end - start) / 60000);
}

function buildScheduleAppointment(params: {
  appointment: RawDoctorAppointmentRecord;
  patientName: string;
  patientPhotoUrl: string | null;
  appointmentType: string;
  paymentStatus?: AppointmentPaymentStatus | null;
}): DoctorDashboardScheduleAppointment {
  return {
    id: params.appointment.id,
    patient_user_id: params.appointment.patient_user_id,
    patient_name: params.patientName,
    patient_photo_url: params.patientPhotoUrl,
    starts_at: params.appointment.starts_at,
    ends_at: params.appointment.ends_at,
    duration_minutes: getAppointmentDurationMinutes(
      params.appointment.starts_at,
      params.appointment.ends_at,
    ),
    status: params.appointment.status,
    can_reschedule: canDoctorRescheduleAppointment(params.appointment),
    consultation_mode: params.appointment.mode,
    appointment_type: params.appointmentType,
    payment_badge: getDoctorPaymentBadge(params.paymentStatus ?? null),
    href: `/doctor/consultations/${params.appointment.id}`,
  };
}

function getDoctorPaymentBadge(
  paymentStatus: AppointmentPaymentStatus | null,
): DoctorAppointmentPaymentBadge | null {
  switch (paymentStatus) {
    case "captured":
      return {
        label: "Paid",
        tone: "success",
      };
    case "checkout_verified":
    case "order_created":
      return {
        label: "Payment pending",
        tone: "pending",
      };
    case "failed":
      return {
        label: "Payment failed",
        tone: "danger",
      };
    case "expired":
      return {
        label: "Payment expired",
        tone: "danger",
      };
    default:
      return null;
  }
}

function deriveDashboardAppointmentType(params: {
  appointmentHistoryCount: number;
  careStatus: DoctorCareStatus;
  dueFollowUpCount: number;
  latestChatEscalation: boolean;
}): string {
  if (params.latestChatEscalation || params.careStatus === "high_attention") {
    return "Urgent";
  }

  if (
    params.careStatus === "new_patient" ||
    params.appointmentHistoryCount <= 1
  ) {
    return "New patient";
  }

  if (
    params.dueFollowUpCount > 0 ||
    params.careStatus === "awaiting_response" ||
    params.careStatus === "ongoing_care"
  ) {
    return "Follow-up";
  }

  return "Consultation";
}

function isSameLocalDay(
  value: string | null | undefined,
  reference = new Date(),
): boolean {
  if (!value) {
    return false;
  }

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return false;
  }

  return (
    date.getFullYear() === reference.getFullYear() &&
    date.getMonth() === reference.getMonth() &&
    date.getDate() === reference.getDate()
  );
}

function isCurrentOrUpcomingAppointment(appointment: {
  starts_at: string;
  ends_at: string | null;
}): boolean {
  const startsAt = getTimestampMs(appointment.starts_at);
  const endsAt = getTimestampMs(appointment.ends_at);

  if (endsAt > 0) {
    return endsAt >= Date.now();
  }

  return startsAt >= Date.now();
}

function canDoctorRescheduleAppointment(appointment: {
  starts_at: string;
  status: string;
}): boolean {
  return (
    (appointment.status === "requested" ||
      appointment.status === "confirmed") &&
    getTimestampMs(appointment.starts_at) > Date.now()
  );
}

function isAllowedDoctorAppointmentStatusTransition(params: {
  currentStatus: string;
  nextStatus: string;
}): boolean {
  if (params.currentStatus === params.nextStatus) {
    return true;
  }

  switch (params.currentStatus) {
    case "requested":
      return (
        params.nextStatus === "confirmed" || params.nextStatus === "cancelled"
      );
    case "confirmed":
      return (
        params.nextStatus === "completed" ||
        params.nextStatus === "cancelled" ||
        params.nextStatus === "no_show"
      );
    case "completed":
    case "cancelled":
    case "no_show":
    case "payment_pending":
    case "payment_failed":
    case "payment_expired":
    default:
      return false;
  }
}

function assertValidDoctorAppointmentStatusTransition(params: {
  currentStatus: string;
  nextStatus: string;
}): void {
  if (isAllowedDoctorAppointmentStatusTransition(params)) {
    return;
  }

  throw new DoctorAppointmentTransitionError(
    `Appointment status can't change from ${params.currentStatus.replace(/_/g, " ")} to ${params.nextStatus.replace(/_/g, " ")}.`,
  );
}

function hasStructuredConsultationNoteContent(
  note: DoctorConsultationNote | ConsultationNoteRecord | null | undefined,
): boolean {
  return Boolean(
    note &&
    (note.note_text?.trim() ||
      note.prescription_text?.trim() ||
      note.follow_up_plan?.trim() ||
      note.presenting_concern?.trim() ||
      note.clinical_observations?.trim() ||
      note.care_plan?.trim() ||
      note.follow_up_at ||
      note.appointment_outcome),
  );
}

function isMissingNamedTableError(error: unknown, tableName: string): boolean {
  return (
    error instanceof Error &&
    error.message.includes(`Could not find the table 'public.${tableName}'`)
  );
}

function buildAssignedPatientRecords(params: {
  patientIds: string[];
  latestAppointmentByPatient: Map<string, RawDoctorAppointmentRecord>;
  profiles: Map<string, ProfileRecord>;
  authUsers: Map<string, AuthUserLookup>;
  consultationProfiles: Map<string, PatientConsultationProfileRecord>;
  patientPhotoUrlById: Map<string, string>;
  workflow: {
    assessmentsByPatient: Map<string, PatientAssessmentContext>;
    chatsByPatient: Map<string, PatientChatContext>;
    careStatusesByPatient: Map<string, CareStatusRecord>;
    followUpTasksByPatient: Map<string, FollowUpTaskRecord[]>;
    latestNoteUpdatedAtByPatient: Map<string, string>;
  };
}): DoctorAssignedPatient[] {
  return params.patientIds.map((patientUserId) => {
    const latestAppointment =
      params.latestAppointmentByPatient.get(patientUserId);
    const profile = params.profiles.get(patientUserId);
    const authUser = params.authUsers.get(patientUserId);
    const consultationProfile = params.consultationProfiles.get(patientUserId);
    const assessment = params.workflow.assessmentsByPatient.get(patientUserId);
    const chat = params.workflow.chatsByPatient.get(patientUserId);
    const careStatus = params.workflow.careStatusesByPatient.get(patientUserId);
    const followUpTasks =
      params.workflow.followUpTasksByPatient.get(patientUserId) ?? [];
    const latestNoteUpdatedAt =
      params.workflow.latestNoteUpdatedAtByPatient.get(patientUserId) ?? null;

    if (!latestAppointment) {
      throw new Error("Missing appointment while building assigned patients.");
    }

    const openFollowUpCount = followUpTasks.filter(
      (task) => task.status === "open",
    ).length;
    const dueFollowUpCount = followUpTasks.filter(
      (task) =>
        task.status === "open" && getTimestampMs(task.due_at) <= Date.now(),
    ).length;
    const lastContactAt = pickLatestTimestamp([
      latestAppointment.starts_at,
      assessment?.latest_timestamp ?? null,
      chat?.last_chat_activity_at ?? null,
      latestNoteUpdatedAt,
      followUpTasks[0]?.updated_at ?? null,
    ]);
    const doctorBrief = buildDoctorBrief({
      assessment,
      chat,
      careStatus,
      followUpTasks,
    });

    return {
      patient_user_id: patientUserId,
      patient_name:
        authUser?.full_name?.trim() ||
        profile?.full_name?.trim() ||
        "SheHealy patient",
      patient_photo_url: params.patientPhotoUrlById.get(patientUserId) ?? null,
      patient_email: authUser?.email ?? null,
      patient_age: computeAgeFromDateOfBirth(
        consultationProfile?.date_of_birth ?? null,
      ),
      patient_gender: formatPatientGenderLabel(
        consultationProfile?.gender,
        consultationProfile?.gender_self_describe,
      ),
      patient_phone_number: consultationProfile?.phone_number?.trim() || null,
      latest_appointment: {
        id: latestAppointment.id,
        starts_at: latestAppointment.starts_at,
        status: latestAppointment.status,
        mode: latestAppointment.mode,
      },
      latest_assessment_summary: assessment?.latest_summary ?? null,
      latest_assessment_at: assessment?.latest_timestamp ?? null,
      latest_chat_severity: chat?.latest_chat_severity ?? null,
      latest_chat_escalation: chat?.latest_chat_escalation ?? false,
      care_status: careStatus?.care_status ?? "new_patient",
      care_status_note: careStatus?.notes ?? null,
      last_reviewed_at: careStatus?.last_reviewed_at ?? null,
      next_review_due_at: careStatus?.next_review_due_at ?? null,
      open_follow_up_count: openFollowUpCount,
      due_follow_up_count: dueFollowUpCount,
      last_contact_at: lastContactAt,
      doctor_brief: doctorBrief,
    };
  });
}

function getAssessmentTimelineTimestamp(
  session: AssessmentSessionLookup,
): string | null {
  return session.completed_at ?? session.last_activity_at ?? null;
}

async function listAssessmentSessionsByPatientIds(
  patientUserIds: string[],
): Promise<AssessmentSessionLookup[]> {
  if (patientUserIds.length === 0) {
    return [];
  }

  const { data, error } = await withTimeout(
    (async () =>
      supabaseServer
        .from("assessment_sessions")
        .select("id, patient_user_id, completed_at, last_activity_at")
        .in("patient_user_id", patientUserIds)
        .order("completed_at", { ascending: false, nullsFirst: false })
        .order("last_activity_at", { ascending: false, nullsFirst: false }))(),
    8000,
  );

  if (error) {
    throw new Error(error.message || "Failed to load assessment sessions.");
  }

  return (data ?? []) as AssessmentSessionLookup[];
}

async function listAssessmentAnswersBySessionIds(
  sessionIds: string[],
): Promise<Map<string, AssessmentAnswerLookup[]>> {
  if (sessionIds.length === 0) {
    return new Map();
  }

  const { data, error } = await withTimeout(
    (async () =>
      supabaseServer
        .from("assessment_answers")
        .select("assessment_session_id, response_value, answered_at")
        .in("assessment_session_id", sessionIds)
        .order("answered_at", { ascending: true }))(),
    8000,
  );

  if (error) {
    throw new Error(error.message || "Failed to load assessment answers.");
  }

  const answersBySessionId = new Map<string, AssessmentAnswerLookup[]>();

  for (const answer of (data ?? []) as AssessmentAnswerLookup[]) {
    const current = answersBySessionId.get(answer.assessment_session_id) ?? [];
    current.push(answer);
    answersBySessionId.set(answer.assessment_session_id, current);
  }

  return answersBySessionId;
}

async function getAssessmentContextByPatientIds(
  patientUserIds: string[],
): Promise<Map<string, PatientAssessmentContext>> {
  if (patientUserIds.length === 0) {
    return new Map();
  }

  const sessions = await listAssessmentSessionsByPatientIds(patientUserIds);
  const topSessionsByPatient = new Map<string, AssessmentSessionLookup[]>();

  for (const session of sessions) {
    const current = topSessionsByPatient.get(session.patient_user_id) ?? [];

    if (current.length >= 2) {
      continue;
    }

    current.push(session);
    topSessionsByPatient.set(session.patient_user_id, current);
  }

  const selectedSessions = [...topSessionsByPatient.values()].flat();
  const answersBySessionId = await listAssessmentAnswersBySessionIds(
    selectedSessions.map((entry) => entry.id),
  );
  const context = new Map<string, PatientAssessmentContext>();

  for (const patientUserId of patientUserIds) {
    const sessionsForPatient = topSessionsByPatient.get(patientUserId) ?? [];
    const latestSession = sessionsForPatient[0];
    const previousSession = sessionsForPatient[1];
    const latestAnswers = latestSession
      ? (answersBySessionId.get(latestSession.id) ?? [])
      : [];
    const previousAnswers = previousSession
      ? (answersBySessionId.get(previousSession.id) ?? [])
      : [];

    context.set(patientUserId, {
      latest_summary:
        latestAnswers.length > 0
          ? buildAssessmentSummary(latestAnswers, { audience: "doctor" })
          : null,
      latest_timestamp: latestSession
        ? getAssessmentTimelineTimestamp(latestSession)
        : null,
      latest_signals:
        latestAnswers.length > 0
          ? extractAssessmentSignals(latestAnswers)
          : null,
      previous_signals:
        previousAnswers.length > 0
          ? extractAssessmentSignals(previousAnswers)
          : null,
    });
  }

  return context;
}

async function listChatSessionsByPatientIds(
  patientUserIds: string[],
): Promise<ChatSessionLookup[]> {
  if (patientUserIds.length === 0) {
    return [];
  }

  const { data, error } = await withTimeout(
    (async () =>
      supabaseServer
        .from("ai_chat_sessions")
        .select(
          "id, patient_user_id, created_at, last_message_at, context_summary",
        )
        .in("patient_user_id", patientUserIds)
        .order("last_message_at", { ascending: false, nullsFirst: false })
        .order("created_at", { ascending: false }))(),
    8000,
  );

  if (error) {
    throw new Error(error.message || "Failed to load patient chat sessions.");
  }

  return (data ?? []) as ChatSessionLookup[];
}

async function listChatMessagesBySessionIds(
  chatSessionIds: string[],
): Promise<Map<string, ChatMessageLookup>> {
  if (chatSessionIds.length === 0) {
    return new Map();
  }

  const { data, error } = await withTimeout(
    (async () =>
      supabaseServer
        .from("ai_chat_messages")
        .select(
          "chat_session_id, sender_role, content, created_at, risk_level, escalation_recommended",
        )
        .in("chat_session_id", chatSessionIds)
        .eq("sender_role", "assistant")
        .order("created_at", { ascending: false }))(),
    8000,
  );

  if (error) {
    throw new Error(error.message || "Failed to load patient chat messages.");
  }

  const latestAssistantMessageByChat = new Map<string, ChatMessageLookup>();

  for (const message of (data ?? []) as ChatMessageLookup[]) {
    if (!latestAssistantMessageByChat.has(message.chat_session_id)) {
      latestAssistantMessageByChat.set(message.chat_session_id, message);
    }
  }

  return latestAssistantMessageByChat;
}

async function getLatestChatContextByPatientIds(
  patientUserIds: string[],
): Promise<Map<string, PatientChatContext>> {
  if (patientUserIds.length === 0) {
    return new Map();
  }

  const chatSessions = await listChatSessionsByPatientIds(patientUserIds);
  const latestChatByPatient = new Map<string, ChatSessionLookup>();

  for (const session of chatSessions) {
    if (!latestChatByPatient.has(session.patient_user_id)) {
      latestChatByPatient.set(session.patient_user_id, session);
    }
  }

  const latestAssistantMessageByChat = await listChatMessagesBySessionIds(
    [...latestChatByPatient.values()].map((entry) => entry.id),
  );
  const chatContextByPatient = new Map<string, PatientChatContext>();

  for (const patientUserId of patientUserIds) {
    const latestChat = latestChatByPatient.get(patientUserId);
    const latestAssistantMessage = latestChat
      ? latestAssistantMessageByChat.get(latestChat.id)
      : null;

    chatContextByPatient.set(patientUserId, {
      preview: truncateText(
        latestAssistantMessage?.content ?? latestChat?.context_summary ?? null,
        140,
      ),
      latest_chat_severity: latestAssistantMessage?.risk_level ?? null,
      latest_chat_escalation: Boolean(
        latestAssistantMessage?.escalation_recommended,
      ),
      last_chat_activity_at:
        latestChat?.last_message_at ?? latestChat?.created_at ?? null,
    });
  }

  return chatContextByPatient;
}

async function listCareStatusesByPatientIds(
  doctorUserId: string,
  patientUserIds: string[],
): Promise<Map<string, CareStatusRecord>> {
  if (patientUserIds.length === 0) {
    return new Map();
  }

  const { data, error } = await withTimeout(
    (async () =>
      supabaseServer
        .from("doctor_patient_care_statuses")
        .select(
          "patient_user_id, latest_appointment_id, care_status, notes, last_reviewed_at, next_review_due_at",
        )
        .eq("doctor_user_id", doctorUserId)
        .in("patient_user_id", patientUserIds))(),
    8000,
  );

  if (error) {
    if (isMissingNamedTableError(error, "doctor_patient_care_statuses")) {
      return new Map();
    }

    throw new Error(error.message || "Failed to load patient care statuses.");
  }

  return new Map(
    ((data ?? []) as CareStatusRecord[]).map((entry) => [
      entry.patient_user_id,
      entry,
    ]),
  );
}

async function listFollowUpTasksByPatientIds(
  doctorUserId: string,
  patientUserIds: string[],
): Promise<Map<string, FollowUpTaskRecord[]>> {
  if (patientUserIds.length === 0) {
    return new Map();
  }

  const { data, error } = await withTimeout(
    (async () =>
      supabaseServer
        .from("doctor_follow_up_tasks")
        .select(
          "id, patient_user_id, appointment_id, task_type, title, notes, due_at, status, completed_at, created_at, updated_at",
        )
        .eq("doctor_user_id", doctorUserId)
        .in("patient_user_id", patientUserIds)
        .order("due_at", { ascending: true }))(),
    8000,
  );

  if (error) {
    if (isMissingNamedTableError(error, "doctor_follow_up_tasks")) {
      return new Map();
    }

    throw new Error(error.message || "Failed to load follow-up tasks.");
  }

  const tasksByPatient = new Map<string, FollowUpTaskRecord[]>();

  for (const task of (data ?? []) as FollowUpTaskRecord[]) {
    const current = tasksByPatient.get(task.patient_user_id) ?? [];
    current.push(task);
    tasksByPatient.set(task.patient_user_id, current);
  }

  return tasksByPatient;
}

async function listDoctorNotificationFollowUpTasksByPatientIds(
  doctorUserId: string,
  patientUserIds: string[],
): Promise<Map<string, FollowUpTaskRecord[]>> {
  if (patientUserIds.length === 0) {
    return new Map();
  }

  const nowIso = new Date().toISOString();
  const { data, error } = await withTimeout(
    (async () =>
      supabaseServer
        .from("doctor_follow_up_tasks")
        .select(
          "id, patient_user_id, appointment_id, task_type, title, notes, due_at, status, completed_at, created_at, updated_at",
        )
        .eq("doctor_user_id", doctorUserId)
        .eq("status", "open")
        .lte("due_at", nowIso)
        .in("patient_user_id", patientUserIds)
        .order("due_at", { ascending: true }))(),
    8000,
  );

  if (error) {
    if (isMissingNamedTableError(error, "doctor_follow_up_tasks")) {
      return new Map();
    }

    throw new Error(error.message || "Failed to load follow-up tasks.");
  }

  const tasksByPatient = new Map<string, FollowUpTaskRecord[]>();

  for (const task of (data ?? []) as FollowUpTaskRecord[]) {
    const current = tasksByPatient.get(task.patient_user_id) ?? [];
    current.push(task);
    tasksByPatient.set(task.patient_user_id, current);
  }

  return tasksByPatient;
}

async function listConsultationNotesByPatientIds(
  doctorUserId: string,
  patientUserIds: string[],
): Promise<Map<string, ConsultationNoteRecord[]>> {
  if (patientUserIds.length === 0) {
    return new Map();
  }

  const { data, error } = await withTimeout(
    (async () =>
      supabaseServer
        .from("doctor_consultation_notes")
        .select(
          "id, appointment_id, doctor_user_id, patient_user_id, note_text, prescription_text, follow_up_plan, presenting_concern, clinical_observations, care_plan, follow_up_at, appointment_outcome, created_at, updated_at",
        )
        .eq("doctor_user_id", doctorUserId)
        .in("patient_user_id", patientUserIds)
        .order("updated_at", { ascending: false }))(),
    8000,
  );

  if (error) {
    if (isMissingNamedTableError(error, "doctor_consultation_notes")) {
      return new Map();
    }

    throw new Error(error.message || "Failed to load consultation notes.");
  }

  const notesByPatient = new Map<string, ConsultationNoteRecord[]>();

  for (const note of (data ?? []) as ConsultationNoteRecord[]) {
    const current = notesByPatient.get(note.patient_user_id) ?? [];
    current.push(note);
    notesByPatient.set(note.patient_user_id, current);
  }

  return notesByPatient;
}

async function listLatestConsultationNoteTimestampByPatientIds(
  doctorUserId: string,
  patientUserIds: string[],
): Promise<Map<string, string>> {
  if (patientUserIds.length === 0) {
    return new Map();
  }

  const { data, error } = await withTimeout(
    (async () =>
      supabaseServer
        .from("doctor_consultation_notes")
        .select("patient_user_id, updated_at")
        .eq("doctor_user_id", doctorUserId)
        .in("patient_user_id", patientUserIds)
        .order("updated_at", { ascending: false }))(),
    8000,
  );

  if (error) {
    if (isMissingNamedTableError(error, "doctor_consultation_notes")) {
      return new Map();
    }

    throw new Error(error.message || "Failed to load consultation notes.");
  }

  const latestTimestampByPatient = new Map<string, string>();

  for (const note of (data ?? []) as Array<{
    patient_user_id: string;
    updated_at: string;
  }>) {
    if (!latestTimestampByPatient.has(note.patient_user_id)) {
      latestTimestampByPatient.set(note.patient_user_id, note.updated_at);
    }
  }

  return latestTimestampByPatient;
}

async function listConsultationNotesByAppointmentIds(
  doctorUserId: string,
  appointmentIds: string[],
): Promise<Map<string, ConsultationNoteRecord>> {
  if (appointmentIds.length === 0) {
    return new Map();
  }

  const { data, error } = await withTimeout(
    (async () =>
      supabaseServer
        .from("doctor_consultation_notes")
        .select(
          "id, appointment_id, doctor_user_id, patient_user_id, note_text, prescription_text, follow_up_plan, presenting_concern, clinical_observations, care_plan, follow_up_at, appointment_outcome, created_at, updated_at",
        )
        .eq("doctor_user_id", doctorUserId)
        .in("appointment_id", appointmentIds)
        .order("updated_at", { ascending: false }))(),
    8000,
  );

  if (error) {
    if (isMissingNamedTableError(error, "doctor_consultation_notes")) {
      return new Map();
    }

    throw new Error(error.message || "Failed to load consultation notes.");
  }

  const notesByAppointment = new Map<string, ConsultationNoteRecord>();

  for (const note of (data ?? []) as ConsultationNoteRecord[]) {
    if (!notesByAppointment.has(note.appointment_id)) {
      notesByAppointment.set(note.appointment_id, note);
    }
  }

  return notesByAppointment;
}

export async function listDoctorAvailabilitySlots(
  doctorUserId: string,
): Promise<DoctorAvailabilitySlot[]> {
  const [expiredPaymentHolds] = await Promise.all([
    expirePendingPaymentHolds(),
    ensureRecurringAvailabilitySlots([doctorUserId]),
  ]);

  if (expiredPaymentHolds.releasedDoctorUserIds.length > 0) {
    invalidateDoctorDirectoryCache();
  }

  const { data, error } = await withTimeout(
    (async () =>
      supabaseServer
        .from("doctor_availability_slots")
        .select(
          "id, doctor_user_id, starts_at, ends_at, mode, status, location_label, meeting_provider",
        )
        .eq("doctor_user_id", doctorUserId)
        .order("starts_at", { ascending: true }))(),
    8000,
  );

  if (error) {
    throw new Error(error.message || "Failed to load availability slots.");
  }

  const { slots: normalizedSlots } = await normalizeLegacyAvailableSlots(
    (data ?? []) as RawSlotRecord[],
  );

  return normalizedSlots.map<DoctorAvailabilitySlot>((slot) => ({
    id: slot.id,
    starts_at: slot.starts_at,
    ends_at: slot.ends_at,
    mode: slot.mode,
    status:
      slot.status === "available" ||
      slot.status === "blocked" ||
      slot.status === "booked" ||
      slot.status === "cancelled"
        ? slot.status
        : "available",
    location_label: slot.location_label,
    meeting_provider: slot.meeting_provider,
  }));
}

export async function getDoctorRecurringAvailabilityRule(
  doctorUserId: string,
): Promise<DoctorRecurringAvailabilityRule | null> {
  return loadDoctorRecurringAvailabilityRule(doctorUserId);
}

export async function getDoctorAvailabilityPageData(doctorUserId: string): Promise<{
  slots: DoctorAvailabilitySlot[];
  recurring_rule: DoctorRecurringAvailabilityRule | null;
}> {
  const cached = unstable_cache(
    async () => {
      const [slots, recurringRule] = await Promise.all([
        listDoctorAvailabilitySlots(doctorUserId),
        getDoctorRecurringAvailabilityRule(doctorUserId),
      ]);

      return {
        slots,
        recurring_rule: recurringRule,
      };
    },
    ["doctor-availability-v1", doctorUserId],
    {
      revalidate: DOCTOR_WORKSPACE_REVALIDATE_SECONDS,
      tags: [getDoctorWorkspaceTag(doctorUserId)],
    },
  );

  return cached();
}

export async function saveDoctorRecurringAvailabilityRule(params: {
  doctorUserId: string;
  weekdays: number[];
  startTime: string;
  endTime: string;
  mode: DoctorConsultationMode;
  locationLabel?: string | null;
  meetingProvider?: string | null;
  timeZone?: string | null;
  isActive?: boolean;
}): Promise<DoctorRecurringAvailabilityRule> {
  const rule = await upsertDoctorRecurringAvailabilityRule(params);

  invalidateDoctorDirectoryCache();
  invalidateDoctorWorkspaceCache(params.doctorUserId);
  return rule;
}

export async function createDoctorAvailabilitySlot(params: {
  doctorUserId: string;
  startsAt: string;
  endsAt: string;
  mode: DoctorConsultationMode;
  status?: "available" | "blocked";
  locationLabel?: string | null;
  meetingProvider?: string | null;
}): Promise<DoctorAvailabilitySlot> {
  const { data: overlappingSlots, error: overlapError } = await withTimeout(
    (async () =>
      supabaseServer
        .from("doctor_availability_slots")
        .select("id, status")
        .eq("doctor_user_id", params.doctorUserId)
        .lt("starts_at", params.endsAt)
        .gt("ends_at", params.startsAt))(),
    8000,
  );

  if (overlapError) {
    throw new Error(
      overlapError.message || "Failed to validate overlapping slots.",
    );
  }

  const bookedOverlap = (
    (overlappingSlots ?? []) as Array<{ id: string; status: string | null }>
  ).find((slot) => slot.status === "booked");

  if (bookedOverlap) {
    throw new Error(
      "This time overlaps with a booked consultation and cannot be replaced.",
    );
  }

  const overlappingSlotIds = (
    (overlappingSlots ?? []) as Array<{ id: string; status: string | null }>
  ).map((slot) => slot.id);

  if (overlappingSlotIds.length > 0) {
    const { error: deleteError } = await withTimeout(
      (async () =>
        supabaseServer
          .from("doctor_availability_slots")
          .delete()
          .in("id", overlappingSlotIds)
          .eq("doctor_user_id", params.doctorUserId))(),
      8000,
    );

    if (deleteError) {
      throw new Error(
        deleteError.message || "Failed to replace overlapping slots.",
      );
    }
  }

  const { data, error } = await withTimeout(
    (async () =>
      supabaseServer
        .from("doctor_availability_slots")
        .insert({
          doctor_user_id: params.doctorUserId,
          starts_at: params.startsAt,
          ends_at: params.endsAt,
          mode: params.mode,
          status: params.status ?? "available",
          location_label: params.locationLabel?.trim() || "Online",
          meeting_provider: params.meetingProvider?.trim() || null,
          metadata: {},
        })
        .select(
          "id, starts_at, ends_at, mode, status, location_label, meeting_provider",
        )
        .single<RawSlotRecord>())(),
    8000,
  );

  if (error) {
    if (error.code === "23P01") {
      throw new Error(
        "This time overlaps with an existing availability or blocked period that could not be replaced.",
      );
    }

    throw new Error(error.message || "Failed to create the availability slot.");
  }

  invalidateDoctorDirectoryCache();
  invalidateDoctorWorkspaceCache(params.doctorUserId);
  return data;
}

export async function updateDoctorAvailabilitySlot(params: {
  doctorUserId: string;
  slotId: string;
  status: "available" | "blocked" | "cancelled";
}): Promise<DoctorAvailabilitySlot> {
  const { data, error } = await withTimeout(
    (async () =>
      supabaseServer
        .from("doctor_availability_slots")
        .update({ status: params.status })
        .eq("id", params.slotId)
        .eq("doctor_user_id", params.doctorUserId)
        .select(
          "id, starts_at, ends_at, mode, status, location_label, meeting_provider",
        )
        .single<RawSlotRecord>())(),
    8000,
  );

  if (error) {
    if (error.code === "23P01") {
      throw new Error(
        "This update would overlap with an existing availability or blocked period.",
      );
    }

    throw new Error(error.message || "Failed to update the slot.");
  }

  invalidateDoctorDirectoryCache();
  invalidateDoctorWorkspaceCache(params.doctorUserId);
  return data;
}

async function listDoctorAppointmentsRaw(
  doctorUserId: string,
): Promise<RawDoctorAppointmentRecord[]> {
  await normalizeOverdueAppointmentsStatus({ doctorUserId });

  const { data, error } = await withTimeout(
    (async () =>
      supabaseServer
        .from("appointments")
        .select(
          "id, patient_user_id, starts_at, ends_at, mode, status, booking_notes",
        )
        .eq("doctor_user_id", doctorUserId)
        .order("starts_at", { ascending: false }))(),
    8000,
  );

  if (error) {
    throw new Error(error.message || "Failed to load doctor consultations.");
  }

  return (data ?? []) as RawDoctorAppointmentRecord[];
}

async function listDoctorAppointmentsByPatient(params: {
  doctorUserId: string;
  patientUserId: string;
}): Promise<RawDoctorAppointmentRecord[]> {
  await normalizeOverdueAppointmentsStatus({
    doctorUserId: params.doctorUserId,
    patientUserId: params.patientUserId,
  });

  const { data, error } = await withTimeout(
    (async () =>
      supabaseServer
        .from("appointments")
        .select(
          "id, patient_user_id, starts_at, ends_at, mode, status, booking_notes",
        )
        .eq("doctor_user_id", params.doctorUserId)
        .eq("patient_user_id", params.patientUserId)
        .order("starts_at", { ascending: false }))(),
    8000,
  );

  if (error) {
    throw new Error(
      error.message || "Failed to load patient consultation history.",
    );
  }

  return (data ?? []) as RawDoctorAppointmentRecord[];
}

async function listDoctorNotificationAppointments(
  doctorUserId: string,
  limit: number,
): Promise<RawDoctorNotificationAppointmentRecord[]> {
  const { data, error } = await withTimeout(
    (async () =>
      supabaseServer
        .from("appointments")
        .select(
          "id, patient_user_id, starts_at, ends_at, mode, status, booking_notes, created_at, updated_at",
        )
        .eq("doctor_user_id", doctorUserId)
        .order("updated_at", { ascending: false })
        .limit(limit))(),
    8000,
  );

  if (error) {
    throw new Error(error.message || "Failed to load doctor notifications.");
  }

  return (data ?? []) as RawDoctorNotificationAppointmentRecord[];
}

function toNotificationAppointmentRecord(
  appointment: RawDoctorNotificationAppointmentRecord,
): RawDoctorNotificationAppointmentRecord {
  const appointmentCutoffMs = getTimestampMs(
    appointment.ends_at ?? appointment.starts_at,
  );
  const appointmentHasPassed =
    appointmentCutoffMs > 0 && appointmentCutoffMs <= Date.now();

  if (
    appointmentHasPassed &&
    (appointment.status === "requested" || appointment.status === "confirmed")
  ) {
    return {
      ...appointment,
      status: "no_show",
      updated_at: appointment.ends_at ?? appointment.starts_at,
    };
  }

  return appointment;
}

function toFollowUpTask(task: FollowUpTaskRecord): DoctorFollowUpTask {
  return {
    id: task.id,
    appointment_id: task.appointment_id,
    task_type: task.task_type,
    title: task.title,
    notes: task.notes,
    due_at: task.due_at,
    status: task.status,
    completed_at: task.completed_at,
    created_at: task.created_at,
    updated_at: task.updated_at,
  };
}

function toCareStatusDetail(
  record: CareStatusRecord | undefined,
): DoctorPatientCareStatusDetail | null {
  if (!record) {
    return null;
  }

  return {
    status: record.care_status,
    notes: record.notes,
    last_reviewed_at: record.last_reviewed_at,
    next_review_due_at: record.next_review_due_at,
  };
}

async function getDoctorPatientWorkflowBundle(params: {
  doctorUserId: string;
  patientUserIds: string[];
}): Promise<{
  assessmentsByPatient: Map<string, PatientAssessmentContext>;
  chatsByPatient: Map<string, PatientChatContext>;
  careStatusesByPatient: Map<string, CareStatusRecord>;
  followUpTasksByPatient: Map<string, FollowUpTaskRecord[]>;
  notesByPatient: Map<string, ConsultationNoteRecord[]>;
}> {
  const uniquePatientIds = [...new Set(params.patientUserIds)];

  if (uniquePatientIds.length === 0) {
    return {
      assessmentsByPatient: new Map(),
      chatsByPatient: new Map(),
      careStatusesByPatient: new Map(),
      followUpTasksByPatient: new Map(),
      notesByPatient: new Map(),
    };
  }

  const [
    assessmentsByPatient,
    chatsByPatient,
    careStatusesByPatient,
    followUpTasksByPatient,
    notesByPatient,
  ] = await Promise.all([
    getAssessmentContextByPatientIds(uniquePatientIds),
    getLatestChatContextByPatientIds(uniquePatientIds),
    listCareStatusesByPatientIds(params.doctorUserId, uniquePatientIds),
    listFollowUpTasksByPatientIds(params.doctorUserId, uniquePatientIds),
    listConsultationNotesByPatientIds(params.doctorUserId, uniquePatientIds),
  ]);

  return {
    assessmentsByPatient,
    chatsByPatient,
    careStatusesByPatient,
    followUpTasksByPatient,
    notesByPatient,
  };
}

async function getDoctorDashboardWorkflowBundle(params: {
  doctorUserId: string;
  patientUserIds: string[];
}): Promise<{
  chatsByPatient: Map<string, PatientChatContext>;
  careStatusesByPatient: Map<string, CareStatusRecord>;
  followUpTasksByPatient: Map<string, FollowUpTaskRecord[]>;
  notesByPatient: Map<string, ConsultationNoteRecord[]>;
}> {
  const uniquePatientIds = [...new Set(params.patientUserIds)];

  if (uniquePatientIds.length === 0) {
    return {
      chatsByPatient: new Map(),
      careStatusesByPatient: new Map(),
      followUpTasksByPatient: new Map(),
      notesByPatient: new Map(),
    };
  }

  const [
    chatsByPatient,
    careStatusesByPatient,
    followUpTasksByPatient,
    notesByPatient,
  ] = await Promise.all([
    getLatestChatContextByPatientIds(uniquePatientIds),
    listCareStatusesByPatientIds(params.doctorUserId, uniquePatientIds),
    listFollowUpTasksByPatientIds(params.doctorUserId, uniquePatientIds),
    listConsultationNotesByPatientIds(params.doctorUserId, uniquePatientIds),
  ]);

  return {
    chatsByPatient,
    careStatusesByPatient,
    followUpTasksByPatient,
    notesByPatient,
  };
}

async function getDoctorAppointmentsWorkflowBundle(params: {
  doctorUserId: string;
  patientUserIds: string[];
}): Promise<{
  chatsByPatient: Map<string, PatientChatContext>;
  careStatusesByPatient: Map<string, CareStatusRecord>;
  followUpTasksByPatient: Map<string, FollowUpTaskRecord[]>;
}> {
  const uniquePatientIds = [...new Set(params.patientUserIds)];

  if (uniquePatientIds.length === 0) {
    return {
      chatsByPatient: new Map(),
      careStatusesByPatient: new Map(),
      followUpTasksByPatient: new Map(),
    };
  }

  const [chatsByPatient, careStatusesByPatient, followUpTasksByPatient] =
    await Promise.all([
      getLatestChatContextByPatientIds(uniquePatientIds),
      listCareStatusesByPatientIds(params.doctorUserId, uniquePatientIds),
      listFollowUpTasksByPatientIds(params.doctorUserId, uniquePatientIds),
    ]);

  return {
    chatsByPatient,
    careStatusesByPatient,
    followUpTasksByPatient,
  };
}

async function getDoctorAssignedPatientsWorkflowBundle(params: {
  doctorUserId: string;
  patientUserIds: string[];
}): Promise<{
  assessmentsByPatient: Map<string, PatientAssessmentContext>;
  chatsByPatient: Map<string, PatientChatContext>;
  careStatusesByPatient: Map<string, CareStatusRecord>;
  followUpTasksByPatient: Map<string, FollowUpTaskRecord[]>;
  latestNoteUpdatedAtByPatient: Map<string, string>;
}> {
  const uniquePatientIds = [...new Set(params.patientUserIds)];

  if (uniquePatientIds.length === 0) {
    return {
      assessmentsByPatient: new Map(),
      chatsByPatient: new Map(),
      careStatusesByPatient: new Map(),
      followUpTasksByPatient: new Map(),
      latestNoteUpdatedAtByPatient: new Map(),
    };
  }

  const [
    assessmentsByPatient,
    chatsByPatient,
    careStatusesByPatient,
    followUpTasksByPatient,
    latestNoteUpdatedAtByPatient,
  ] = await Promise.all([
    getAssessmentContextByPatientIds(uniquePatientIds),
    getLatestChatContextByPatientIds(uniquePatientIds),
    listCareStatusesByPatientIds(params.doctorUserId, uniquePatientIds),
    listFollowUpTasksByPatientIds(params.doctorUserId, uniquePatientIds),
    listLatestConsultationNoteTimestampByPatientIds(
      params.doctorUserId,
      uniquePatientIds,
    ),
  ]);

  return {
    assessmentsByPatient,
    chatsByPatient,
    careStatusesByPatient,
    followUpTasksByPatient,
    latestNoteUpdatedAtByPatient,
  };
}

async function getDoctorNotificationWorkflowBundle(params: {
  doctorUserId: string;
  patientUserIds: string[];
  latestAppointmentIds: string[];
}): Promise<{
  chatsByPatient: Map<string, PatientChatContext>;
  careStatusesByPatient: Map<string, CareStatusRecord>;
  followUpTasksByPatient: Map<string, FollowUpTaskRecord[]>;
  notesByAppointment: Map<string, ConsultationNoteRecord>;
}> {
  const uniquePatientIds = [...new Set(params.patientUserIds)];
  const uniqueAppointmentIds = [...new Set(params.latestAppointmentIds)];

  if (uniquePatientIds.length === 0) {
    return {
      chatsByPatient: new Map(),
      careStatusesByPatient: new Map(),
      followUpTasksByPatient: new Map(),
      notesByAppointment: new Map(),
    };
  }

  const [
    chatsByPatient,
    careStatusesByPatient,
    followUpTasksByPatient,
    notesByAppointment,
  ] = await Promise.all([
    getLatestChatContextByPatientIds(uniquePatientIds),
    listCareStatusesByPatientIds(params.doctorUserId, uniquePatientIds),
    listDoctorNotificationFollowUpTasksByPatientIds(
      params.doctorUserId,
      uniquePatientIds,
    ),
    listConsultationNotesByAppointmentIds(
      params.doctorUserId,
      uniqueAppointmentIds,
    ),
  ]);

  return {
    chatsByPatient,
    careStatusesByPatient,
    followUpTasksByPatient,
    notesByAppointment,
  };
}

function buildPatientTimeline(params: {
  patientUserId: string;
  appointments: RawDoctorAppointmentRecord[];
  noteHistory: ConsultationNoteRecord[];
  followUpTasks: FollowUpTaskRecord[];
  assessment: PatientAssessmentContext | undefined;
  chat: PatientChatContext | undefined;
}): DoctorPatientTimelineEvent[] {
  const timeline: DoctorPatientTimelineEvent[] = [];

  if (params.assessment?.latest_timestamp) {
    timeline.push({
      id: `assessment-${params.patientUserId}`,
      kind: "assessment",
      title: "Latest assessment completed",
      timestamp: params.assessment.latest_timestamp,
      href: null,
      tone: "default",
      source: "Added by patient assessment",
      meta: params.assessment.latest_summary
        ? truncateText(params.assessment.latest_summary, 120)
        : null,
    });
  }

  if (params.chat?.last_chat_activity_at) {
    timeline.push({
      id: `chat-${params.patientUserId}`,
      kind: "chat",
      title: params.chat.latest_chat_escalation
        ? "Saheli conversation flagged for escalation"
        : "Recent Saheli conversation",
      timestamp: params.chat.last_chat_activity_at,
      href: null,
      tone: params.chat.latest_chat_escalation ? "attention" : "default",
      source: "Added by Saheli",
      meta: params.chat.preview,
    });
  }

  for (const appointment of params.appointments.slice(0, 4)) {
    timeline.push({
      id: `appointment-${appointment.id}`,
      kind: "appointment",
      title: `${formatModeLabel(appointment.mode)} consultation ${appointment.status}`,
      timestamp: appointment.starts_at,
      href: `/doctor/consultations/${appointment.id}`,
      tone: appointment.status === "completed" ? "positive" : "default",
      source: "Added by booking system",
      meta: appointment.booking_notes
        ? truncateText(appointment.booking_notes, 120)
        : null,
    });
  }

  for (const note of params.noteHistory.slice(0, 3)) {
    timeline.push({
      id: `note-${note.id}`,
      kind: "consultation_note",
      title: "Consultation documentation updated",
      timestamp: note.updated_at,
      href: `/doctor/consultations/${note.appointment_id}`,
      tone:
        note.appointment_outcome === "urgent_review_needed"
          ? "attention"
          : "positive",
      source: "Added by you",
      meta: truncateText(
        note.clinical_observations ??
          note.care_plan ??
          note.follow_up_plan ??
          note.note_text ??
          null,
        120,
      ),
    });
  }

  for (const task of params.followUpTasks.slice(0, 4)) {
    timeline.push({
      id: `follow-up-${task.id}`,
      kind: "follow_up",
      title:
        task.status === "completed"
          ? `${formatTaskTypeLabel(task.task_type)} completed`
          : `${formatTaskTypeLabel(task.task_type)} due`,
      timestamp:
        task.status === "completed"
          ? (task.completed_at ?? task.updated_at)
          : task.due_at,
      href: task.appointment_id
        ? `/doctor/consultations/${task.appointment_id}`
        : null,
      tone:
        task.status === "open" && getTimestampMs(task.due_at) <= Date.now()
          ? "attention"
          : task.status === "completed"
            ? "positive"
            : "default",
      source: "Added by you",
      meta: truncateText(task.title || task.notes, 120),
    });
  }

  return timeline
    .sort(
      (left, right) =>
        getTimestampMs(right.timestamp) - getTimestampMs(left.timestamp),
    )
    .slice(0, 8);
}

async function buildDoctorDashboardData(
  doctorUserId: string,
): Promise<DoctorDashboardData> {
  const [slots, appointments] = await Promise.all([
    listDoctorAvailabilitySlots(doctorUserId),
    listDoctorAppointmentsRaw(doctorUserId),
  ]);

  const now = Date.now();
  const upcomingWindowEnd = now + 7 * 24 * 60 * 60 * 1000;
  const recentWindowStart = now - 7 * 24 * 60 * 60 * 1000;
  const assignedPatients = new Set<string>();
  const appointmentsByPatient = new Map<string, RawDoctorAppointmentRecord[]>();
  let upcomingConsultationsCount = 0;
  let pendingConsultationsCount = 0;
  let confirmedAppointmentsCount = 0;
  let todayConsultationsCount = 0;

  for (const appointment of appointments) {
    assignedPatients.add(appointment.patient_user_id);
    const current =
      appointmentsByPatient.get(appointment.patient_user_id) ?? [];
    current.push(appointment);
    appointmentsByPatient.set(appointment.patient_user_id, current);

    const appointmentTime = getTimestampMs(appointment.starts_at);

    if (appointment.status === "requested" && appointmentTime >= now) {
      pendingConsultationsCount += 1;
    }

    if (appointment.status === "confirmed") {
      confirmedAppointmentsCount += 1;
    }

    if (
      appointmentTime > now &&
      appointmentTime <= upcomingWindowEnd &&
      !isSameLocalDay(appointment.starts_at)
    ) {
      upcomingConsultationsCount += 1;
    }

    if (
      isSameLocalDay(appointment.starts_at) &&
      isCurrentOrUpcomingAppointment(appointment)
    ) {
      todayConsultationsCount += 1;
    }
  }

  let availableCount = 0;

  for (const slot of slots) {
    if (slot.status === "available") {
      availableCount += 1;
    }
  }

  const patientIds = [...assignedPatients];
  const [profiles, authUsers, consultationProfiles, workflow] =
    await Promise.all([
      getProfiles(patientIds),
      getAuthUsers(patientIds),
      getPatientConsultationProfiles(patientIds),
      getDoctorDashboardWorkflowBundle({
        doctorUserId,
        patientUserIds: patientIds,
      }),
    ]);
  const patientPhotoUrlById =
    await createPatientPhotoUrlById(consultationProfiles);

  let followUpsDueCount = 0;
  let followUpPatientsDueCount = 0;
  let highAttentionPatientsCount = 0;
  let notesPendingCount = 0;

  const dueFollowUpActions: DoctorDashboardActionItem[] = [];
  const patientsRequiringReview: DoctorDashboardActionItem[] = [];
  const appointmentTypeById = new Map<string, string>();
  const patientNameById = new Map<string, string>();

  for (const patientUserId of patientIds) {
    const careStatus = workflow.careStatusesByPatient.get(patientUserId);
    const followUpTasks =
      workflow.followUpTasksByPatient.get(patientUserId) ?? [];
    const chat = workflow.chatsByPatient.get(patientUserId);
    const noteHistory = workflow.notesByPatient.get(patientUserId) ?? [];
    const patientName =
      authUsers.get(patientUserId)?.full_name?.trim() ||
      profiles.get(patientUserId)?.full_name?.trim() ||
      "SheHealy patient";
    patientNameById.set(patientUserId, patientName);
    const dueTasks = followUpTasks.filter(
      (task) => task.status === "open" && getTimestampMs(task.due_at) <= now,
    );
    const patientAppointments = appointmentsByPatient.get(patientUserId) ?? [];

    followUpsDueCount += dueTasks.length;

    if (dueTasks.length > 0) {
      followUpPatientsDueCount += 1;
    }

    if (careStatus?.care_status === "high_attention") {
      highAttentionPatientsCount += 1;
    }

    const mostRecentAppointment = (appointmentsByPatient.get(patientUserId) ??
      [])[0];

    if (
      mostRecentAppointment &&
      getTimestampMs(mostRecentAppointment.starts_at) < now &&
      getTimestampMs(mostRecentAppointment.starts_at) >= recentWindowStart &&
      noteHistory.length === 0
    ) {
      notesPendingCount += 1;
    }

    const appointmentType = deriveDashboardAppointmentType({
      appointmentHistoryCount: patientAppointments.length,
      careStatus: careStatus?.care_status ?? "new_patient",
      dueFollowUpCount: dueTasks.length,
      latestChatEscalation: chat?.latest_chat_escalation ?? false,
    });

    for (const appointment of patientAppointments) {
      appointmentTypeById.set(appointment.id, appointmentType);
    }

    for (const task of dueTasks.slice(0, 2)) {
      if (dueFollowUpActions.length >= 4) {
        break;
      }

      dueFollowUpActions.push({
        id: task.id,
        title: `${patientName}: ${task.title}`,
        meta: `Due ${new Date(task.due_at).toLocaleDateString("en-IN")} • ${formatTaskTypeLabel(task.task_type)}`,
        href: task.appointment_id
          ? `/doctor/consultations/${task.appointment_id}`
          : "/doctor/patients",
        tone: "attention",
      });
    }

    const reviewIsDue =
      careStatus?.care_status === "high_attention" ||
      (careStatus?.next_review_due_at
        ? getTimestampMs(careStatus.next_review_due_at) <= now
        : false);

    if (reviewIsDue && patientsRequiringReview.length < 4) {
      patientsRequiringReview.push({
        id: patientUserId,
        title: patientName,
        meta: `${formatCareStatusLabel(careStatus?.care_status ?? "new_patient")} • ${dueTasks.length} due follow-up${dueTasks.length === 1 ? "" : "s"}`,
        href: mostRecentAppointment
          ? `/doctor/consultations/${mostRecentAppointment.id}`
          : "/doctor/patients",
        tone:
          careStatus?.care_status === "high_attention"
            ? "attention"
            : "default",
      });
    }
  }

  const sortedAppointmentsAsc = [...appointments].sort(
    (left, right) =>
      getTimestampMs(left.starts_at) - getTimestampMs(right.starts_at),
  );
  const paymentSummariesByAppointmentId =
    await getLatestAppointmentPaymentSummaryMap({
      appointmentIds: appointments.map((appointment) => appointment.id),
      doctorUserId,
    });

  const pendingNotesAppointmentIds = new Set<string>();

  for (const appointment of appointments) {
    if (
      appointment.status !== "completed" &&
      appointment.status !== "confirmed"
    ) {
      continue;
    }

    if (getTimestampMs(appointment.starts_at) > now) {
      continue;
    }

    const noteHistory =
      workflow.notesByPatient.get(appointment.patient_user_id) ?? [];
    const note =
      noteHistory.find((entry) => entry.appointment_id === appointment.id) ??
      null;
    const careStatus = workflow.careStatusesByPatient.get(
      appointment.patient_user_id,
    );
    const hasCompleteWorkflow =
      hasStructuredConsultationNoteContent(note) &&
      careStatus?.latest_appointment_id === appointment.id;

    if (!hasCompleteWorkflow) {
      pendingNotesAppointmentIds.add(appointment.id);
    }
  }

  const todaySchedule = sortedAppointmentsAsc
    .filter(
      (appointment) =>
        isSameLocalDay(appointment.starts_at) &&
        isCurrentOrUpcomingAppointment(appointment),
    )
    .map((appointment) => {
      return buildScheduleAppointment({
        appointment,
        patientName:
          patientNameById.get(appointment.patient_user_id) ??
          "SheHealy patient",
        patientPhotoUrl:
          patientPhotoUrlById.get(appointment.patient_user_id) ?? null,
        appointmentType:
          appointmentTypeById.get(appointment.id) ??
          formatModeLabel(appointment.mode),
        paymentStatus:
          paymentSummariesByAppointmentId.get(appointment.id)?.status ?? null,
      });
    });

  const upcomingSchedule = sortedAppointmentsAsc
    .filter(
      (appointment) =>
        appointment.status === "confirmed" &&
        getTimestampMs(appointment.starts_at) > now &&
        !isSameLocalDay(appointment.starts_at),
    )
    .slice(0, 8)
    .map((appointment) => {
      return buildScheduleAppointment({
        appointment,
        patientName:
          patientNameById.get(appointment.patient_user_id) ??
          "SheHealy patient",
        patientPhotoUrl:
          patientPhotoUrlById.get(appointment.patient_user_id) ?? null,
        appointmentType:
          appointmentTypeById.get(appointment.id) ??
          formatModeLabel(appointment.mode),
        paymentStatus:
          paymentSummariesByAppointmentId.get(appointment.id)?.status ?? null,
      });
    });

  const pendingSchedule = sortedAppointmentsAsc
    .filter(
      (appointment) =>
        appointment.status === "requested" &&
        getTimestampMs(appointment.starts_at) >= now,
    )
    .slice(0, 8)
    .map((appointment) => {
      return buildScheduleAppointment({
        appointment,
        patientName:
          patientNameById.get(appointment.patient_user_id) ??
          "SheHealy patient",
        patientPhotoUrl:
          patientPhotoUrlById.get(appointment.patient_user_id) ?? null,
        appointmentType:
          appointmentTypeById.get(appointment.id) ??
          formatModeLabel(appointment.mode),
        paymentStatus:
          paymentSummariesByAppointmentId.get(appointment.id)?.status ?? null,
      });
    });

  const pendingNotesSchedule = sortedAppointmentsAsc
    .filter((appointment) => pendingNotesAppointmentIds.has(appointment.id))
    .slice(0, 8)
    .map((appointment) => {
      return buildScheduleAppointment({
        appointment,
        patientName:
          patientNameById.get(appointment.patient_user_id) ??
          "SheHealy patient",
        patientPhotoUrl:
          patientPhotoUrlById.get(appointment.patient_user_id) ?? null,
        appointmentType:
          appointmentTypeById.get(appointment.id) ??
          formatModeLabel(appointment.mode),
        paymentStatus:
          paymentSummariesByAppointmentId.get(appointment.id)?.status ?? null,
      });
    });

  const todayConsultations = todaySchedule.slice(0, 4).map((appointment) => ({
    id: appointment.id,
    title: appointment.patient_name,
    meta: `${appointment.appointment_type} at ${new Date(
      appointment.starts_at,
    ).toLocaleTimeString("en-IN", {
      hour: "numeric",
      minute: "2-digit",
    })} • ${formatAppointmentStatusLabel(appointment.status)}`,
    href: appointment.href,
    tone: appointment.status === "requested" ? "attention" : "default",
  })) satisfies DoctorDashboardActionItem[];

  return {
    availability_count: availableCount,
    assigned_patients_count: assignedPatients.size,
    upcoming_consultations_count: upcomingConsultationsCount,
    pending_consultations_count: pendingConsultationsCount,
    confirmed_appointments_count: confirmedAppointmentsCount,
    follow_ups_due_count: followUpsDueCount,
    follow_up_patients_due_count: followUpPatientsDueCount,
    notes_pending_count: notesPendingCount,
    high_attention_patients_count: highAttentionPatientsCount,
    today_consultations_count: todayConsultationsCount,
    pending_schedule: pendingSchedule,
    today_schedule: todaySchedule,
    upcoming_schedule: upcomingSchedule,
    pending_notes_schedule: pendingNotesSchedule,
    today_consultations: todayConsultations,
    due_follow_ups: dueFollowUpActions,
    patients_requiring_review: patientsRequiringReview,
  };
}

async function buildAssignedPatients(
  doctorUserId: string,
): Promise<DoctorAssignedPatient[]> {
  const appointments = await listDoctorAppointmentsRaw(doctorUserId);
  const latestAppointmentByPatient = new Map<
    string,
    RawDoctorAppointmentRecord
  >();
  const appointmentsByPatient = new Map<string, RawDoctorAppointmentRecord[]>();

  for (const appointment of appointments) {
    if (!latestAppointmentByPatient.has(appointment.patient_user_id)) {
      latestAppointmentByPatient.set(appointment.patient_user_id, appointment);
    }

    const current =
      appointmentsByPatient.get(appointment.patient_user_id) ?? [];
    current.push(appointment);
    appointmentsByPatient.set(appointment.patient_user_id, current);
  }

  const patientIds = [...latestAppointmentByPatient.keys()];
  const [profiles, authUsers, consultationProfiles, workflow] =
    await Promise.all([
      getProfiles(patientIds),
      getAuthUsers(patientIds),
      getPatientConsultationProfiles(patientIds),
      getDoctorAssignedPatientsWorkflowBundle({
        doctorUserId,
        patientUserIds: patientIds,
      }),
    ]);
  const patientPhotoUrlById =
    await createPatientPhotoUrlById(consultationProfiles);

  return buildAssignedPatientRecords({
    patientIds,
    latestAppointmentByPatient,
    profiles,
    authUsers,
    consultationProfiles,
    patientPhotoUrlById,
    workflow,
  });
}

export async function getDoctorDashboardData(
  doctorUserId: string,
): Promise<DoctorDashboardData> {
  const cached = unstable_cache(
    async () => buildDoctorDashboardData(doctorUserId),
    ["doctor-dashboard-v1", doctorUserId],
    {
      revalidate: DOCTOR_WORKSPACE_REVALIDATE_SECONDS,
      tags: [getDoctorWorkspaceTag(doctorUserId)],
    },
  );

  return cached();
}

export async function listAssignedPatients(
  doctorUserId: string,
): Promise<DoctorAssignedPatient[]> {
  const cached = unstable_cache(
    async () => buildAssignedPatients(doctorUserId),
    ["doctor-patients", doctorUserId],
    {
      revalidate: DOCTOR_WORKSPACE_REVALIDATE_SECONDS,
      tags: [getDoctorWorkspaceTag(doctorUserId)],
    },
  );

  return cached();
}

export async function getDoctorPatientProfileDetail(params: {
  doctorUserId: string;
  patientUserId: string;
}): Promise<DoctorPatientProfileDetail> {
  const patientAppointments = await listDoctorAppointmentsByPatient({
    doctorUserId: params.doctorUserId,
    patientUserId: params.patientUserId,
  });

  if (patientAppointments.length === 0) {
    throw new Error("patient_user_id was not found.");
  }

  const [profiles, authUsers, consultationProfiles, workflow] =
    await Promise.all([
      getProfiles([params.patientUserId]),
      getAuthUsers([params.patientUserId]),
      getPatientConsultationProfiles([params.patientUserId]),
      getDoctorPatientWorkflowBundle({
        doctorUserId: params.doctorUserId,
        patientUserIds: [params.patientUserId],
      }),
    ]);

  const profile = profiles.get(params.patientUserId);
  const authUser = authUsers.get(params.patientUserId);
  const consultationProfile = consultationProfiles.get(params.patientUserId);
  const assessment = workflow.assessmentsByPatient.get(params.patientUserId);
  const chat = workflow.chatsByPatient.get(params.patientUserId);
  const careStatus = workflow.careStatusesByPatient.get(params.patientUserId);
  const followUpTasks =
    workflow.followUpTasksByPatient.get(params.patientUserId) ?? [];
  const noteHistory = workflow.notesByPatient.get(params.patientUserId) ?? [];
  const openFollowUpCount = followUpTasks.filter(
    (task) => task.status === "open",
  ).length;
  const dueFollowUpCount = followUpTasks.filter(
    (task) =>
      task.status === "open" && getTimestampMs(task.due_at) <= Date.now(),
  ).length;
  const doctorBrief = buildDoctorBrief({
    assessment,
    chat,
    careStatus,
    followUpTasks,
  });
  const appointmentById = new Map(
    patientAppointments.map((entry) => [entry.id, entry]),
  );
  const prescriptionEmailHistory = await listPatientPrescriptionEmailHistory({
    patientUserId: params.patientUserId,
    appointmentIds: patientAppointments.map((entry) => entry.id),
  });
  const prescriptionHistory = buildPrescriptionHistory({
    appointmentById,
    noteHistory,
    prescriptionEmailHistory,
    limit: 8,
  });

  return {
    patient: {
      user_id: params.patientUserId,
      name:
        authUser?.full_name?.trim() ||
        profile?.full_name?.trim() ||
        "SheHealy patient",
      email: authUser?.email ?? null,
      age: computeAgeFromDateOfBirth(
        consultationProfile?.date_of_birth ?? null,
      ),
      gender: formatPatientGenderLabel(
        consultationProfile?.gender,
        consultationProfile?.gender_self_describe,
      ),
      phone_number: consultationProfile?.phone_number?.trim() || null,
      latest_assessment_summary: assessment?.latest_summary ?? null,
      latest_assessment_at: assessment?.latest_timestamp ?? null,
      last_contact_at: pickLatestTimestamp([
        patientAppointments[0]?.starts_at ?? null,
        assessment?.latest_timestamp ?? null,
        chat?.last_chat_activity_at ?? null,
        noteHistory[0]?.updated_at ?? null,
        followUpTasks[0]?.updated_at ?? null,
      ]),
      open_follow_up_count: openFollowUpCount,
      due_follow_up_count: dueFollowUpCount,
    },
    doctor_brief: doctorBrief,
    care_status: toCareStatusDetail(careStatus),
    consultations: patientAppointments.map((appointment) => ({
      id: appointment.id,
      starts_at: appointment.starts_at,
      ends_at: appointment.ends_at,
      mode: appointment.mode,
      status: appointment.status,
      booking_notes: appointment.booking_notes,
    })),
    follow_up_tasks: followUpTasks.map(toFollowUpTask),
    prescription_history: prescriptionHistory,
  };
}

async function buildDoctorAppointmentsIndex(
  doctorUserId: string,
): Promise<DoctorAppointmentsIndexResponse> {
  const appointments = await listDoctorAppointmentsRaw(doctorUserId);
  const appointmentsByPatient = new Map<string, RawDoctorAppointmentRecord[]>();

  for (const appointment of appointments) {
    const current =
      appointmentsByPatient.get(appointment.patient_user_id) ?? [];
    current.push(appointment);
    appointmentsByPatient.set(appointment.patient_user_id, current);
  }

  const patientIds = [...appointmentsByPatient.keys()];
  const [profiles, authUsers, consultationProfiles, workflow, doctorDirectory] =
    await Promise.all([
      getProfiles(patientIds),
      getAuthUsers(patientIds),
      getPatientConsultationProfiles(patientIds),
      getDoctorAppointmentsWorkflowBundle({
        doctorUserId,
        patientUserIds: patientIds,
      }),
      getAuthUsers([doctorUserId]),
    ]);
  const patientPhotoUrlById =
    await createPatientPhotoUrlById(consultationProfiles);

  const doctorName = formatDoctorDisplayName(
    doctorDirectory.get(doctorUserId)?.full_name ?? null,
  );
  const now = Date.now();
  const patientNameById = new Map<string, string>();
  const appointmentTypeById = new Map<string, string>();

  for (const patientUserId of patientIds) {
    const careStatus = workflow.careStatusesByPatient.get(patientUserId);
    const followUpTasks =
      workflow.followUpTasksByPatient.get(patientUserId) ?? [];
    const chat = workflow.chatsByPatient.get(patientUserId);
    const patientAppointments = appointmentsByPatient.get(patientUserId) ?? [];
    const patientName =
      authUsers.get(patientUserId)?.full_name?.trim() ||
      profiles.get(patientUserId)?.full_name?.trim() ||
      "SheHealy patient";
    const dueTasks = followUpTasks.filter(
      (task) => task.status === "open" && getTimestampMs(task.due_at) <= now,
    );
    const appointmentType = deriveDashboardAppointmentType({
      appointmentHistoryCount: patientAppointments.length,
      careStatus: careStatus?.care_status ?? "new_patient",
      dueFollowUpCount: dueTasks.length,
      latestChatEscalation: chat?.latest_chat_escalation ?? false,
    });

    patientNameById.set(patientUserId, patientName);

    for (const appointment of patientAppointments) {
      appointmentTypeById.set(appointment.id, appointmentType);
    }
  }

  const paymentSummariesByAppointmentId =
    await getLatestAppointmentPaymentSummaryMap({
      appointmentIds: appointments.map((appointment) => appointment.id),
      doctorUserId,
    });

  const appointmentRows = appointments.map((appointment) =>
    buildScheduleAppointment({
      appointment,
      patientName:
        patientNameById.get(appointment.patient_user_id) ?? "SheHealy patient",
      patientPhotoUrl:
        patientPhotoUrlById.get(appointment.patient_user_id) ?? null,
      appointmentType:
        appointmentTypeById.get(appointment.id) ??
        formatModeLabel(appointment.mode),
      paymentStatus:
        paymentSummariesByAppointmentId.get(appointment.id)?.status ?? null,
    }),
  );

  const summary = {
    all_count: appointmentRows.filter(
      (appointment) => isCurrentOrUpcomingAppointment(appointment),
    ).length,
    upcoming_count: appointmentRows.filter(
      (appointment) =>
        appointment.status !== "completed" &&
        appointment.status !== "cancelled" &&
        appointment.status !== "no_show" &&
        isCurrentOrUpcomingAppointment(appointment),
    ).length,
    today_count: appointmentRows.filter((appointment) =>
      isSameLocalDay(appointment.starts_at),
    ).length,
    past_count: appointmentRows.filter(
      (appointment) => !isCurrentOrUpcomingAppointment(appointment),
    ).length,
    completed_count: appointmentRows.filter(
      (appointment) => appointment.status === "completed",
    ).length,
    cancelled_count: appointmentRows.filter(
      (appointment) =>
        appointment.status === "cancelled" || appointment.status === "no_show",
    ).length,
  };

  return {
    generated_at: new Date().toISOString(),
    doctor_name: doctorName,
    summary,
    appointments: appointmentRows,
  };
}

export async function getDoctorAppointmentsIndex(
  doctorUserId: string,
): Promise<DoctorAppointmentsIndexResponse> {
  const cached = unstable_cache(
    async () => buildDoctorAppointmentsIndex(doctorUserId),
    ["doctor-appointments-index-v1", doctorUserId],
    {
      revalidate: DOCTOR_WORKSPACE_REVALIDATE_SECONDS,
      tags: [getDoctorWorkspaceTag(doctorUserId)],
    },
  );

  return cached();
}

export async function getDoctorNotifications(params: {
  doctorUserId: string;
  limit?: number;
  offset?: number;
  unreadOnly?: boolean;
}): Promise<DoctorNotification[]> {
  const requestedLimit = Math.max(params.limit ?? 5, 1);
  const offset = Math.max(params.offset ?? 0, 0);
  const candidateLimit = offset + requestedLimit;

  const appointments = (
    await listDoctorNotificationAppointments(params.doctorUserId, candidateLimit)
  ).map(toNotificationAppointmentRecord);

  if (appointments.length === 0) {
    const persistedNotifications = await listPersistedUserNotifications({
      recipientUserId: params.doctorUserId,
      recipientRole: "doctor",
      notificationsToSync: [],
      limit: requestedLimit,
      offset,
      unreadOnly: params.unreadOnly,
    });

    return persistedNotifications as DoctorNotification[];
  }

  const latestAppointmentByPatient = new Map<
    string,
    RawDoctorNotificationAppointmentRecord
  >();

  for (const appointment of appointments) {
    if (!latestAppointmentByPatient.has(appointment.patient_user_id)) {
      latestAppointmentByPatient.set(
        appointment.patient_user_id,
        appointment,
      );
    }
  }

  const patientIds = [...latestAppointmentByPatient.keys()];
  const latestAppointmentIds = [...latestAppointmentByPatient.values()].map(
    (appointment) => appointment.id,
  );
  const [profiles, workflow] = await Promise.all([
    getProfiles(patientIds),
    getDoctorNotificationWorkflowBundle({
      doctorUserId: params.doctorUserId,
      patientUserIds: patientIds,
      latestAppointmentIds,
    }),
  ]);
  const missingNamePatientIds = patientIds.filter((patientUserId) => {
    return !profiles.get(patientUserId)?.full_name?.trim();
  });
  const authUsers =
    missingNamePatientIds.length > 0
      ? await getAuthUsers(missingNamePatientIds)
      : new Map<string, AuthUserLookup>();

  const notifications: Array<
    UserNotificationDraft & {
      kind: DoctorNotification["kind"];
      tone?: DoctorNotification["tone"];
    }
  > = [];

  for (const appointment of appointments) {
    const patientName =
      authUsers.get(appointment.patient_user_id)?.full_name?.trim() ||
      profiles.get(appointment.patient_user_id)?.full_name?.trim() ||
      "SheHealy patient";
    const notification = buildDoctorConsultationNotification({
      appointment,
      patientName,
    });

    if (notification) {
      notifications.push(notification);
    }
  }

  for (const patientUserId of patientIds) {
    const patientName =
      authUsers.get(patientUserId)?.full_name?.trim() ||
      profiles.get(patientUserId)?.full_name?.trim() ||
      "SheHealy patient";
    const latestAppointment =
      latestAppointmentByPatient.get(patientUserId) ?? null;
    const careStatus = workflow.careStatusesByPatient.get(patientUserId);
    const chat = workflow.chatsByPatient.get(patientUserId);
    const followUpTasks =
      workflow.followUpTasksByPatient.get(patientUserId) ?? [];

    for (const task of followUpTasks) {
      const notification = buildDoctorFollowUpNotification({
        patientName,
        task,
      });

      if (notification) {
        notifications.push(notification);
      }
    }

    if (latestAppointment) {
      const note =
        workflow.notesByAppointment.get(latestAppointment.id) ?? null;
      const documentationNotification =
        buildDoctorDocumentationPendingNotification({
          appointment: latestAppointment,
          patientName,
          note,
          careStatus,
        });

      if (documentationNotification) {
        notifications.push(documentationNotification);
      }
    }

    const dueFollowUpCount = followUpTasks.filter(
      (task) =>
        task.status === "open" && getTimestampMs(task.due_at) <= Date.now(),
    ).length;
    const attentionNotification = buildDoctorPatientAttentionNotification({
      patientUserId,
      patientName,
      latestAppointment,
      careStatus,
      chat,
      dueFollowUpCount,
    });

    if (attentionNotification) {
      notifications.push(attentionNotification);
    }
  }

  notifications.sort(
    (left, right) =>
      getTimestampMs(right.timestamp) - getTimestampMs(left.timestamp),
  );

  const persistedNotifications = await listPersistedUserNotifications({
    recipientUserId: params.doctorUserId,
    recipientRole: "doctor",
    notificationsToSync: notifications,
    limit: requestedLimit,
    offset,
    unreadOnly: params.unreadOnly,
  });

  return persistedNotifications as DoctorNotification[];
}

async function getConsultationNoteByAppointmentId(
  appointmentId: string,
): Promise<ConsultationNoteRecord | null> {
  const { data, error } = await withTimeout(
    (async () =>
      supabaseServer
        .from("doctor_consultation_notes")
        .select(
          "id, appointment_id, doctor_user_id, patient_user_id, note_text, prescription_text, follow_up_plan, presenting_concern, clinical_observations, care_plan, follow_up_at, appointment_outcome, created_at, updated_at",
        )
        .eq("appointment_id", appointmentId)
        .maybeSingle<ConsultationNoteRecord>())(),
    8000,
  );

  if (error) {
    throw new Error(error.message || "Failed to load consultation notes.");
  }

  return data ?? null;
}

export async function getDoctorConsultationDetail(params: {
  doctorUserId: string;
  appointmentId: string;
}): Promise<DoctorConsultationDetail> {
  await normalizeOverdueAppointmentsStatus({
    doctorUserId: params.doctorUserId,
    appointmentId: params.appointmentId,
  });

  const { data, error } = await withTimeout(
    (async () =>
      supabaseServer
        .from("appointments")
        .select(
          "id, patient_user_id, slot_id, starts_at, ends_at, mode, status, booking_notes, created_at",
        )
        .eq("id", params.appointmentId)
        .eq("doctor_user_id", params.doctorUserId)
        .maybeSingle<RawDoctorConsultationAppointmentRecord>())(),
    8000,
  );

  if (error) {
    throw new Error(error.message || "Failed to load the consultation.");
  }

  if (!data) {
    throw new Error("appointment_id was not found.");
  }

  const [
    profiles,
    authUsers,
    consultationProfiles,
    patientAppointments,
    workflow,
    noteResult,
    currentSlot,
    doctorListingProfile,
    paymentSummary,
  ] = await Promise.all([
    getProfiles([data.patient_user_id, params.doctorUserId]),
    getAuthUsers([data.patient_user_id, params.doctorUserId]),
    getPatientConsultationProfiles([data.patient_user_id]),
    listDoctorAppointmentsByPatient({
      doctorUserId: params.doctorUserId,
      patientUserId: data.patient_user_id,
    }),
    getDoctorPatientWorkflowBundle({
      doctorUserId: params.doctorUserId,
      patientUserIds: [data.patient_user_id],
    }),
    (async () => {
      try {
        return {
          notesAvailable: true,
          note: await getConsultationNoteByAppointmentId(data.id),
        };
      } catch (error) {
        if (isMissingConsultationNotesTableError(error)) {
          return {
            notesAvailable: false,
            note: null,
          };
        }

        throw error;
      }
    })(),
    data.slot_id
      ? withTimeout(
          (async () =>
            supabaseServer
              .from("doctor_availability_slots")
              .select(
                "id, doctor_user_id, starts_at, ends_at, mode, status, location_label, meeting_provider",
              )
              .eq("id", data.slot_id)
              .eq("doctor_user_id", params.doctorUserId)
              .maybeSingle<RawSlotRecord>())(),
          8000,
        ).then(({ data: slotData, error: slotError }) => {
          if (slotError) {
            throw new Error(
              slotError.message || "Failed to load appointment slot details.",
            );
          }

          return slotData ?? null;
        })
      : Promise.resolve(null),
    getDoctorProfileByUserId(params.doctorUserId),
    getLatestAppointmentPaymentSummary({
      appointmentId: data.id,
      patientUserId: data.patient_user_id,
    }),
  ]);

  const profile = profiles.get(data.patient_user_id);
  const authUser = authUsers.get(data.patient_user_id);
  const consultationProfile = consultationProfiles.get(data.patient_user_id);
  const assessment = workflow.assessmentsByPatient.get(data.patient_user_id);
  const chat = workflow.chatsByPatient.get(data.patient_user_id);
  const careStatus = workflow.careStatusesByPatient.get(data.patient_user_id);
  const followUpTasks =
    workflow.followUpTasksByPatient.get(data.patient_user_id) ?? [];
  const dueTasks = followUpTasks.filter(
    (task) =>
      task.status === "open" && getTimestampMs(task.due_at) <= Date.now(),
  );
  const appointmentType = deriveDashboardAppointmentType({
    appointmentHistoryCount: patientAppointments.length,
    careStatus: careStatus?.care_status ?? "new_patient",
    dueFollowUpCount: dueTasks.length,
    latestChatEscalation: chat?.latest_chat_escalation ?? false,
  });
  const doctorProfile = profiles.get(params.doctorUserId);
  const doctorAuthUser = authUsers.get(params.doctorUserId);
  const doctorPhotoUrl = await createDoctorProfilePhotoSignedUrl(
    doctorListingProfile?.photo_path ?? null,
  );
  const patientPhotoUrl = await createPatientProfilePhotoSignedUrl(
    consultationProfile?.photo_path ?? null,
  );
  const noteHistory = workflow.notesByPatient.get(data.patient_user_id) ?? [];
  const doctorBrief = buildDoctorBrief({
    assessment,
    chat,
    careStatus,
    followUpTasks,
  });
  const timeline = buildPatientTimeline({
    patientUserId: data.patient_user_id,
    appointments: patientAppointments,
    noteHistory,
    followUpTasks,
    assessment,
    chat,
  });
  const appointmentById = new Map(
    patientAppointments.map((entry) => [entry.id, entry]),
  );
  const prescriptionEmailHistory = await listPatientPrescriptionEmailHistory({
    patientUserId: data.patient_user_id,
    appointmentIds: patientAppointments.map((entry) => entry.id),
  });
  const prescriptionHistory = buildPrescriptionHistory({
    appointmentById,
    noteHistory,
    prescriptionEmailHistory,
    limit: 6,
  });

  return {
    appointment: {
      id: data.id,
      patient_user_id: data.patient_user_id,
      patient_name:
        authUser?.full_name?.trim() ||
        profile?.full_name?.trim() ||
        "SheHealy patient",
      patient_photo_url: patientPhotoUrl,
      patient_email: authUser?.email ?? null,
      patient_age: computeAgeFromDateOfBirth(
        consultationProfile?.date_of_birth ?? null,
      ),
      patient_gender: formatPatientGenderLabel(
        consultationProfile?.gender,
        consultationProfile?.gender_self_describe,
      ),
      patient_phone_number: consultationProfile?.phone_number?.trim() || null,
      doctor_name: formatDoctorDisplayName(
        doctorAuthUser?.full_name?.trim() ||
          doctorProfile?.full_name?.trim() ||
          "SheHealy doctor",
      ),
      doctor_email: doctorAuthUser?.email ?? null,
      doctor_photo_url: doctorPhotoUrl,
      starts_at: data.starts_at,
      ends_at: data.ends_at,
      created_at: data.created_at,
      duration_minutes: getAppointmentDurationMinutes(
        data.starts_at,
        data.ends_at,
      ),
      mode: data.mode,
      status: data.status,
      can_reschedule: canDoctorRescheduleAppointment(data),
      appointment_type: appointmentType,
      payment_badge: getDoctorPaymentBadge(paymentSummary?.status ?? null),
      location_label: currentSlot?.location_label?.trim() || null,
      meeting_provider: currentSlot?.meeting_provider?.trim() || null,
      booking_notes: data.booking_notes,
    },
    video_access: getVideoAccessStateForAppointment({
      appointment: {
        id: data.id,
        patient_user_id: data.patient_user_id,
        doctor_user_id: params.doctorUserId,
        mode: data.mode as AppointmentVideoMode,
        status: data.status as AppointmentVideoStatus,
        starts_at: data.starts_at,
        ends_at: data.ends_at,
      },
      role: 'doctor',
    }),
    latest_assessment_summary: assessment?.latest_summary ?? null,
    latest_assessment_at: assessment?.latest_timestamp ?? null,
    doctor_brief: doctorBrief,
    notes_available: noteResult.notesAvailable,
    care_status: toCareStatusDetail(careStatus),
    follow_up_tasks: followUpTasks.map(toFollowUpTask),
    timeline,
    prescription_history: prescriptionHistory,
    note: noteResult.note
      ? {
          id: noteResult.note.id,
          note_text: noteResult.note.note_text,
          prescription_text: noteResult.note.prescription_text,
          follow_up_plan: noteResult.note.follow_up_plan,
          presenting_concern: noteResult.note.presenting_concern,
          clinical_observations: noteResult.note.clinical_observations,
          care_plan: noteResult.note.care_plan,
          follow_up_at: noteResult.note.follow_up_at,
          appointment_outcome: noteResult.note.appointment_outcome,
          created_at: noteResult.note.created_at,
          updated_at: noteResult.note.updated_at,
        }
      : null,
  };
}

export async function getDoctorAppointmentRescheduleData(params: {
  doctorUserId: string;
  appointmentId: string;
}): Promise<DoctorAppointmentRescheduleData> {
  await normalizeOverdueAppointmentsStatus({
    doctorUserId: params.doctorUserId,
    appointmentId: params.appointmentId,
  });

  const { data, error } = await withTimeout(
    (async () =>
      supabaseServer
        .from("appointments")
        .select(
          "id, patient_user_id, slot_id, starts_at, ends_at, mode, status, booking_notes",
        )
        .eq("id", params.appointmentId)
        .eq("doctor_user_id", params.doctorUserId)
        .maybeSingle<RawDoctorAppointmentRescheduleRecord>())(),
    8000,
  );

  if (error) {
    throw new Error(
      error.message || "Failed to load the appointment for rescheduling.",
    );
  }

  if (!data) {
    throw new Error("appointment_id was not found.");
  }

  if (!canDoctorRescheduleAppointment(data)) {
    throw new Error(
      "Only future requested or confirmed appointments can be rescheduled.",
    );
  }

  const [
    profiles,
    authUsers,
    consultationProfiles,
    patientAppointments,
    workflow,
    currentSlot,
  ] = await Promise.all([
    getProfiles([data.patient_user_id, params.doctorUserId]),
    getAuthUsers([data.patient_user_id, params.doctorUserId]),
    getPatientConsultationProfiles([data.patient_user_id]),
    listDoctorAppointmentsByPatient({
      doctorUserId: params.doctorUserId,
      patientUserId: data.patient_user_id,
    }),
    getDoctorPatientWorkflowBundle({
      doctorUserId: params.doctorUserId,
      patientUserIds: [data.patient_user_id],
    }),
    data.slot_id
      ? withTimeout(
          (async () =>
            supabaseServer
              .from("doctor_availability_slots")
              .select(
                "id, doctor_user_id, starts_at, ends_at, mode, status, location_label, meeting_provider",
              )
              .eq("id", data.slot_id)
              .eq("doctor_user_id", params.doctorUserId)
              .maybeSingle<RawSlotRecord>())(),
          8000,
        ).then(({ data: slotData, error: slotError }) => {
          if (slotError) {
            throw new Error(
              slotError.message || "Failed to load the current slot.",
            );
          }

          return slotData ?? null;
        })
      : Promise.resolve(null),
  ]);

  const patientName =
    authUsers.get(data.patient_user_id)?.full_name?.trim() ||
    profiles.get(data.patient_user_id)?.full_name?.trim() ||
    "SheHealy patient";
  const patientPhotoUrl = await createPatientProfilePhotoSignedUrl(
    consultationProfiles.get(data.patient_user_id)?.photo_path ?? null,
  );
  const doctorName = formatDoctorDisplayName(
    authUsers.get(params.doctorUserId)?.full_name?.trim() ||
      profiles.get(params.doctorUserId)?.full_name?.trim() ||
      "SheHealy doctor",
  );
  const careStatus = workflow.careStatusesByPatient.get(data.patient_user_id);
  const followUpTasks =
    workflow.followUpTasksByPatient.get(data.patient_user_id) ?? [];
  const chat = workflow.chatsByPatient.get(data.patient_user_id);
  const dueTasks = followUpTasks.filter(
    (task) =>
      task.status === "open" && getTimestampMs(task.due_at) <= Date.now(),
  );
  const appointmentType = deriveDashboardAppointmentType({
    appointmentHistoryCount: patientAppointments.length,
    careStatus: careStatus?.care_status ?? "new_patient",
    dueFollowUpCount: dueTasks.length,
    latestChatEscalation: chat?.latest_chat_escalation ?? false,
  });

  return {
    appointment: {
      id: data.id,
      patient_user_id: data.patient_user_id,
      patient_name: patientName,
      patient_photo_url: patientPhotoUrl,
      doctor_name: doctorName,
      starts_at: data.starts_at,
      ends_at: data.ends_at,
      duration_minutes: getAppointmentDurationMinutes(
        data.starts_at,
        data.ends_at,
      ),
      status: data.status,
      can_reschedule: canDoctorRescheduleAppointment(data),
      consultation_mode: data.mode,
      appointment_type: appointmentType,
      location_label: currentSlot?.location_label ?? null,
      meeting_provider: currentSlot?.meeting_provider ?? null,
      href: `/doctor/consultations/${data.id}`,
    },
  };
}

export async function saveDoctorConsultationDetail(params: {
  doctorUserId: string;
  appointmentId: string;
  status:
    | "payment_pending"
    | "requested"
    | "confirmed"
    | "completed"
    | "cancelled"
    | "no_show"
    | "payment_failed"
    | "payment_expired";
  noteText?: string | null | undefined;
  prescriptionText?: string | null | undefined;
  followUpPlan?: string | null | undefined;
  presentingConcern?: string | null | undefined;
  clinicalObservations?: string | null | undefined;
  carePlan?: string | null | undefined;
  followUpAt?: string | null | undefined;
  appointmentOutcome?: DoctorAppointmentOutcome | null | undefined;
  careStatus?: DoctorCareStatus | null | undefined;
  careStatusNote?: string | null | undefined;
  nextReviewDueAt?: string | null | undefined;
  followUpTaskTitle?: string | null | undefined;
  followUpTaskNotes?: string | null | undefined;
  followUpTaskType?: DoctorFollowUpTaskType | null | undefined;
  followUpTaskStatus?: DoctorFollowUpTaskStatus | null | undefined;
}): Promise<DoctorConsultationDetail> {
  const appointment = await getDoctorConsultationDetail({
    doctorUserId: params.doctorUserId,
    appointmentId: params.appointmentId,
  });
  assertValidDoctorAppointmentStatusTransition({
    currentStatus: appointment.appointment.status,
    nextStatus: params.status,
  });

  if (
    params.status === "confirmed" &&
    appointment.appointment.status !== "confirmed" &&
    !(await isAppointmentPaymentCapturedOrNotRequired(params.appointmentId))
  ) {
    throw new DoctorAppointmentTransitionError(
      "Paid appointments can only be confirmed after Razorpay captures the payment.",
      400,
    );
  }
  const shouldUpdateNotes =
    params.noteText !== undefined ||
    params.prescriptionText !== undefined ||
    params.followUpPlan !== undefined ||
    params.presentingConcern !== undefined ||
    params.clinicalObservations !== undefined ||
    params.carePlan !== undefined ||
    params.followUpAt !== undefined ||
    params.appointmentOutcome !== undefined;
  const shouldUpdateCareStatus =
    params.careStatus !== undefined ||
    params.careStatusNote !== undefined ||
    params.nextReviewDueAt !== undefined ||
    params.followUpAt !== undefined ||
    params.appointmentOutcome !== undefined;
  const hasNoteContent = Boolean(
    params.noteText?.trim() ||
    params.prescriptionText?.trim() ||
    params.followUpPlan?.trim() ||
    params.presentingConcern?.trim() ||
    params.clinicalObservations?.trim() ||
    params.carePlan?.trim() ||
    params.followUpAt ||
    params.appointmentOutcome,
  );

  if (
    shouldUpdateNotes &&
    (appointment.appointment.status === "no_show" ||
      params.status === "no_show")
  ) {
    throw new Error(DOCTOR_UNATTENDED_PRESCRIPTION_ERROR);
  }

  const { error: appointmentError } = await withTimeout(
    (async () =>
      supabaseServer
        .from("appointments")
        .update({
          status: params.status,
          cancelled_by_role: params.status === "cancelled" ? "doctor" : null,
        })
        .eq("id", params.appointmentId)
        .eq("doctor_user_id", params.doctorUserId))(),
    8000,
  );

  if (appointmentError) {
    throw new Error(
      appointmentError.message || "Failed to update the consultation.",
    );
  }

  if (shouldUpdateNotes && appointment.notes_available) {
    const { error: noteError } = await withTimeout(
      (async () =>
        supabaseServer.from("doctor_consultation_notes").upsert(
          {
            appointment_id: params.appointmentId,
            doctor_user_id: params.doctorUserId,
            patient_user_id: appointment.appointment.patient_user_id,
            note_text: params.noteText?.trim() || null,
            prescription_text: params.prescriptionText?.trim() || null,
            follow_up_plan: params.followUpPlan?.trim() || null,
            presenting_concern: params.presentingConcern?.trim() || null,
            clinical_observations: params.clinicalObservations?.trim() || null,
            care_plan: params.carePlan?.trim() || null,
            follow_up_at: params.followUpAt ?? null,
            appointment_outcome: params.appointmentOutcome ?? null,
          },
          {
            onConflict: "appointment_id",
          },
        ))(),
      8000,
    );

    if (noteError) {
      throw new Error(
        noteError.message || "Failed to save the consultation note.",
      );
    }
  } else if (shouldUpdateNotes && hasNoteContent) {
    throw new Error(
      "Consultation notes are not available yet because the notes table has not been created in Supabase.",
    );
  }

  if (shouldUpdateCareStatus) {
    try {
      const statusPayload = {
        doctor_user_id: params.doctorUserId,
        patient_user_id: appointment.appointment.patient_user_id,
        latest_appointment_id: params.appointmentId,
        care_status:
          params.careStatus ??
          appointment.care_status?.status ??
          (params.status === "completed" ? "ongoing_care" : "new_patient"),
        notes:
          params.careStatusNote !== undefined
            ? params.careStatusNote?.trim() || null
            : (appointment.care_status?.notes ?? null),
        last_reviewed_at: new Date().toISOString(),
        next_review_due_at:
          params.nextReviewDueAt ??
          appointment.care_status?.next_review_due_at ??
          params.followUpAt ??
          null,
      };

      const { error: careStatusError } = await withTimeout(
        (async () =>
          supabaseServer
            .from("doctor_patient_care_statuses")
            .upsert(statusPayload, {
              onConflict: "doctor_user_id,patient_user_id",
            }))(),
        8000,
      );

      if (
        careStatusError &&
        !isMissingNamedTableError(
          careStatusError,
          "doctor_patient_care_statuses",
        )
      ) {
        throw new Error(
          careStatusError.message || "Failed to update patient care status.",
        );
      }
    } catch (error) {
      if (!isMissingNamedTableError(error, "doctor_patient_care_statuses")) {
        throw error;
      }
    }
  }

  if (params.followUpAt) {
    const followUpTaskTitle =
      params.followUpTaskTitle?.trim() ||
      appointment.note?.follow_up_plan?.trim() ||
      params.followUpPlan?.trim() ||
      "Scheduled follow-up";
    const followUpTaskType =
      params.followUpTaskType ??
      (params.appointmentOutcome === "self_help_plan_given"
        ? "care_plan_review"
        : params.appointmentOutcome === "urgent_review_needed"
          ? "check_in"
          : params.appointmentOutcome === "referred_out"
            ? "custom"
            : "follow_up_visit");

    try {
      const { data: existingTask, error: existingTaskError } =
        await withTimeout(
          (async () =>
            supabaseServer
              .from("doctor_follow_up_tasks")
              .select("id")
              .eq("doctor_user_id", params.doctorUserId)
              .eq("appointment_id", params.appointmentId)
              .eq("status", "open")
              .order("created_at", { ascending: false })
              .limit(1)
              .maybeSingle<{ id: string }>())(),
          8000,
        );

      if (
        existingTaskError &&
        !isMissingNamedTableError(existingTaskError, "doctor_follow_up_tasks")
      ) {
        throw new Error(
          existingTaskError.message ||
            "Failed to load existing follow-up tasks.",
        );
      }

      if (existingTask?.id) {
        const { error: updateTaskError } = await withTimeout(
          (async () =>
            supabaseServer
              .from("doctor_follow_up_tasks")
              .update({
                task_type: followUpTaskType,
                title: followUpTaskTitle,
                notes:
                  params.followUpTaskNotes?.trim() ||
                  params.carePlan?.trim() ||
                  null,
                due_at: params.followUpAt,
                status: params.followUpTaskStatus ?? "open",
                completed_at:
                  (params.followUpTaskStatus ?? "open") === "completed"
                    ? new Date().toISOString()
                    : null,
              })
              .eq("id", existingTask.id))(),
          8000,
        );

        if (
          updateTaskError &&
          !isMissingNamedTableError(updateTaskError, "doctor_follow_up_tasks")
        ) {
          throw new Error(
            updateTaskError.message || "Failed to update the follow-up task.",
          );
        }
      } else {
        const { error: insertTaskError } = await withTimeout(
          (async () =>
            supabaseServer.from("doctor_follow_up_tasks").insert({
              doctor_user_id: params.doctorUserId,
              patient_user_id: appointment.appointment.patient_user_id,
              appointment_id: params.appointmentId,
              task_type: followUpTaskType,
              title: followUpTaskTitle,
              notes:
                params.followUpTaskNotes?.trim() ||
                params.carePlan?.trim() ||
                null,
              due_at: params.followUpAt,
              status: params.followUpTaskStatus ?? "open",
              completed_at:
                (params.followUpTaskStatus ?? "open") === "completed"
                  ? new Date().toISOString()
                  : null,
            }))(),
          8000,
        );

        if (
          insertTaskError &&
          !isMissingNamedTableError(insertTaskError, "doctor_follow_up_tasks")
        ) {
          throw new Error(
            insertTaskError.message || "Failed to create the follow-up task.",
          );
        }
      }
    } catch (error) {
      if (!isMissingNamedTableError(error, "doctor_follow_up_tasks")) {
        throw error;
      }
    }
  }

  const updatedDetail = await getDoctorConsultationDetail({
    doctorUserId: params.doctorUserId,
    appointmentId: params.appointmentId,
  });

  const doctorProfiles = await getProfiles([params.doctorUserId]);
  const doctorName = formatDoctorDisplayName(
    doctorProfiles.get(params.doctorUserId)?.full_name,
  );

  if (appointment.appointment.status !== updatedDetail.appointment.status) {
    try {
      await queueAppointmentStatusChangedNotification({
        appointmentId: params.appointmentId,
        patientUserId: updatedDetail.appointment.patient_user_id,
        doctorName,
        startsAt: updatedDetail.appointment.starts_at,
        consultationMode: updatedDetail.appointment.mode,
        previousStatus: appointment.appointment.status,
        nextStatus: updatedDetail.appointment.status,
      });
      await queueDoctorAppointmentStatusChangedNotification({
        appointmentId: params.appointmentId,
        doctorUserId: params.doctorUserId,
        patientUserId: updatedDetail.appointment.patient_user_id,
        doctorName,
        patientName: updatedDetail.appointment.patient_name,
        startsAt: updatedDetail.appointment.starts_at,
        consultationMode: updatedDetail.appointment.mode,
        previousStatus: appointment.appointment.status,
        nextStatus: updatedDetail.appointment.status,
      });
    } catch (notificationError) {
      console.error("Failed to queue consultation status notification.", {
        appointmentId: params.appointmentId,
        error:
          notificationError instanceof Error
            ? notificationError.message
            : "Unknown notification error.",
      });
    }

    try {
      await enqueueAppointmentGoogleCalendarSyncFromStatusChange({
        appointmentId: params.appointmentId,
        doctorUserId: params.doctorUserId,
        previousStatus: appointment.appointment.status,
        nextStatus: updatedDetail.appointment.status,
      });
    } catch (calendarSyncError) {
      console.error("Failed to queue Google Calendar consultation status sync.", {
        appointmentId: params.appointmentId,
        error:
          calendarSyncError instanceof Error
            ? calendarSyncError.message
            : "Unknown Google Calendar sync error.",
      });
    }
  }

  if (
    updatedDetail.notes_available &&
    updatedDetail.appointment.status === "completed" &&
    (appointment.appointment.status !== "completed" || hasNoteContent) &&
    updatedDetail.note?.updated_at
  ) {
    try {
      await queueCompletedConsultationPatientEmail({
        detail: updatedDetail,
        doctorName,
      });
    } catch (notificationError) {
      console.error("Failed to queue completed consultation patient email.", {
        appointmentId: params.appointmentId,
        error:
          notificationError instanceof Error
            ? notificationError.message
            : "Unknown notification error.",
      });
    }
  }

  invalidateDoctorWorkspaceCache(params.doctorUserId);

  return appointment.notes_available
    ? updatedDetail
    : {
        ...updatedDetail,
        notes_available: false,
        note: null,
      };
}

export async function sendDoctorPrescriptionToPatient(params: {
  doctorUserId: string;
  appointmentId: string;
  noteText?: string | null;
  presentingConcern?: string | null;
  clinicalObservations?: string | null;
  carePlan?: string | null;
  followUpAt?: string | null;
  medications?: DoctorPrescriptionMedicationInput[];
}): Promise<DoctorPrescriptionSendResult> {
  const detail = await getDoctorConsultationDetail({
    doctorUserId: params.doctorUserId,
    appointmentId: params.appointmentId,
  });

  if (detail.appointment.status === "no_show") {
    throw new Error(DOCTOR_UNATTENDED_PRESCRIPTION_ERROR);
  }

  const patientEmail = detail.appointment.patient_email?.trim() || null;

  if (!patientEmail) {
    throw new Error(
      "This patient doesn't have a registered email address yet.",
    );
  }

  const medications = (params.medications ?? [])
    .map((entry) => ({
      medicine: entry.medicine.trim(),
      dosage: entry.dosage.trim(),
      frequency: entry.frequency.trim(),
      duration: entry.duration.trim(),
    }))
    .filter((entry) =>
      [entry.medicine, entry.dosage, entry.frequency, entry.duration].some(
        (value) => value.length > 0,
      ),
    );

  const hasContent = Boolean(
    params.noteText?.trim() ||
    params.presentingConcern?.trim() ||
    params.clinicalObservations?.trim() ||
    params.carePlan?.trim() ||
    params.followUpAt ||
    medications.length > 0,
  );

  if (!hasContent) {
    throw new Error(
      "Add prescription details before sending them to the patient.",
    );
  }

  const savedPrescriptionNote = await persistSentPrescriptionAsConsultationNote({
    detail,
    doctorUserId: params.doctorUserId,
    appointmentId: params.appointmentId,
    noteText: params.noteText,
    presentingConcern: params.presentingConcern,
    clinicalObservations: params.clinicalObservations,
    carePlan: params.carePlan,
    followUpAt: params.followUpAt,
    medications,
  });
  const prescriptionEvent = await getPrescriptionNotificationEvent({
    patientUserId: detail.appointment.patient_user_id,
    appointmentId: params.appointmentId,
  });
  const savedMedications = getPrescriptionMedicationRowsFromNote(
    savedPrescriptionNote,
  );

  const prescriptionNotificationResult =
    await queuePatientPrescriptionPdfNotification({
      appointmentId: params.appointmentId,
      patientUserId: detail.appointment.patient_user_id,
      patientEmail,
      patientName: detail.appointment.patient_name,
      doctorName: detail.appointment.doctor_name,
      prescriptionEvent,
      prescriptionUpdatedAt: savedPrescriptionNote.updated_at,
      appointmentType: detail.appointment.appointment_type,
      startsAt: detail.appointment.starts_at,
      endsAt: detail.appointment.ends_at,
      consultationMode: detail.appointment.mode,
      locationLabel: detail.appointment.location_label,
      bookingNote: detail.appointment.booking_notes,
      presentingConcern: savedPrescriptionNote.presenting_concern,
      clinicalObservations: savedPrescriptionNote.clinical_observations,
      carePlan: savedPrescriptionNote.care_plan,
      additionalNotes: savedPrescriptionNote.note_text,
      followUpAt: savedPrescriptionNote.follow_up_at,
      medications: savedMedications,
    });

  try {
    await dispatchQueuedEmailNotifications({
      notificationIds: getQueuedEmailNotificationIds([
        prescriptionNotificationResult,
      ]),
      warningMessage: "Prescription email was not sent immediately.",
      metadata: {
        appointmentId: params.appointmentId,
        patientUserId: detail.appointment.patient_user_id,
      },
    });
  } catch (dispatchError) {
    console.error("Failed to dispatch prescription email immediately.", {
      appointmentId: params.appointmentId,
      error:
        dispatchError instanceof Error
          ? dispatchError.message
          : "Unknown email dispatch error.",
    });
  }

  invalidateDoctorWorkspaceCache(params.doctorUserId);

  return {
    queued: true,
    patient_email: patientEmail,
  };
}

export async function rescheduleDoctorAppointment(params: {
  doctorUserId: string;
  appointmentId: string;
  startsAt: string;
  endsAt: string;
  reason?: string | null;
  notifyPatient?: boolean;
  notifyDoctor?: boolean;
}): Promise<DoctorAppointmentRescheduleData> {
  const { data: appointment, error: appointmentError } = await withTimeout(
    (async () =>
      supabaseServer
        .from("appointments")
        .select(
          "id, patient_user_id, slot_id, starts_at, ends_at, mode, status, booking_notes",
        )
        .eq("id", params.appointmentId)
        .eq("doctor_user_id", params.doctorUserId)
        .maybeSingle<RawDoctorAppointmentRescheduleRecord>())(),
    8000,
  );

  if (appointmentError) {
    throw new Error(
      appointmentError.message || "Failed to load the appointment.",
    );
  }

  if (!appointment) {
    throw new Error("appointment_id was not found.");
  }

  if (!canDoctorRescheduleAppointment(appointment)) {
    throw new Error(
      "Only future requested or confirmed appointments can be rescheduled.",
    );
  }

  const startsAtMs = getTimestampMs(params.startsAt);
  const endsAtMs = getTimestampMs(params.endsAt);

  if (startsAtMs <= 0 || endsAtMs <= 0 || endsAtMs <= startsAtMs) {
    throw new Error("Please choose a valid future start and end time.");
  }

  if (startsAtMs <= Date.now()) {
    throw new Error("Appointments can only be rescheduled to a future time.");
  }

  if (
    appointment.starts_at === params.startsAt &&
    appointment.ends_at === params.endsAt
  ) {
    return getDoctorAppointmentRescheduleData({
      doctorUserId: params.doctorUserId,
      appointmentId: params.appointmentId,
    });
  }

  const [currentSlotResult, overlappingSlotsResult] = await Promise.all([
    appointment.slot_id
      ? withTimeout(
          (async () =>
            supabaseServer
              .from("doctor_availability_slots")
              .select(
                "id, doctor_user_id, starts_at, ends_at, mode, status, location_label, meeting_provider",
              )
              .eq("id", appointment.slot_id)
              .eq("doctor_user_id", params.doctorUserId)
              .maybeSingle<RawSlotRecord>())(),
          8000,
        )
      : Promise.resolve({ data: null, error: null }),
    withTimeout(
      (async () =>
        supabaseServer
          .from("doctor_availability_slots")
          .select(
            "id, doctor_user_id, starts_at, ends_at, mode, status, location_label, meeting_provider",
          )
          .eq("doctor_user_id", params.doctorUserId)
          .lt("starts_at", params.endsAt)
          .gt("ends_at", params.startsAt))(),
      8000,
    ),
  ]);

  if (currentSlotResult.error) {
    throw new Error(
      currentSlotResult.error.message || "Failed to load the current slot.",
    );
  }

  if (overlappingSlotsResult.error) {
    throw new Error(
      overlappingSlotsResult.error.message ||
        "Failed to validate the new schedule.",
    );
  }

  const currentSlot = currentSlotResult.data ?? null;
  const overlappingSlots = (overlappingSlotsResult.data ??
    []) as RawSlotRecord[];
  const conflictingBookedSlot = overlappingSlots.find(
    (slot) => slot.status === "booked" && slot.id !== appointment.slot_id,
  );

  if (conflictingBookedSlot) {
    throw new Error(
      "The selected time overlaps with another booked appointment.",
    );
  }

  const replaceableSlotIds = overlappingSlots
    .filter(
      (slot) => slot.id !== appointment.slot_id && slot.status !== "booked",
    )
    .map((slot) => slot.id);

  if (replaceableSlotIds.length > 0) {
    const { error: deleteError } = await withTimeout(
      (async () =>
        supabaseServer
          .from("doctor_availability_slots")
          .delete()
          .in("id", replaceableSlotIds)
          .eq("doctor_user_id", params.doctorUserId))(),
      8000,
    );

    if (deleteError) {
      throw new Error(
        deleteError.message || "Failed to prepare the new appointment time.",
      );
    }
  }

  if (currentSlot) {
    const { error: reopenError } = await withTimeout(
      (async () =>
        supabaseServer
          .from("doctor_availability_slots")
          .update({ status: "available" })
          .eq("id", currentSlot.id)
          .eq("doctor_user_id", params.doctorUserId))(),
      8000,
    );

    if (reopenError) {
      throw new Error(
        reopenError.message || "Failed to reopen the current appointment slot.",
      );
    }
  }

  const { data: targetSlot, error: targetSlotError } = await withTimeout(
    (async () =>
      supabaseServer
        .from("doctor_availability_slots")
        .insert({
          doctor_user_id: params.doctorUserId,
          starts_at: params.startsAt,
          ends_at: params.endsAt,
          mode: appointment.mode,
          status: "booked",
          location_label: currentSlot?.location_label?.trim() || "Online",
          meeting_provider: currentSlot?.meeting_provider?.trim() || null,
          metadata: {},
        })
        .select(
          "id, doctor_user_id, starts_at, ends_at, mode, status, location_label, meeting_provider",
        )
        .single<RawSlotRecord>())(),
    8000,
  );

  if (targetSlotError || !targetSlot) {
    throw new Error(
      targetSlotError?.message || "Failed to reserve the new appointment slot.",
    );
  }

  const { error: updateAppointmentError } = await withTimeout(
    (async () =>
      supabaseServer
        .from("appointments")
        .update({
          slot_id: targetSlot.id,
          starts_at: targetSlot.starts_at,
          ends_at: targetSlot.ends_at,
          mode: targetSlot.mode,
          updated_at: new Date().toISOString(),
        })
        .eq("id", params.appointmentId)
        .eq("doctor_user_id", params.doctorUserId))(),
    8000,
  );

  if (updateAppointmentError) {
    throw new Error(
      updateAppointmentError.message || "Failed to reschedule the appointment.",
    );
  }

  invalidateDoctorDirectoryCache();
  invalidateDoctorWorkspaceCache(params.doctorUserId);
  invalidateAdminWorkspaceCache();

  const [profiles, authUsers] = await Promise.all([
    getProfiles([appointment.patient_user_id, params.doctorUserId]),
    getAuthUsers([appointment.patient_user_id, params.doctorUserId]),
  ]);

  const patientName =
    authUsers.get(appointment.patient_user_id)?.full_name?.trim() ||
    profiles.get(appointment.patient_user_id)?.full_name?.trim() ||
    "SheHealy patient";
  const doctorName = formatDoctorDisplayName(
    authUsers.get(params.doctorUserId)?.full_name?.trim() ||
      profiles.get(params.doctorUserId)?.full_name?.trim() ||
      "SheHealy doctor",
  );

  try {
    const notificationResults = await queueAppointmentRescheduledNotifications({
      appointmentId: params.appointmentId,
      patientUserId: appointment.patient_user_id,
      doctorUserId: params.doctorUserId,
      patientName,
      doctorName,
      previousStartsAt: appointment.starts_at,
      nextStartsAt: targetSlot.starts_at,
      consultationMode: targetSlot.mode,
      notifyPatient: params.notifyPatient,
      notifyDoctor: params.notifyDoctor,
    });
    const notificationIds = notificationResults.flatMap((result) =>
      result.recordId ? [result.recordId] : [],
    );

    if (notificationIds.length > 0) {
      const dispatchResult =
        await dispatchEmailNotificationsByIds(notificationIds);

      if (dispatchResult.failed > 0 || dispatchResult.suppressed > 0) {
        console.warn(
          "Rescheduled appointment notifications were not all sent.",
          {
            appointmentId: params.appointmentId,
            dispatchResult,
          },
        );
      }
    }
  } catch (notificationError) {
    console.error(
      "Failed to queue or dispatch appointment rescheduled notifications.",
      {
        appointmentId: params.appointmentId,
        error:
          notificationError instanceof Error
            ? notificationError.message
            : "Unknown notification error.",
        reason: params.reason ?? null,
      },
    );
  }

  if (appointment.status === "confirmed") {
    try {
      await queueAppointmentGoogleCalendarSyncJob({
        appointmentId: params.appointmentId,
        doctorUserId: params.doctorUserId,
        action: "upsert",
      });
    } catch (calendarSyncError) {
      console.error("Failed to queue Google Calendar reschedule sync.", {
        appointmentId: params.appointmentId,
        error:
          calendarSyncError instanceof Error
            ? calendarSyncError.message
            : "Unknown Google Calendar sync error.",
      });
    }
  }

  return getDoctorAppointmentRescheduleData({
    doctorUserId: params.doctorUserId,
    appointmentId: params.appointmentId,
  });
}

export async function updateDoctorPatientCareStatus(params: {
  doctorUserId: string;
  patientUserId: string;
  latestAppointmentId?: string | null;
  careStatus?: DoctorCareStatus | null;
  notes?: string | null;
  nextReviewDueAt?: string | null;
  markReviewed?: boolean;
}): Promise<DoctorPatientCareStatusDetail> {
  const existingStatus = (
    await listCareStatusesByPatientIds(params.doctorUserId, [
      params.patientUserId,
    ])
  ).get(params.patientUserId);

  const payload = {
    doctor_user_id: params.doctorUserId,
    patient_user_id: params.patientUserId,
    latest_appointment_id:
      params.latestAppointmentId ??
      existingStatus?.latest_appointment_id ??
      null,
    care_status:
      params.careStatus ??
      existingStatus?.care_status ??
      ("ongoing_care" as DoctorCareStatus),
    notes:
      params.notes !== undefined
        ? params.notes?.trim() || null
        : (existingStatus?.notes ?? null),
    next_review_due_at:
      params.nextReviewDueAt !== undefined
        ? params.nextReviewDueAt
        : (existingStatus?.next_review_due_at ?? null),
    last_reviewed_at:
      params.markReviewed === false
        ? (existingStatus?.last_reviewed_at ?? null)
        : new Date().toISOString(),
  };

  const { data, error } = await withTimeout(
    (async () =>
      supabaseServer
        .from("doctor_patient_care_statuses")
        .upsert(payload, {
          onConflict: "doctor_user_id,patient_user_id",
        })
        .select("care_status, notes, last_reviewed_at, next_review_due_at")
        .single<{
          care_status: DoctorCareStatus;
          notes: string | null;
          last_reviewed_at: string | null;
          next_review_due_at: string | null;
        }>())(),
    8000,
  );

  if (error) {
    throw new Error(error.message || "Failed to update patient care status.");
  }

  invalidateDoctorWorkspaceCache(params.doctorUserId);

  return {
    status: data.care_status,
    notes: data.notes,
    last_reviewed_at: data.last_reviewed_at,
    next_review_due_at: data.next_review_due_at,
  };
}

export async function listDoctorsForAdmin(): Promise<
  Array<{
    user_id: string;
    full_name: string;
    slug: string;
    license_number: string;
    years_experience: number;
    verification_status: "pending" | "verified" | "rejected";
    is_accepting_patients: boolean;
    terminated: boolean;
    fee_amount: number | null;
    fee_currency: string | null;
  }>
> {
  const { data, error } = await withTimeout(
    (async () =>
      supabaseServer
        .from("doctor_profiles")
        .select(
          "user_id, slug, license_number, years_experience, verification_status, is_accepting_patients, fee_amount, fee_currency",
        )
        .order("created_at", { ascending: false }))(),
    8000,
  );

  if (error) {
    throw new Error(
      error.message || "Failed to load doctors for admin review.",
    );
  }

  const doctorProfiles = (data ?? []) as Array<{
    user_id: string;
    slug: string;
    license_number: string;
    years_experience: number;
    verification_status: "pending" | "verified" | "rejected";
    is_accepting_patients: boolean;
    fee_amount: number | null;
    fee_currency: string | null;
  }>;

  const profiles = await getProfiles(
    doctorProfiles.map((entry) => entry.user_id),
  );

  return doctorProfiles.map((entry) => ({
    ...entry,
    full_name: formatDoctorDisplayName(
      profiles.get(entry.user_id)?.full_name,
      "Doctor",
    ),
    terminated: !entry.is_accepting_patients,
  }));
}

export async function updateDoctorVerificationStatus(params: {
  doctorUserId: string;
  verificationStatus: "pending" | "verified" | "rejected";
}): Promise<void> {
  const { error } = await withTimeout(
    (async () =>
      supabaseServer
        .from("doctor_profiles")
        .update({
          verification_status: params.verificationStatus,
          verified_at:
            params.verificationStatus === "verified"
              ? new Date().toISOString()
              : null,
        })
        .eq("user_id", params.doctorUserId))(),
    8000,
  );

  if (error) {
    throw new Error(error.message || "Failed to update doctor verification.");
  }

  invalidateDoctorDirectoryCache();
}

export async function terminateDoctorProfile(params: {
  doctorUserId: string;
}): Promise<void> {
  const { error } = await withTimeout(
    (async () =>
      supabaseServer
        .from("doctor_profiles")
        .update({
          is_accepting_patients: false,
        })
        .eq("user_id", params.doctorUserId))(),
    8000,
  );

  if (error) {
    throw new Error(error.message || "Failed to terminate doctor access.");
  }

  invalidateDoctorDirectoryCache();
}

export async function restoreDoctorProfile(params: {
  doctorUserId: string;
}): Promise<void> {
  const { error } = await withTimeout(
    (async () =>
      supabaseServer
        .from("doctor_profiles")
        .update({
          is_accepting_patients: true,
        })
        .eq("user_id", params.doctorUserId))(),
    8000,
  );

  if (error) {
    throw new Error(error.message || "Failed to re-enable doctor access.");
  }

  invalidateDoctorDirectoryCache();
}
