import { unstable_cache } from "next/cache";

import { supabaseServer } from "@/lib/supabase-server";
import { withTimeout } from "@/lib/withTimeout";
import { invalidateAdminWorkspaceCache } from "@/src/features/admin/lib/adminPortal";
import {
  buildHealerBrief,
  formatAppointmentStatusLabel,
  formatCareStatusLabel,
  formatModeLabel,
  formatTaskTypeLabel,
  getTimestampMs,
  pickLatestTimestamp,
  truncateText,
} from "@/src/features/healer/lib/healerPortalHelpers";
import { isAllowedHealerAppointmentStatusTransition } from "@/src/features/healer/lib/healerAppointmentTransitions";
import {
  buildHealerDocumentationPendingNotification,
  buildHealerFollowUpNotification,
  buildHealerHealieAttentionNotification,
} from "@/src/features/healer/lib/healerPortalNotifications";
import {
  HEALER_WORKSPACE_REVALIDATE_SECONDS,
  getHealerWorkspaceTag,
  invalidateHealerWorkspaceCache,
} from "@/src/features/healer/lib/healerWorkspaceCache";
import {
  computeAgeFromDateOfBirth,
  formatHealieGenderLabel,
  type HealieConsultationGender,
} from "@/src/features/healie/lib/healieProfile";
import { getHealerProfileByUserId } from "@/src/features/healer/lib/healerAuth";
import { createHealerProfilePhotoSignedUrl } from "@/src/features/healer/lib/healerPhotos";
import { createHealieProfilePhotoSignedUrl } from "@/src/features/healie/lib/healiePhotos";
import {
  dispatchEmailNotificationsByIds,
  queueAppointmentRescheduledNotifications,
  queueAppointmentStatusChangedNotification,
  queueConsultationNoteAvailableNotification,
  queueHealerAppointmentStatusChangedNotification,
  queueHealiePrescriptionPdfNotification,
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
  invalidateHealerDirectoryCache,
  normalizeLegacyAvailableSlots,
  type HealerConsultationMode,
} from "@/src/shared/lib/healers";
import {
  ensureRecurringAvailabilitySlots,
  getHealerRecurringAvailabilityRule as loadHealerRecurringAvailabilityRule,
  upsertHealerRecurringAvailabilityRule,
  type HealerRecurringAvailabilityRule,
} from "@/src/shared/lib/healerRecurringAvailability";
import {
  formatHealerDisplayName,
  type HealerSalutation,
} from "@/src/shared/lib/healerName";
import {
  getUserDirectoryEntries,
  type UserDirectoryEntry,
} from "@/src/shared/lib/userDirectory";
import { parsePrescriptionMedicationRows } from "@/src/features/healer/lib/prescriptions";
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

export type HealerAvailabilitySlot = {
  id: string;
  starts_at: string;
  ends_at: string;
  mode: HealerConsultationMode;
  status: "available" | "blocked" | "booked" | "cancelled";
  location_label: string | null;
  meeting_provider: string | null;
};

export type { HealerRecurringAvailabilityRule };
export { invalidateHealerWorkspaceCache };

export type HealerAssignedHealie = {
  healie_user_id: string;
  healie_name: string;
  healie_photo_url: string | null;
  healie_email: string | null;
  healie_age: number | null;
  healie_gender: string | null;
  healie_phone_number: string | null;
  latest_appointment: {
    id: string;
    starts_at: string;
    status: string;
    mode: HealerConsultationMode;
  };
  latest_assessment_summary: string | null;
  latest_assessment_at: string | null;
  latest_chat_severity: string | null;
  latest_chat_escalation: boolean;
  care_status: HealerCareStatus;
  care_status_note: string | null;
  last_reviewed_at: string | null;
  next_review_due_at: string | null;
  open_follow_up_count: number;
  due_follow_up_count: number;
  last_contact_at: string | null;
  healer_brief: HealerHealieBrief;
};

export type HealerCareStatus =
  | "new_healie"
  | "ongoing_care"
  | "high_attention"
  | "awaiting_response"
  | "completed_care";

export type HealerFollowUpTaskType =
  | "check_in"
  | "medication_review"
  | "reassess_sleep"
  | "follow_up_visit"
  | "care_plan_review"
  | "custom";

export type HealerFollowUpTaskStatus = "open" | "completed" | "cancelled";

export type HealerAppointmentOutcome =
  | "routine_follow_up"
  | "requires_follow_up"
  | "referred_out"
  | "self_help_plan_given"
  | "urgent_review_needed";

export type HealerPrescriptionStatus = "draft" | "finalized";

export type HealerHealieBrief = {
  summary: string | null;
  risk_flags: string[];
  snapshot_points: string[];
  since_last_visit: string | null;
  latest_chat_severity: string | null;
  latest_chat_escalation: boolean;
  last_chat_activity_at: string | null;
};

export type HealerHealieTimelineEvent = {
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

export type HealerFollowUpTask = {
  id: string;
  appointment_id: string | null;
  task_type: HealerFollowUpTaskType;
  title: string;
  notes: string | null;
  due_at: string;
  status: HealerFollowUpTaskStatus;
  completed_at: string | null;
  created_at: string;
  updated_at: string;
};

export type HealerHealieCareStatusDetail = {
  status: HealerCareStatus;
  notes: string | null;
  last_reviewed_at: string | null;
  next_review_due_at: string | null;
};

export type HealerConsultationNote = {
  id: string;
  note_text: string | null;
  prescription_text: string | null;
  follow_up_plan: string | null;
  presenting_concern: string | null;
  clinical_observations: string | null;
  care_plan: string | null;
  follow_up_at: string | null;
  appointment_outcome: HealerAppointmentOutcome | null;
  prescription_status: HealerPrescriptionStatus;
  finalized_at: string | null;
  prescription_sent_at: string | null;
  created_at: string;
  updated_at: string;
};

export type HealerConsultationDetail = {
  appointment: {
    id: string;
    healie_user_id: string;
    healie_name: string;
    healie_photo_url: string | null;
    healie_email: string | null;
    healie_age: number | null;
    healie_gender: string | null;
    healie_phone_number: string | null;
    healer_name: string;
    healer_email: string | null;
    healer_photo_url: string | null;
    starts_at: string;
    ends_at: string | null;
    created_at: string;
    duration_minutes: number | null;
    mode: HealerConsultationMode;
    status: string;
    can_reschedule: boolean;
    appointment_type: string;
    payment_badge: HealerAppointmentPaymentBadge | null;
    location_label: string | null;
    meeting_provider: string | null;
    booking_notes: string | null;
  };
  video_access: AppointmentVideoAccessState;
  latest_assessment_summary: string | null;
  latest_assessment_at: string | null;
  healer_brief: HealerHealieBrief;
  note: HealerConsultationNote | null;
  care_status: HealerHealieCareStatusDetail | null;
  follow_up_tasks: HealerFollowUpTask[];
  timeline: HealerHealieTimelineEvent[];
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

export type HealerHealieProfileDetail = {
  healie: {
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
  healer_brief: HealerHealieBrief;
  care_status: HealerHealieCareStatusDetail | null;
  consultations: Array<{
    id: string;
    starts_at: string;
    ends_at: string | null;
    mode: HealerConsultationMode;
    status: string;
    booking_notes: string | null;
  }>;
  follow_up_tasks: HealerFollowUpTask[];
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

export type HealerPrescriptionMedicationInput = {
  medicine: string;
  dosage: string;
  frequency: string;
  duration: string;
};

export type HealerPrescriptionSendResult = {
  queued: boolean;
  healie_email: string;
};

export const HEALER_UNATTENDED_PRESCRIPTION_ERROR =
  "Prescription generation is only allowed for completed or attended consultations.";

export type HealerDashboardActionItem = {
  id: string;
  title: string;
  meta: string;
  href: string;
  tone?: "default" | "attention" | "positive";
};

export type HealerAppointmentPaymentBadge = {
  label: string;
  tone: "success" | "pending" | "danger" | "muted";
};

export type HealerDashboardScheduleAppointment = {
  id: string;
  healie_user_id: string;
  healie_name: string;
  healie_photo_url: string | null;
  starts_at: string;
  ends_at: string | null;
  duration_minutes: number | null;
  status: string;
  can_reschedule: boolean;
  consultation_mode: HealerConsultationMode;
  appointment_type: string;
  payment_badge: HealerAppointmentPaymentBadge | null;
  href: string;
};

export type HealerNotification = PersistedUserNotification & {
  kind: string;
  tone: "default" | "attention" | "positive";
};

export type HealerDashboardData = {
  availability_count: number;
  assigned_healies_count: number;
  upcoming_consultations_count: number;
  pending_consultations_count: number;
  confirmed_appointments_count: number;
  follow_ups_due_count: number;
  follow_up_healies_due_count: number;
  notes_pending_count: number;
  high_attention_healies_count: number;
  today_consultations_count: number;
  pending_schedule: HealerDashboardScheduleAppointment[];
  today_schedule: HealerDashboardScheduleAppointment[];
  upcoming_schedule: HealerDashboardScheduleAppointment[];
  pending_notes_schedule: HealerDashboardScheduleAppointment[];
  today_consultations: HealerDashboardActionItem[];
  due_follow_ups: HealerDashboardActionItem[];
  healies_requiring_review: HealerDashboardActionItem[];
};

export class HealerAppointmentTransitionError extends Error {
  statusCode: number;

  constructor(message: string, statusCode = 400) {
    super(message);
    this.name = "HealerAppointmentTransitionError";
    this.statusCode = statusCode;
  }
}

export type HealerAppointmentsIndexResponse = {
  generated_at: string;
  healer_name: string;
  summary: {
    all_count: number;
    upcoming_count: number;
    today_count: number;
    past_count: number;
    completed_count: number;
    cancelled_count: number;
  };
  appointments: HealerDashboardScheduleAppointment[];
};

export type HealerAppointmentRescheduleData = {
  appointment: {
    id: string;
    healie_user_id: string;
    healie_name: string;
    healie_photo_url: string | null;
    healer_name: string;
    starts_at: string;
    ends_at: string | null;
    duration_minutes: number | null;
    status: string;
    can_reschedule: boolean;
    consultation_mode: HealerConsultationMode;
    appointment_type: string;
    location_label: string | null;
    meeting_provider: string | null;
    href: string;
  };
};

type RawSlotRecord = HealerAvailabilitySlot & {
  healer_user_id: string;
};

type RawHealerAppointmentRecord = {
  id: string;
  healie_user_id: string;
  starts_at: string;
  ends_at: string | null;
  mode: HealerConsultationMode;
  status: string;
  booking_notes: string | null;
};

type RawHealerConsultationAppointmentRecord = RawHealerAppointmentRecord & {
  slot_id: string | null;
  created_at: string;
};

type RawHealerAppointmentRescheduleRecord = RawHealerAppointmentRecord & {
  slot_id: string | null;
};

type RawHealerNotificationAppointmentRecord = RawHealerAppointmentRecord & {
  created_at: string;
  updated_at: string;
};

type ProfileRecord = {
  id: string;
  full_name: string | null;
};

type AuthUserLookup = UserDirectoryEntry;

type HealieConsultationProfileRecord = {
  user_id: string;
  photo_path: string | null;
  date_of_birth: string | null;
  gender: HealieConsultationGender | null;
  gender_self_describe: string | null;
  phone_number: string | null;
};

let healieProfilesSupportConsultationFields = true;
let healieProfilesSupportPhotoPath = true;

type AssessmentSessionLookup = {
  id: string;
  healie_user_id: string;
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
  healer_user_id: string;
  healie_user_id: string;
  note_text: string | null;
  prescription_text: string | null;
  follow_up_plan: string | null;
  presenting_concern: string | null;
  clinical_observations: string | null;
  care_plan: string | null;
  follow_up_at: string | null;
  appointment_outcome: HealerAppointmentOutcome | null;
  prescription_status: HealerPrescriptionStatus;
  finalized_at: string | null;
  prescription_sent_at: string | null;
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
  healie_user_id: string;
  latest_appointment_id: string | null;
  care_status: HealerCareStatus;
  notes: string | null;
  last_reviewed_at: string | null;
  next_review_due_at: string | null;
};

type FollowUpTaskRecord = {
  id: string;
  healie_user_id: string;
  appointment_id: string | null;
  task_type: HealerFollowUpTaskType;
  title: string;
  notes: string | null;
  due_at: string;
  status: HealerFollowUpTaskStatus;
  completed_at: string | null;
  created_at: string;
  updated_at: string;
};

type ChatSessionLookup = {
  id: string;
  healie_user_id: string;
  created_at: string;
  last_message_at: string | null;
  context_summary: string | null;
};

type ChatMessageLookup = {
  chat_session_id: string;
  sender_role: "assistant" | "healie";
  content: string;
  created_at: string;
  risk_level: string | null;
  escalation_recommended: boolean | null;
};

type HealieAssessmentContext = {
  latest_summary: string | null;
  latest_timestamp: string | null;
  latest_signals: AssessmentSignalSnapshot | null;
  previous_signals: AssessmentSignalSnapshot | null;
};

type HealieChatContext = {
  preview: string | null;
  latest_chat_severity: string | null;
  latest_chat_escalation: boolean;
  last_chat_activity_at: string | null;
};

function isMissingConsultationNotesTableError(error: unknown): boolean {
  return (
    error instanceof Error &&
    error.message.includes(
      "Could not find the table 'public.healer_consultation_notes'",
    )
  );
}

function isMissingHealieConsultationProfileColumnError(
  error: {
    message?: string | null;
    details?: string | null;
  } | null,
): boolean {
  const combinedMessage =
    `${error?.message ?? ""} ${error?.details ?? ""}`.toLowerCase();

  return (
    combinedMessage.includes("healie_profiles.date_of_birth") ||
    combinedMessage.includes("healie_profiles.gender") ||
    combinedMessage.includes("healie_profiles.gender_self_describe") ||
    combinedMessage.includes("healie_profiles.phone_number") ||
    combinedMessage.includes("column date_of_birth does not exist") ||
    combinedMessage.includes("column gender does not exist") ||
    combinedMessage.includes("column gender_self_describe does not exist") ||
    combinedMessage.includes("column phone_number does not exist")
  );
}

function isMissingHealieProfilePhotoColumnError(
  error: {
    message?: string | null;
    details?: string | null;
  } | null,
): boolean {
  const combinedMessage =
    `${error?.message ?? ""} ${error?.details ?? ""}`.toLowerCase();

  return (
    combinedMessage.includes("healie_profiles.photo_path") ||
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

async function getHealerSalutations(
  userIds: string[],
): Promise<Map<string, HealerSalutation>> {
  const uniqueUserIds = [...new Set(userIds.filter(Boolean))];

  if (uniqueUserIds.length === 0) {
    return new Map();
  }

  const { data, error } = await withTimeout(
    (async () =>
      supabaseServer
        .from("healer_profiles")
        .select("user_id, salutation")
        .in("user_id", uniqueUserIds))(),
    8000,
  );

  if (error) {
    throw new Error(error.message || "Failed to load healer salutations.");
  }

  return new Map(
    ((data ?? []) as Array<{
      user_id: string;
      salutation: HealerSalutation;
    }>).map((entry) => [entry.user_id, entry.salutation]),
  );
}

async function getHealieConsultationProfiles(
  userIds: string[],
): Promise<Map<string, HealieConsultationProfileRecord>> {
  const uniqueUserIds = [...new Set(userIds)];

  if (uniqueUserIds.length === 0) {
    return new Map();
  }

  if (healieProfilesSupportConsultationFields) {
    const selectColumns = healieProfilesSupportPhotoPath
      ? "user_id, photo_path, date_of_birth, gender, gender_self_describe, phone_number"
      : "user_id, date_of_birth, gender, gender_self_describe, phone_number";
    const { data, error } = await withTimeout(
      (async () =>
        supabaseServer
          .from("healie_profiles")
          .select(selectColumns)
          .in("user_id", uniqueUserIds))(),
      8000,
    );

    if (!error) {
      return new Map(
        (
          (data ?? []) as unknown as Array<
            Omit<HealieConsultationProfileRecord, "photo_path"> &
              Partial<Pick<HealieConsultationProfileRecord, "photo_path">>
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
      healieProfilesSupportPhotoPath &&
      isMissingHealieProfilePhotoColumnError(error)
    ) {
      healieProfilesSupportPhotoPath = false;
      return getHealieConsultationProfiles(uniqueUserIds);
    }

    if (!isMissingHealieConsultationProfileColumnError(error)) {
      throw new Error(
        error.message || "Failed to load healie consultation profiles.",
      );
    }

    healieProfilesSupportConsultationFields = false;
  }

  return new Map();
}

async function createHealiePhotoUrlById(
  consultationProfiles: Map<string, HealieConsultationProfileRecord>,
): Promise<Map<string, string>> {
  const entries = await Promise.all(
    [...consultationProfiles.entries()].map(
      async ([healieUserId, profile]) => {
        const photoUrl = await createHealieProfilePhotoSignedUrl(
          profile.photo_path,
        );

        return [healieUserId, photoUrl] as const;
      },
    ),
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
  detail: HealerConsultationDetail;
  healerUserId: string;
  appointmentId: string;
  noteText?: string | null;
  presentingConcern?: string | null;
  clinicalObservations?: string | null;
  carePlan?: string | null;
  followUpAt?: string | null;
  medications: HealerPrescriptionMedicationInput[];
}): Promise<ConsultationNoteRecord> {
  const existingNote = params.detail.note;
  const prescriptionText = formatPrescriptionTextFromMedicationPayload(
    params.medications,
  );
  const finalizedAt = new Date().toISOString();

  const { data, error } = await withTimeout(
    (async () =>
      supabaseServer
        .from("healer_consultation_notes")
        .upsert(
          {
            appointment_id: params.appointmentId,
            healer_user_id: params.healerUserId,
            healie_user_id: params.detail.appointment.healie_user_id,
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
            prescription_status: "finalized",
            finalized_at: finalizedAt,
            prescription_sent_at: finalizedAt,
          },
          {
            onConflict: "appointment_id",
          },
        )
        .select(
          "id, appointment_id, healer_user_id, healie_user_id, note_text, prescription_text, follow_up_plan, presenting_concern, clinical_observations, care_plan, follow_up_at, appointment_outcome, prescription_status, finalized_at, prescription_sent_at, created_at, updated_at",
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
  note: HealerConsultationNote,
): HealerPrescriptionMedicationInput[] {
  return parsePrescriptionMedicationRows(note.prescription_text).map((row) => ({
    medicine: row.medicine.trim(),
    dosage: row.dosage.trim(),
    frequency: row.frequency.trim(),
    duration: row.duration.trim(),
  }));
}

function hasPrescriptionPdfContent(note: HealerConsultationNote): boolean {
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
  healieUserId: string;
  appointmentId: string;
}): Promise<"created" | "updated"> {
  const priorPrescriptionEmails = await listHealiePrescriptionEmailHistory({
    healieUserId: params.healieUserId,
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

async function queueCompletedConsultationHealieEmail(params: {
  detail: HealerConsultationDetail;
  healerName: string;
}): Promise<void> {
  const note = params.detail.note;

  if (!note) {
    return;
  }

  const healieEmail = params.detail.appointment.healie_email?.trim() || null;
  const medications = getPrescriptionMedicationRowsFromNote(note);
  const prescriptionEvent = await getPrescriptionNotificationEvent({
    healieUserId: params.detail.appointment.healie_user_id,
    appointmentId: params.detail.appointment.id,
  });
  const shouldSendPrescriptionPdf =
    Boolean(healieEmail) &&
    (hasPrescriptionPdfContent(note) || medications.length > 0);

  if (shouldSendPrescriptionPdf && healieEmail) {
    const result = await queueHealiePrescriptionPdfNotification({
      appointmentId: params.detail.appointment.id,
      healieUserId: params.detail.appointment.healie_user_id,
      healieEmail,
      healieName: params.detail.appointment.healie_name,
      healerName: params.healerName,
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
        healieUserId: params.detail.appointment.healie_user_id,
      },
    });
    return;
  }

  if (!hasStructuredConsultationNoteContent(note)) {
    return;
  }

  const result = await queueConsultationNoteAvailableNotification({
    appointmentId: params.detail.appointment.id,
    healieUserId: params.detail.appointment.healie_user_id,
    healieName: params.detail.appointment.healie_name,
    healieEmail,
    healerName: params.healerName,
    startsAt: params.detail.appointment.starts_at,
    followUpPlan: note.follow_up_plan ?? null,
    noteUpdatedAt: note.updated_at,
  });

  await dispatchQueuedEmailNotifications({
    notificationIds: getQueuedEmailNotificationIds([result]),
    warningMessage: "Completed consultation note email was not sent.",
    metadata: {
      appointmentId: params.detail.appointment.id,
      healieUserId: params.detail.appointment.healie_user_id,
    },
  });
}

async function listHealiePrescriptionEmailHistory(params: {
  healieUserId: string;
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
        .eq("recipient_user_id", params.healieUserId)
        .eq("recipient_role", "healie")
        .eq("template_key", "healie_prescription_pdf")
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
  appointment: RawHealerAppointmentRecord;
  healieName: string;
  healiePhotoUrl: string | null;
  appointmentType: string;
  paymentStatus?: AppointmentPaymentStatus | null;
}): HealerDashboardScheduleAppointment {
  return {
    id: params.appointment.id,
    healie_user_id: params.appointment.healie_user_id,
    healie_name: params.healieName,
    healie_photo_url: params.healiePhotoUrl,
    starts_at: params.appointment.starts_at,
    ends_at: params.appointment.ends_at,
    duration_minutes: getAppointmentDurationMinutes(
      params.appointment.starts_at,
      params.appointment.ends_at,
    ),
    status: params.appointment.status,
    can_reschedule: canHealerRescheduleAppointment(params.appointment),
    consultation_mode: params.appointment.mode,
    appointment_type: params.appointmentType,
    payment_badge: getHealerPaymentBadge(params.paymentStatus ?? null),
    href: `/healer/consultations/${params.appointment.id}`,
  };
}

function getHealerPaymentBadge(
  paymentStatus: AppointmentPaymentStatus | null,
): HealerAppointmentPaymentBadge | null {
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
  careStatus: HealerCareStatus;
  dueFollowUpCount: number;
  latestChatEscalation: boolean;
}): string {
  if (params.latestChatEscalation || params.careStatus === "high_attention") {
    return "Urgent";
  }

  if (
    params.careStatus === "new_healie" ||
    params.appointmentHistoryCount <= 1
  ) {
    return "New healie";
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

function canHealerRescheduleAppointment(appointment: {
  starts_at: string;
  status: string;
}): boolean {
  return (
    (appointment.status === "requested" ||
      appointment.status === "confirmed") &&
    getTimestampMs(appointment.starts_at) > Date.now()
  );
}

function assertValidHealerAppointmentStatusTransition(params: {
  currentStatus: string;
  nextStatus: string;
}): void {
  if (isAllowedHealerAppointmentStatusTransition(params)) {
    return;
  }

  throw new HealerAppointmentTransitionError(
    `Appointment status can't change from ${params.currentStatus.replace(/_/g, " ")} to ${params.nextStatus.replace(/_/g, " ")}.`,
  );
}

function hasStructuredConsultationNoteContent(
  note: HealerConsultationNote | ConsultationNoteRecord | null | undefined,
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

function buildAssignedHealieRecords(params: {
  healieIds: string[];
  latestAppointmentByHealie: Map<string, RawHealerAppointmentRecord>;
  profiles: Map<string, ProfileRecord>;
  authUsers: Map<string, AuthUserLookup>;
  consultationProfiles: Map<string, HealieConsultationProfileRecord>;
  healiePhotoUrlById: Map<string, string>;
  workflow: {
    assessmentsByHealie: Map<string, HealieAssessmentContext>;
    chatsByHealie: Map<string, HealieChatContext>;
    careStatusesByHealie: Map<string, CareStatusRecord>;
    followUpTasksByHealie: Map<string, FollowUpTaskRecord[]>;
    latestNoteUpdatedAtByHealie: Map<string, string>;
  };
}): HealerAssignedHealie[] {
  return params.healieIds.map((healieUserId) => {
    const latestAppointment =
      params.latestAppointmentByHealie.get(healieUserId);
    const profile = params.profiles.get(healieUserId);
    const authUser = params.authUsers.get(healieUserId);
    const consultationProfile = params.consultationProfiles.get(healieUserId);
    const assessment = params.workflow.assessmentsByHealie.get(healieUserId);
    const chat = params.workflow.chatsByHealie.get(healieUserId);
    const careStatus = params.workflow.careStatusesByHealie.get(healieUserId);
    const followUpTasks =
      params.workflow.followUpTasksByHealie.get(healieUserId) ?? [];
    const latestNoteUpdatedAt =
      params.workflow.latestNoteUpdatedAtByHealie.get(healieUserId) ?? null;

    if (!latestAppointment) {
      throw new Error("Missing appointment while building assigned healies.");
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
    const healerBrief = buildHealerBrief({
      assessment,
      chat,
      careStatus,
      followUpTasks,
    });

    return {
      healie_user_id: healieUserId,
      healie_name:
        authUser?.full_name?.trim() ||
        profile?.full_name?.trim() ||
        "SheHealy healie",
      healie_photo_url: params.healiePhotoUrlById.get(healieUserId) ?? null,
      healie_email: authUser?.email ?? null,
      healie_age: computeAgeFromDateOfBirth(
        consultationProfile?.date_of_birth ?? null,
      ),
      healie_gender: formatHealieGenderLabel(
        consultationProfile?.gender,
        consultationProfile?.gender_self_describe,
      ),
      healie_phone_number: consultationProfile?.phone_number?.trim() || null,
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
      care_status: careStatus?.care_status ?? "new_healie",
      care_status_note: careStatus?.notes ?? null,
      last_reviewed_at: careStatus?.last_reviewed_at ?? null,
      next_review_due_at: careStatus?.next_review_due_at ?? null,
      open_follow_up_count: openFollowUpCount,
      due_follow_up_count: dueFollowUpCount,
      last_contact_at: lastContactAt,
      healer_brief: healerBrief,
    };
  });
}

function getAssessmentTimelineTimestamp(
  session: AssessmentSessionLookup,
): string | null {
  return session.completed_at ?? session.last_activity_at ?? null;
}

async function listAssessmentSessionsByHealieIds(
  healieUserIds: string[],
): Promise<AssessmentSessionLookup[]> {
  if (healieUserIds.length === 0) {
    return [];
  }

  const { data, error } = await withTimeout(
    (async () =>
      supabaseServer
        .from("assessment_sessions")
        .select("id, healie_user_id, completed_at, last_activity_at")
        .in("healie_user_id", healieUserIds)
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

async function getAssessmentContextByHealieIds(
  healieUserIds: string[],
): Promise<Map<string, HealieAssessmentContext>> {
  if (healieUserIds.length === 0) {
    return new Map();
  }

  const sessions = await listAssessmentSessionsByHealieIds(healieUserIds);
  const topSessionsByHealie = new Map<string, AssessmentSessionLookup[]>();

  for (const session of sessions) {
    const current = topSessionsByHealie.get(session.healie_user_id) ?? [];

    if (current.length >= 2) {
      continue;
    }

    current.push(session);
    topSessionsByHealie.set(session.healie_user_id, current);
  }

  const selectedSessions = [...topSessionsByHealie.values()].flat();
  const answersBySessionId = await listAssessmentAnswersBySessionIds(
    selectedSessions.map((entry) => entry.id),
  );
  const context = new Map<string, HealieAssessmentContext>();

  for (const healieUserId of healieUserIds) {
    const sessionsForHealie = topSessionsByHealie.get(healieUserId) ?? [];
    const latestSession = sessionsForHealie[0];
    const previousSession = sessionsForHealie[1];
    const latestAnswers = latestSession
      ? (answersBySessionId.get(latestSession.id) ?? [])
      : [];
    const previousAnswers = previousSession
      ? (answersBySessionId.get(previousSession.id) ?? [])
      : [];

    context.set(healieUserId, {
      latest_summary:
        latestAnswers.length > 0
          ? buildAssessmentSummary(latestAnswers, { audience: "healer" })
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

async function listChatSessionsByHealieIds(
  healieUserIds: string[],
): Promise<ChatSessionLookup[]> {
  if (healieUserIds.length === 0) {
    return [];
  }

  const { data, error } = await withTimeout(
    (async () =>
      supabaseServer
        .from("ai_chat_sessions")
        .select(
          "id, healie_user_id, created_at, last_message_at, context_summary",
        )
        .in("healie_user_id", healieUserIds)
        .order("last_message_at", { ascending: false, nullsFirst: false })
        .order("created_at", { ascending: false }))(),
    8000,
  );

  if (error) {
    throw new Error(error.message || "Failed to load healie chat sessions.");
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
    throw new Error(error.message || "Failed to load healie chat messages.");
  }

  const latestAssistantMessageByChat = new Map<string, ChatMessageLookup>();

  for (const message of (data ?? []) as ChatMessageLookup[]) {
    if (!latestAssistantMessageByChat.has(message.chat_session_id)) {
      latestAssistantMessageByChat.set(message.chat_session_id, message);
    }
  }

  return latestAssistantMessageByChat;
}

async function getLatestChatContextByHealieIds(
  healieUserIds: string[],
): Promise<Map<string, HealieChatContext>> {
  if (healieUserIds.length === 0) {
    return new Map();
  }

  const chatSessions = await listChatSessionsByHealieIds(healieUserIds);
  const latestChatByHealie = new Map<string, ChatSessionLookup>();

  for (const session of chatSessions) {
    if (!latestChatByHealie.has(session.healie_user_id)) {
      latestChatByHealie.set(session.healie_user_id, session);
    }
  }

  const latestAssistantMessageByChat = await listChatMessagesBySessionIds(
    [...latestChatByHealie.values()].map((entry) => entry.id),
  );
  const chatContextByHealie = new Map<string, HealieChatContext>();

  for (const healieUserId of healieUserIds) {
    const latestChat = latestChatByHealie.get(healieUserId);
    const latestAssistantMessage = latestChat
      ? latestAssistantMessageByChat.get(latestChat.id)
      : null;

    chatContextByHealie.set(healieUserId, {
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

  return chatContextByHealie;
}

async function listCareStatusesByHealieIds(
  healerUserId: string,
  healieUserIds: string[],
): Promise<Map<string, CareStatusRecord>> {
  if (healieUserIds.length === 0) {
    return new Map();
  }

  const { data, error } = await withTimeout(
    (async () =>
      supabaseServer
        .from("healer_healie_care_statuses")
        .select(
          "healie_user_id, latest_appointment_id, care_status, notes, last_reviewed_at, next_review_due_at",
        )
        .eq("healer_user_id", healerUserId)
        .in("healie_user_id", healieUserIds))(),
    8000,
  );

  if (error) {
    if (isMissingNamedTableError(error, "healer_healie_care_statuses")) {
      return new Map();
    }

    throw new Error(error.message || "Failed to load healie care statuses.");
  }

  return new Map(
    ((data ?? []) as CareStatusRecord[]).map((entry) => [
      entry.healie_user_id,
      entry,
    ]),
  );
}

async function listFollowUpTasksByHealieIds(
  healerUserId: string,
  healieUserIds: string[],
): Promise<Map<string, FollowUpTaskRecord[]>> {
  if (healieUserIds.length === 0) {
    return new Map();
  }

  const { data, error } = await withTimeout(
    (async () =>
      supabaseServer
        .from("healer_follow_up_tasks")
        .select(
          "id, healie_user_id, appointment_id, task_type, title, notes, due_at, status, completed_at, created_at, updated_at",
        )
        .eq("healer_user_id", healerUserId)
        .in("healie_user_id", healieUserIds)
        .order("due_at", { ascending: true }))(),
    8000,
  );

  if (error) {
    if (isMissingNamedTableError(error, "healer_follow_up_tasks")) {
      return new Map();
    }

    throw new Error(error.message || "Failed to load follow-up tasks.");
  }

  const tasksByHealie = new Map<string, FollowUpTaskRecord[]>();

  for (const task of (data ?? []) as FollowUpTaskRecord[]) {
    const current = tasksByHealie.get(task.healie_user_id) ?? [];
    current.push(task);
    tasksByHealie.set(task.healie_user_id, current);
  }

  return tasksByHealie;
}

async function listHealerNotificationFollowUpTasksByHealieIds(
  healerUserId: string,
  healieUserIds: string[],
): Promise<Map<string, FollowUpTaskRecord[]>> {
  if (healieUserIds.length === 0) {
    return new Map();
  }

  const nowIso = new Date().toISOString();
  const { data, error } = await withTimeout(
    (async () =>
      supabaseServer
        .from("healer_follow_up_tasks")
        .select(
          "id, healie_user_id, appointment_id, task_type, title, notes, due_at, status, completed_at, created_at, updated_at",
        )
        .eq("healer_user_id", healerUserId)
        .eq("status", "open")
        .lte("due_at", nowIso)
        .in("healie_user_id", healieUserIds)
        .order("due_at", { ascending: true }))(),
    8000,
  );

  if (error) {
    if (isMissingNamedTableError(error, "healer_follow_up_tasks")) {
      return new Map();
    }

    throw new Error(error.message || "Failed to load follow-up tasks.");
  }

  const tasksByHealie = new Map<string, FollowUpTaskRecord[]>();

  for (const task of (data ?? []) as FollowUpTaskRecord[]) {
    const current = tasksByHealie.get(task.healie_user_id) ?? [];
    current.push(task);
    tasksByHealie.set(task.healie_user_id, current);
  }

  return tasksByHealie;
}

async function listConsultationNotesByHealieIds(
  healerUserId: string,
  healieUserIds: string[],
): Promise<Map<string, ConsultationNoteRecord[]>> {
  if (healieUserIds.length === 0) {
    return new Map();
  }

  const { data, error } = await withTimeout(
    (async () =>
      supabaseServer
        .from("healer_consultation_notes")
        .select(
          "id, appointment_id, healer_user_id:healer_user_id, healie_user_id, note_text, prescription_text, follow_up_plan, presenting_concern, clinical_observations, care_plan, follow_up_at, appointment_outcome, prescription_status, finalized_at, prescription_sent_at, created_at, updated_at",
        )
        .eq("healer_user_id", healerUserId)
        .in("healie_user_id", healieUserIds)
        .order("updated_at", { ascending: false }))(),
    8000,
  );

  if (error) {
    if (isMissingNamedTableError(error, "healer_consultation_notes")) {
      return new Map();
    }

    throw new Error(error.message || "Failed to load consultation notes.");
  }

  const notesByHealie = new Map<string, ConsultationNoteRecord[]>();

  for (const note of (data ?? []) as ConsultationNoteRecord[]) {
    const current = notesByHealie.get(note.healie_user_id) ?? [];
    current.push(note);
    notesByHealie.set(note.healie_user_id, current);
  }

  return notesByHealie;
}

async function listLatestConsultationNoteTimestampByHealieIds(
  healerUserId: string,
  healieUserIds: string[],
): Promise<Map<string, string>> {
  if (healieUserIds.length === 0) {
    return new Map();
  }

  const { data, error } = await withTimeout(
    (async () =>
      supabaseServer
        .from("healer_consultation_notes")
        .select("healie_user_id, updated_at")
        .eq("healer_user_id", healerUserId)
        .in("healie_user_id", healieUserIds)
        .order("updated_at", { ascending: false }))(),
    8000,
  );

  if (error) {
    if (isMissingNamedTableError(error, "healer_consultation_notes")) {
      return new Map();
    }

    throw new Error(error.message || "Failed to load consultation notes.");
  }

  const latestTimestampByHealie = new Map<string, string>();

  for (const note of (data ?? []) as Array<{
    healie_user_id: string;
    updated_at: string;
  }>) {
    if (!latestTimestampByHealie.has(note.healie_user_id)) {
      latestTimestampByHealie.set(note.healie_user_id, note.updated_at);
    }
  }

  return latestTimestampByHealie;
}

async function listConsultationNotesByAppointmentIds(
  healerUserId: string,
  appointmentIds: string[],
): Promise<Map<string, ConsultationNoteRecord>> {
  if (appointmentIds.length === 0) {
    return new Map();
  }

  const { data, error } = await withTimeout(
    (async () =>
      supabaseServer
        .from("healer_consultation_notes")
        .select(
          "id, appointment_id, healer_user_id:healer_user_id, healie_user_id, note_text, prescription_text, follow_up_plan, presenting_concern, clinical_observations, care_plan, follow_up_at, appointment_outcome, prescription_status, finalized_at, prescription_sent_at, created_at, updated_at",
        )
        .eq("healer_user_id", healerUserId)
        .in("appointment_id", appointmentIds)
        .order("updated_at", { ascending: false }))(),
    8000,
  );

  if (error) {
    if (isMissingNamedTableError(error, "healer_consultation_notes")) {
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

export async function listHealerAvailabilitySlots(
  healerUserId: string,
): Promise<HealerAvailabilitySlot[]> {
  const [expiredPaymentHolds] = await Promise.all([
    expirePendingPaymentHolds(),
    ensureRecurringAvailabilitySlots([healerUserId]),
  ]);

  if (expiredPaymentHolds.releasedHealerUserIds.length > 0) {
    invalidateHealerDirectoryCache();
  }

  const { data, error } = await withTimeout(
    (async () =>
      supabaseServer
        .from("healer_availability_slots")
        .select(
          "id, healer_user_id:healer_user_id, starts_at, ends_at, mode, status, location_label, meeting_provider",
        )
        .eq("healer_user_id", healerUserId)
        .order("starts_at", { ascending: true }))(),
    8000,
  );

  if (error) {
    throw new Error(error.message || "Failed to load availability slots.");
  }

  const { slots: normalizedSlots } = await normalizeLegacyAvailableSlots(
    (data ?? []) as unknown as Parameters<typeof normalizeLegacyAvailableSlots>[0],
  );

  return normalizedSlots.map<HealerAvailabilitySlot>((slot) => ({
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

export async function getHealerRecurringAvailabilityRule(
  healerUserId: string,
): Promise<HealerRecurringAvailabilityRule | null> {
  return loadHealerRecurringAvailabilityRule(healerUserId);
}

export async function getHealerAvailabilityPageData(
  healerUserId: string,
): Promise<{
  slots: HealerAvailabilitySlot[];
  recurring_rule: HealerRecurringAvailabilityRule | null;
}> {
  const cached = unstable_cache(
    async () => {
      const [slots, recurringRule] = await Promise.all([
        listHealerAvailabilitySlots(healerUserId),
        getHealerRecurringAvailabilityRule(healerUserId),
      ]);

      return {
        slots,
        recurring_rule: recurringRule,
      };
    },
    ["healer-availability-v1", healerUserId],
    {
      revalidate: HEALER_WORKSPACE_REVALIDATE_SECONDS,
      tags: [getHealerWorkspaceTag(healerUserId)],
    },
  );

  return cached();
}

export async function saveHealerRecurringAvailabilityRule(params: {
  healerUserId: string;
  weekdays: number[];
  startTime: string;
  endTime: string;
  mode: HealerConsultationMode;
  locationLabel?: string | null;
  meetingProvider?: string | null;
  timeZone?: string | null;
  isActive?: boolean;
}): Promise<HealerRecurringAvailabilityRule> {
  const rule = await upsertHealerRecurringAvailabilityRule(params);

  invalidateHealerDirectoryCache();
  invalidateHealerWorkspaceCache(params.healerUserId);
  return rule;
}

export async function createHealerAvailabilitySlot(params: {
  healerUserId: string;
  startsAt: string;
  endsAt: string;
  mode: HealerConsultationMode;
  status?: "available" | "blocked";
  locationLabel?: string | null;
  meetingProvider?: string | null;
}): Promise<HealerAvailabilitySlot> {
  const { data: overlappingSlots, error: overlapError } = await withTimeout(
    (async () =>
      supabaseServer
        .from("healer_availability_slots")
        .select("id, status")
        .eq("healer_user_id", params.healerUserId)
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
          .from("healer_availability_slots")
          .delete()
          .in("id", overlappingSlotIds)
          .eq("healer_user_id", params.healerUserId))(),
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
        .from("healer_availability_slots")
        .insert({
          healer_user_id: params.healerUserId,
          starts_at: params.startsAt,
          ends_at: params.endsAt,
          mode: params.mode,
          status: params.status ?? "available",
          location_label: params.locationLabel?.trim() || "Online",
          meeting_provider: params.meetingProvider?.trim() || null,
          metadata: {},
        })
        .select(
          "id, healer_user_id:healer_user_id, starts_at, ends_at, mode, status, location_label, meeting_provider",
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

  invalidateHealerDirectoryCache();
  invalidateHealerWorkspaceCache(params.healerUserId);
  return data;
}

export async function updateHealerAvailabilitySlot(params: {
  healerUserId: string;
  slotId: string;
  status: "available" | "blocked" | "cancelled";
}): Promise<HealerAvailabilitySlot> {
  const { data, error } = await withTimeout(
    (async () =>
      supabaseServer
        .from("healer_availability_slots")
        .update({ status: params.status })
        .eq("id", params.slotId)
        .eq("healer_user_id", params.healerUserId)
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

  invalidateHealerDirectoryCache();
  invalidateHealerWorkspaceCache(params.healerUserId);
  return data;
}

async function listHealerAppointmentsRaw(
  healerUserId: string,
): Promise<RawHealerAppointmentRecord[]> {
  await normalizeOverdueAppointmentsStatus({ healerUserId });

  const { data, error } = await withTimeout(
    (async () =>
      supabaseServer
        .from("appointments")
        .select(
          "id, healie_user_id, starts_at, ends_at, mode, status, booking_notes",
        )
        .eq("healer_user_id", healerUserId)
        .order("starts_at", { ascending: false }))(),
    8000,
  );

  if (error) {
    throw new Error(error.message || "Failed to load healer consultations.");
  }

  return (data ?? []) as RawHealerAppointmentRecord[];
}

async function listHealerAppointmentsByHealie(params: {
  healerUserId: string;
  healieUserId: string;
}): Promise<RawHealerAppointmentRecord[]> {
  await normalizeOverdueAppointmentsStatus({
    healerUserId: params.healerUserId,
    healieUserId: params.healieUserId,
  });

  const { data, error } = await withTimeout(
    (async () =>
      supabaseServer
        .from("appointments")
        .select(
          "id, healie_user_id, starts_at, ends_at, mode, status, booking_notes",
        )
        .eq("healer_user_id", params.healerUserId)
        .eq("healie_user_id", params.healieUserId)
        .order("starts_at", { ascending: false }))(),
    8000,
  );

  if (error) {
    throw new Error(
      error.message || "Failed to load healie consultation history.",
    );
  }

  return (data ?? []) as RawHealerAppointmentRecord[];
}

async function listHealerNotificationAppointments(
  healerUserId: string,
  limit: number,
): Promise<RawHealerNotificationAppointmentRecord[]> {
  const { data, error } = await withTimeout(
    (async () =>
      supabaseServer
        .from("appointments")
        .select(
          "id, healie_user_id, starts_at, ends_at, mode, status, booking_notes, created_at, updated_at",
        )
        .eq("healer_user_id", healerUserId)
        .order("updated_at", { ascending: false })
        .limit(limit))(),
    8000,
  );

  if (error) {
    throw new Error(error.message || "Failed to load healer notifications.");
  }

  return (data ?? []) as RawHealerNotificationAppointmentRecord[];
}

function toNotificationAppointmentRecord(
  appointment: RawHealerNotificationAppointmentRecord,
): RawHealerNotificationAppointmentRecord {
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

function toFollowUpTask(task: FollowUpTaskRecord): HealerFollowUpTask {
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
): HealerHealieCareStatusDetail | null {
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

async function getHealerHealieWorkflowBundle(params: {
  healerUserId: string;
  healieUserIds: string[];
}): Promise<{
  assessmentsByHealie: Map<string, HealieAssessmentContext>;
  chatsByHealie: Map<string, HealieChatContext>;
  careStatusesByHealie: Map<string, CareStatusRecord>;
  followUpTasksByHealie: Map<string, FollowUpTaskRecord[]>;
  notesByHealie: Map<string, ConsultationNoteRecord[]>;
}> {
  const uniqueHealieIds = [...new Set(params.healieUserIds)];

  if (uniqueHealieIds.length === 0) {
    return {
      assessmentsByHealie: new Map(),
      chatsByHealie: new Map(),
      careStatusesByHealie: new Map(),
      followUpTasksByHealie: new Map(),
      notesByHealie: new Map(),
    };
  }

  const [
    assessmentsByHealie,
    chatsByHealie,
    careStatusesByHealie,
    followUpTasksByHealie,
    notesByHealie,
  ] = await Promise.all([
    getAssessmentContextByHealieIds(uniqueHealieIds),
    getLatestChatContextByHealieIds(uniqueHealieIds),
    listCareStatusesByHealieIds(params.healerUserId, uniqueHealieIds),
    listFollowUpTasksByHealieIds(params.healerUserId, uniqueHealieIds),
    listConsultationNotesByHealieIds(params.healerUserId, uniqueHealieIds),
  ]);

  return {
    assessmentsByHealie,
    chatsByHealie,
    careStatusesByHealie,
    followUpTasksByHealie,
    notesByHealie,
  };
}

async function getHealerDashboardWorkflowBundle(params: {
  healerUserId: string;
  healieUserIds: string[];
}): Promise<{
  chatsByHealie: Map<string, HealieChatContext>;
  careStatusesByHealie: Map<string, CareStatusRecord>;
  followUpTasksByHealie: Map<string, FollowUpTaskRecord[]>;
  notesByHealie: Map<string, ConsultationNoteRecord[]>;
}> {
  const uniqueHealieIds = [...new Set(params.healieUserIds)];

  if (uniqueHealieIds.length === 0) {
    return {
      chatsByHealie: new Map(),
      careStatusesByHealie: new Map(),
      followUpTasksByHealie: new Map(),
      notesByHealie: new Map(),
    };
  }

  const [
    chatsByHealie,
    careStatusesByHealie,
    followUpTasksByHealie,
    notesByHealie,
  ] = await Promise.all([
    getLatestChatContextByHealieIds(uniqueHealieIds),
    listCareStatusesByHealieIds(params.healerUserId, uniqueHealieIds),
    listFollowUpTasksByHealieIds(params.healerUserId, uniqueHealieIds),
    listConsultationNotesByHealieIds(params.healerUserId, uniqueHealieIds),
  ]);

  return {
    chatsByHealie,
    careStatusesByHealie,
    followUpTasksByHealie,
    notesByHealie,
  };
}

async function getHealerAppointmentsWorkflowBundle(params: {
  healerUserId: string;
  healieUserIds: string[];
}): Promise<{
  chatsByHealie: Map<string, HealieChatContext>;
  careStatusesByHealie: Map<string, CareStatusRecord>;
  followUpTasksByHealie: Map<string, FollowUpTaskRecord[]>;
}> {
  const uniqueHealieIds = [...new Set(params.healieUserIds)];

  if (uniqueHealieIds.length === 0) {
    return {
      chatsByHealie: new Map(),
      careStatusesByHealie: new Map(),
      followUpTasksByHealie: new Map(),
    };
  }

  const [chatsByHealie, careStatusesByHealie, followUpTasksByHealie] =
    await Promise.all([
      getLatestChatContextByHealieIds(uniqueHealieIds),
      listCareStatusesByHealieIds(params.healerUserId, uniqueHealieIds),
      listFollowUpTasksByHealieIds(params.healerUserId, uniqueHealieIds),
    ]);

  return {
    chatsByHealie,
    careStatusesByHealie,
    followUpTasksByHealie,
  };
}

async function getHealerAssignedHealiesWorkflowBundle(params: {
  healerUserId: string;
  healieUserIds: string[];
}): Promise<{
  assessmentsByHealie: Map<string, HealieAssessmentContext>;
  chatsByHealie: Map<string, HealieChatContext>;
  careStatusesByHealie: Map<string, CareStatusRecord>;
  followUpTasksByHealie: Map<string, FollowUpTaskRecord[]>;
  latestNoteUpdatedAtByHealie: Map<string, string>;
}> {
  const uniqueHealieIds = [...new Set(params.healieUserIds)];

  if (uniqueHealieIds.length === 0) {
    return {
      assessmentsByHealie: new Map(),
      chatsByHealie: new Map(),
      careStatusesByHealie: new Map(),
      followUpTasksByHealie: new Map(),
      latestNoteUpdatedAtByHealie: new Map(),
    };
  }

  const [
    assessmentsByHealie,
    chatsByHealie,
    careStatusesByHealie,
    followUpTasksByHealie,
    latestNoteUpdatedAtByHealie,
  ] = await Promise.all([
    getAssessmentContextByHealieIds(uniqueHealieIds),
    getLatestChatContextByHealieIds(uniqueHealieIds),
    listCareStatusesByHealieIds(params.healerUserId, uniqueHealieIds),
    listFollowUpTasksByHealieIds(params.healerUserId, uniqueHealieIds),
    listLatestConsultationNoteTimestampByHealieIds(
      params.healerUserId,
      uniqueHealieIds,
    ),
  ]);

  return {
    assessmentsByHealie,
    chatsByHealie,
    careStatusesByHealie,
    followUpTasksByHealie,
    latestNoteUpdatedAtByHealie,
  };
}

async function getHealerNotificationWorkflowBundle(params: {
  healerUserId: string;
  healieUserIds: string[];
  latestAppointmentIds: string[];
}): Promise<{
  chatsByHealie: Map<string, HealieChatContext>;
  careStatusesByHealie: Map<string, CareStatusRecord>;
  followUpTasksByHealie: Map<string, FollowUpTaskRecord[]>;
  notesByAppointment: Map<string, ConsultationNoteRecord>;
}> {
  const uniqueHealieIds = [...new Set(params.healieUserIds)];
  const uniqueAppointmentIds = [...new Set(params.latestAppointmentIds)];

  if (uniqueHealieIds.length === 0) {
    return {
      chatsByHealie: new Map(),
      careStatusesByHealie: new Map(),
      followUpTasksByHealie: new Map(),
      notesByAppointment: new Map(),
    };
  }

  const [
    chatsByHealie,
    careStatusesByHealie,
    followUpTasksByHealie,
    notesByAppointment,
  ] = await Promise.all([
    getLatestChatContextByHealieIds(uniqueHealieIds),
    listCareStatusesByHealieIds(params.healerUserId, uniqueHealieIds),
    listHealerNotificationFollowUpTasksByHealieIds(
      params.healerUserId,
      uniqueHealieIds,
    ),
    listConsultationNotesByAppointmentIds(
      params.healerUserId,
      uniqueAppointmentIds,
    ),
  ]);

  return {
    chatsByHealie,
    careStatusesByHealie,
    followUpTasksByHealie,
    notesByAppointment,
  };
}

function buildHealieTimeline(params: {
  healieUserId: string;
  appointments: RawHealerAppointmentRecord[];
  noteHistory: ConsultationNoteRecord[];
  followUpTasks: FollowUpTaskRecord[];
  assessment: HealieAssessmentContext | undefined;
  chat: HealieChatContext | undefined;
}): HealerHealieTimelineEvent[] {
  const timeline: HealerHealieTimelineEvent[] = [];

  if (params.assessment?.latest_timestamp) {
    timeline.push({
      id: `assessment-${params.healieUserId}`,
      kind: "assessment",
      title: "Latest assessment completed",
      timestamp: params.assessment.latest_timestamp,
      href: null,
      tone: "default",
      source: "Added by healie assessment",
      meta: params.assessment.latest_summary
        ? truncateText(params.assessment.latest_summary, 120)
        : null,
    });
  }

  if (params.chat?.last_chat_activity_at) {
    timeline.push({
      id: `chat-${params.healieUserId}`,
      kind: "chat",
      title: params.chat.latest_chat_escalation
        ? "Eiva conversation flagged for escalation"
        : "Recent Eiva conversation",
      timestamp: params.chat.last_chat_activity_at,
      href: null,
      tone: params.chat.latest_chat_escalation ? "attention" : "default",
      source: "Added by Eiva",
      meta: params.chat.preview,
    });
  }

  for (const appointment of params.appointments.slice(0, 4)) {
    timeline.push({
      id: `appointment-${appointment.id}`,
      kind: "appointment",
      title: `${formatModeLabel(appointment.mode)} consultation ${appointment.status}`,
      timestamp: appointment.starts_at,
      href: `/healer/consultations/${appointment.id}`,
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
      href: `/healer/consultations/${note.appointment_id}`,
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
        ? `/healer/consultations/${task.appointment_id}`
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

async function buildHealerDashboardData(
  healerUserId: string,
): Promise<HealerDashboardData> {
  const [slots, appointments] = await Promise.all([
    listHealerAvailabilitySlots(healerUserId),
    listHealerAppointmentsRaw(healerUserId),
  ]);

  const now = Date.now();
  const upcomingWindowEnd = now + 7 * 24 * 60 * 60 * 1000;
  const recentWindowStart = now - 7 * 24 * 60 * 60 * 1000;
  const assignedHealies = new Set<string>();
  const appointmentsByHealie = new Map<string, RawHealerAppointmentRecord[]>();
  let upcomingConsultationsCount = 0;
  let pendingConsultationsCount = 0;
  let confirmedAppointmentsCount = 0;
  let todayConsultationsCount = 0;

  for (const appointment of appointments) {
    assignedHealies.add(appointment.healie_user_id);
    const current =
      appointmentsByHealie.get(appointment.healie_user_id) ?? [];
    current.push(appointment);
    appointmentsByHealie.set(appointment.healie_user_id, current);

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

  const healieIds = [...assignedHealies];
  const [profiles, authUsers, consultationProfiles, workflow] =
    await Promise.all([
      getProfiles(healieIds),
      getAuthUsers(healieIds),
      getHealieConsultationProfiles(healieIds),
      getHealerDashboardWorkflowBundle({
        healerUserId,
        healieUserIds: healieIds,
      }),
    ]);
  const healiePhotoUrlById =
    await createHealiePhotoUrlById(consultationProfiles);

  let followUpsDueCount = 0;
  let followUpHealiesDueCount = 0;
  let highAttentionHealiesCount = 0;
  let notesPendingCount = 0;

  const dueFollowUpActions: HealerDashboardActionItem[] = [];
  const healiesRequiringReview: HealerDashboardActionItem[] = [];
  const appointmentTypeById = new Map<string, string>();
  const healieNameById = new Map<string, string>();

  for (const healieUserId of healieIds) {
    const careStatus = workflow.careStatusesByHealie.get(healieUserId);
    const followUpTasks =
      workflow.followUpTasksByHealie.get(healieUserId) ?? [];
    const chat = workflow.chatsByHealie.get(healieUserId);
    const noteHistory = workflow.notesByHealie.get(healieUserId) ?? [];
    const healieName =
      authUsers.get(healieUserId)?.full_name?.trim() ||
      profiles.get(healieUserId)?.full_name?.trim() ||
      "SheHealy healie";
    healieNameById.set(healieUserId, healieName);
    const dueTasks = followUpTasks.filter(
      (task) => task.status === "open" && getTimestampMs(task.due_at) <= now,
    );
    const healieAppointments = appointmentsByHealie.get(healieUserId) ?? [];

    followUpsDueCount += dueTasks.length;

    if (dueTasks.length > 0) {
      followUpHealiesDueCount += 1;
    }

    if (careStatus?.care_status === "high_attention") {
      highAttentionHealiesCount += 1;
    }

    const mostRecentAppointment = (appointmentsByHealie.get(healieUserId) ??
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
      appointmentHistoryCount: healieAppointments.length,
      careStatus: careStatus?.care_status ?? "new_healie",
      dueFollowUpCount: dueTasks.length,
      latestChatEscalation: chat?.latest_chat_escalation ?? false,
    });

    for (const appointment of healieAppointments) {
      appointmentTypeById.set(appointment.id, appointmentType);
    }

    for (const task of dueTasks.slice(0, 2)) {
      if (dueFollowUpActions.length >= 4) {
        break;
      }

      dueFollowUpActions.push({
        id: task.id,
        title: `${healieName}: ${task.title}`,
        meta: `Due ${new Date(task.due_at).toLocaleDateString("en-IN")} • ${formatTaskTypeLabel(task.task_type)}`,
        href: task.appointment_id
          ? `/healer/consultations/${task.appointment_id}`
          : "/healer/healies",
        tone: "attention",
      });
    }

    const reviewIsDue =
      careStatus?.care_status === "high_attention" ||
      (careStatus?.next_review_due_at
        ? getTimestampMs(careStatus.next_review_due_at) <= now
        : false);

    if (reviewIsDue && healiesRequiringReview.length < 4) {
      healiesRequiringReview.push({
        id: healieUserId,
        title: healieName,
        meta: `${formatCareStatusLabel(careStatus?.care_status ?? "new_healie")} • ${dueTasks.length} due follow-up${dueTasks.length === 1 ? "" : "s"}`,
        href: mostRecentAppointment
          ? `/healer/consultations/${mostRecentAppointment.id}`
          : "/healer/healies",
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
      healerUserId,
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
      workflow.notesByHealie.get(appointment.healie_user_id) ?? [];
    const note =
      noteHistory.find((entry) => entry.appointment_id === appointment.id) ??
      null;
    const careStatus = workflow.careStatusesByHealie.get(
      appointment.healie_user_id,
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
        healieName:
          healieNameById.get(appointment.healie_user_id) ??
          "SheHealy healie",
        healiePhotoUrl:
          healiePhotoUrlById.get(appointment.healie_user_id) ?? null,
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
        healieName:
          healieNameById.get(appointment.healie_user_id) ??
          "SheHealy healie",
        healiePhotoUrl:
          healiePhotoUrlById.get(appointment.healie_user_id) ?? null,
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
        healieName:
          healieNameById.get(appointment.healie_user_id) ??
          "SheHealy healie",
        healiePhotoUrl:
          healiePhotoUrlById.get(appointment.healie_user_id) ?? null,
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
        healieName:
          healieNameById.get(appointment.healie_user_id) ??
          "SheHealy healie",
        healiePhotoUrl:
          healiePhotoUrlById.get(appointment.healie_user_id) ?? null,
        appointmentType:
          appointmentTypeById.get(appointment.id) ??
          formatModeLabel(appointment.mode),
        paymentStatus:
          paymentSummariesByAppointmentId.get(appointment.id)?.status ?? null,
      });
    });

  const todayConsultations = todaySchedule.slice(0, 4).map((appointment) => ({
    id: appointment.id,
    title: appointment.healie_name,
    meta: `${appointment.appointment_type} at ${new Date(
      appointment.starts_at,
    ).toLocaleTimeString("en-IN", {
      hour: "numeric",
      minute: "2-digit",
    })} • ${formatAppointmentStatusLabel(appointment.status)}`,
    href: appointment.href,
    tone: appointment.status === "requested" ? "attention" : "default",
  })) satisfies HealerDashboardActionItem[];

  return {
    availability_count: availableCount,
    assigned_healies_count: assignedHealies.size,
    upcoming_consultations_count: upcomingConsultationsCount,
    pending_consultations_count: pendingConsultationsCount,
    confirmed_appointments_count: confirmedAppointmentsCount,
    follow_ups_due_count: followUpsDueCount,
    follow_up_healies_due_count: followUpHealiesDueCount,
    notes_pending_count: notesPendingCount,
    high_attention_healies_count: highAttentionHealiesCount,
    today_consultations_count: todayConsultationsCount,
    pending_schedule: pendingSchedule,
    today_schedule: todaySchedule,
    upcoming_schedule: upcomingSchedule,
    pending_notes_schedule: pendingNotesSchedule,
    today_consultations: todayConsultations,
    due_follow_ups: dueFollowUpActions,
    healies_requiring_review: healiesRequiringReview,
  };
}

async function buildAssignedHealies(
  healerUserId: string,
): Promise<HealerAssignedHealie[]> {
  const appointments = await listHealerAppointmentsRaw(healerUserId);
  const latestAppointmentByHealie = new Map<
    string,
    RawHealerAppointmentRecord
  >();
  const appointmentsByHealie = new Map<string, RawHealerAppointmentRecord[]>();

  for (const appointment of appointments) {
    if (!latestAppointmentByHealie.has(appointment.healie_user_id)) {
      latestAppointmentByHealie.set(appointment.healie_user_id, appointment);
    }

    const current =
      appointmentsByHealie.get(appointment.healie_user_id) ?? [];
    current.push(appointment);
    appointmentsByHealie.set(appointment.healie_user_id, current);
  }

  const healieIds = [...latestAppointmentByHealie.keys()];
  const [profiles, authUsers, consultationProfiles, workflow] =
    await Promise.all([
      getProfiles(healieIds),
      getAuthUsers(healieIds),
      getHealieConsultationProfiles(healieIds),
      getHealerAssignedHealiesWorkflowBundle({
        healerUserId,
        healieUserIds: healieIds,
      }),
    ]);
  const healiePhotoUrlById =
    await createHealiePhotoUrlById(consultationProfiles);

  return buildAssignedHealieRecords({
    healieIds,
    latestAppointmentByHealie,
    profiles,
    authUsers,
    consultationProfiles,
    healiePhotoUrlById,
    workflow,
  });
}

export async function getHealerDashboardData(
  healerUserId: string,
): Promise<HealerDashboardData> {
  const cached = unstable_cache(
    async () => buildHealerDashboardData(healerUserId),
    ["healer-dashboard-v1", healerUserId],
    {
      revalidate: HEALER_WORKSPACE_REVALIDATE_SECONDS,
      tags: [getHealerWorkspaceTag(healerUserId)],
    },
  );

  return cached();
}

export async function listAssignedHealies(
  healerUserId: string,
): Promise<HealerAssignedHealie[]> {
  const cached = unstable_cache(
    async () => buildAssignedHealies(healerUserId),
    ["healer-healies", healerUserId],
    {
      revalidate: HEALER_WORKSPACE_REVALIDATE_SECONDS,
      tags: [getHealerWorkspaceTag(healerUserId)],
    },
  );

  return cached();
}

export async function getHealerHealieProfileDetail(params: {
  healerUserId: string;
  healieUserId: string;
}): Promise<HealerHealieProfileDetail> {
  const healieAppointments = await listHealerAppointmentsByHealie({
    healerUserId: params.healerUserId,
    healieUserId: params.healieUserId,
  });

  if (healieAppointments.length === 0) {
    throw new Error("healie_user_id was not found.");
  }

  const [profiles, authUsers, consultationProfiles, workflow] =
    await Promise.all([
      getProfiles([params.healieUserId]),
      getAuthUsers([params.healieUserId]),
      getHealieConsultationProfiles([params.healieUserId]),
      getHealerHealieWorkflowBundle({
        healerUserId: params.healerUserId,
        healieUserIds: [params.healieUserId],
      }),
    ]);

  const profile = profiles.get(params.healieUserId);
  const authUser = authUsers.get(params.healieUserId);
  const consultationProfile = consultationProfiles.get(params.healieUserId);
  const assessment = workflow.assessmentsByHealie.get(params.healieUserId);
  const chat = workflow.chatsByHealie.get(params.healieUserId);
  const careStatus = workflow.careStatusesByHealie.get(params.healieUserId);
  const followUpTasks =
    workflow.followUpTasksByHealie.get(params.healieUserId) ?? [];
  const noteHistory = workflow.notesByHealie.get(params.healieUserId) ?? [];
  const openFollowUpCount = followUpTasks.filter(
    (task) => task.status === "open",
  ).length;
  const dueFollowUpCount = followUpTasks.filter(
    (task) =>
      task.status === "open" && getTimestampMs(task.due_at) <= Date.now(),
  ).length;
  const healerBrief = buildHealerBrief({
    assessment,
    chat,
    careStatus,
    followUpTasks,
  });
  const appointmentById = new Map(
    healieAppointments.map((entry) => [entry.id, entry]),
  );
  const prescriptionEmailHistory = await listHealiePrescriptionEmailHistory({
    healieUserId: params.healieUserId,
    appointmentIds: healieAppointments.map((entry) => entry.id),
  });
  const prescriptionHistory = buildPrescriptionHistory({
    appointmentById,
    noteHistory,
    prescriptionEmailHistory,
    limit: 8,
  });

  return {
    healie: {
      user_id: params.healieUserId,
      name:
        authUser?.full_name?.trim() ||
        profile?.full_name?.trim() ||
        "SheHealy healie",
      email: authUser?.email ?? null,
      age: computeAgeFromDateOfBirth(
        consultationProfile?.date_of_birth ?? null,
      ),
      gender: formatHealieGenderLabel(
        consultationProfile?.gender,
        consultationProfile?.gender_self_describe,
      ),
      phone_number: consultationProfile?.phone_number?.trim() || null,
      latest_assessment_summary: assessment?.latest_summary ?? null,
      latest_assessment_at: assessment?.latest_timestamp ?? null,
      last_contact_at: pickLatestTimestamp([
        healieAppointments[0]?.starts_at ?? null,
        assessment?.latest_timestamp ?? null,
        chat?.last_chat_activity_at ?? null,
        noteHistory[0]?.updated_at ?? null,
        followUpTasks[0]?.updated_at ?? null,
      ]),
      open_follow_up_count: openFollowUpCount,
      due_follow_up_count: dueFollowUpCount,
    },
    healer_brief: healerBrief,
    care_status: toCareStatusDetail(careStatus),
    consultations: healieAppointments.map((appointment) => ({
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

async function buildHealerAppointmentsIndex(
  healerUserId: string,
): Promise<HealerAppointmentsIndexResponse> {
  const appointments = await listHealerAppointmentsRaw(healerUserId);
  const appointmentsByHealie = new Map<string, RawHealerAppointmentRecord[]>();

  for (const appointment of appointments) {
    const current =
      appointmentsByHealie.get(appointment.healie_user_id) ?? [];
    current.push(appointment);
    appointmentsByHealie.set(appointment.healie_user_id, current);
  }

  const healieIds = [...appointmentsByHealie.keys()];
  const [profiles, authUsers, consultationProfiles, workflow, healerDirectory, healerSalutations] =
    await Promise.all([
      getProfiles(healieIds),
      getAuthUsers(healieIds),
      getHealieConsultationProfiles(healieIds),
      getHealerAppointmentsWorkflowBundle({
        healerUserId,
        healieUserIds: healieIds,
      }),
      getAuthUsers([healerUserId]),
      getHealerSalutations([healerUserId]),
    ]);
  const healiePhotoUrlById =
    await createHealiePhotoUrlById(consultationProfiles);

  const healerName = formatHealerDisplayName(
    healerDirectory.get(healerUserId)?.full_name ?? null,
    undefined,
    healerSalutations.get(healerUserId),
  );
  const now = Date.now();
  const healieNameById = new Map<string, string>();
  const appointmentTypeById = new Map<string, string>();

  for (const healieUserId of healieIds) {
    const careStatus = workflow.careStatusesByHealie.get(healieUserId);
    const followUpTasks =
      workflow.followUpTasksByHealie.get(healieUserId) ?? [];
    const chat = workflow.chatsByHealie.get(healieUserId);
    const healieAppointments = appointmentsByHealie.get(healieUserId) ?? [];
    const healieName =
      authUsers.get(healieUserId)?.full_name?.trim() ||
      profiles.get(healieUserId)?.full_name?.trim() ||
      "SheHealy healie";
    const dueTasks = followUpTasks.filter(
      (task) => task.status === "open" && getTimestampMs(task.due_at) <= now,
    );
    const appointmentType = deriveDashboardAppointmentType({
      appointmentHistoryCount: healieAppointments.length,
      careStatus: careStatus?.care_status ?? "new_healie",
      dueFollowUpCount: dueTasks.length,
      latestChatEscalation: chat?.latest_chat_escalation ?? false,
    });

    healieNameById.set(healieUserId, healieName);

    for (const appointment of healieAppointments) {
      appointmentTypeById.set(appointment.id, appointmentType);
    }
  }

  const paymentSummariesByAppointmentId =
    await getLatestAppointmentPaymentSummaryMap({
      appointmentIds: appointments.map((appointment) => appointment.id),
      healerUserId,
    });

  const appointmentRows = appointments.map((appointment) =>
    buildScheduleAppointment({
      appointment,
      healieName:
        healieNameById.get(appointment.healie_user_id) ?? "SheHealy healie",
      healiePhotoUrl:
        healiePhotoUrlById.get(appointment.healie_user_id) ?? null,
      appointmentType:
        appointmentTypeById.get(appointment.id) ??
        formatModeLabel(appointment.mode),
      paymentStatus:
        paymentSummariesByAppointmentId.get(appointment.id)?.status ?? null,
    }),
  );

  const summary = {
    all_count: appointmentRows.filter((appointment) =>
      isCurrentOrUpcomingAppointment(appointment),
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
    healer_name: healerName,
    summary,
    appointments: appointmentRows,
  };
}

export async function getHealerAppointmentsIndex(
  healerUserId: string,
): Promise<HealerAppointmentsIndexResponse> {
  const cached = unstable_cache(
    async () => buildHealerAppointmentsIndex(healerUserId),
    ["healer-appointments-index-v1", healerUserId],
    {
      revalidate: HEALER_WORKSPACE_REVALIDATE_SECONDS,
      tags: [getHealerWorkspaceTag(healerUserId)],
    },
  );

  return cached();
}

export async function getHealerNotifications(params: {
  healerUserId: string;
  limit?: number;
  offset?: number;
  unreadOnly?: boolean;
}): Promise<HealerNotification[]> {
  const requestedLimit = Math.max(params.limit ?? 5, 1);
  const offset = Math.max(params.offset ?? 0, 0);
  const candidateLimit = offset + requestedLimit;

  const appointments = (
    await listHealerNotificationAppointments(
      params.healerUserId,
      candidateLimit,
    )
  ).map(toNotificationAppointmentRecord);

  if (appointments.length === 0) {
    const persistedNotifications = await listPersistedUserNotifications({
      recipientUserId: params.healerUserId,
      recipientRole: "healer",
      notificationsToSync: [],
      limit: requestedLimit,
      offset,
      unreadOnly: params.unreadOnly,
    });

    return persistedNotifications as HealerNotification[];
  }

  const latestAppointmentByHealie = new Map<
    string,
    RawHealerNotificationAppointmentRecord
  >();

  for (const appointment of appointments) {
    if (!latestAppointmentByHealie.has(appointment.healie_user_id)) {
      latestAppointmentByHealie.set(appointment.healie_user_id, appointment);
    }
  }

  const healieIds = [...latestAppointmentByHealie.keys()];
  const latestAppointmentIds = [...latestAppointmentByHealie.values()].map(
    (appointment) => appointment.id,
  );
  const [profiles, workflow] = await Promise.all([
    getProfiles(healieIds),
    getHealerNotificationWorkflowBundle({
      healerUserId: params.healerUserId,
      healieUserIds: healieIds,
      latestAppointmentIds,
    }),
  ]);
  const missingNameHealieIds = healieIds.filter((healieUserId) => {
    return !profiles.get(healieUserId)?.full_name?.trim();
  });
  const authUsers =
    missingNameHealieIds.length > 0
      ? await getAuthUsers(missingNameHealieIds)
      : new Map<string, AuthUserLookup>();

  const notifications: Array<
    UserNotificationDraft & {
      kind: HealerNotification["kind"];
      tone?: HealerNotification["tone"];
    }
  > = [];

  for (const healieUserId of healieIds) {
    const healieName =
      authUsers.get(healieUserId)?.full_name?.trim() ||
      profiles.get(healieUserId)?.full_name?.trim() ||
      "SheHealy healie";
    const latestAppointment =
      latestAppointmentByHealie.get(healieUserId) ?? null;
    const careStatus = workflow.careStatusesByHealie.get(healieUserId);
    const chat = workflow.chatsByHealie.get(healieUserId);
    const followUpTasks =
      workflow.followUpTasksByHealie.get(healieUserId) ?? [];

    for (const task of followUpTasks) {
      const notification = buildHealerFollowUpNotification({
        healieName,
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
        buildHealerDocumentationPendingNotification({
          appointment: latestAppointment,
          healieName,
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
    const attentionNotification = buildHealerHealieAttentionNotification({
      healieUserId,
      healieName,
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
    recipientUserId: params.healerUserId,
    recipientRole: "healer",
    notificationsToSync: notifications,
    limit: requestedLimit,
    offset,
    unreadOnly: params.unreadOnly,
  });

  return persistedNotifications as HealerNotification[];
}

async function getConsultationNoteByAppointmentId(
  appointmentId: string,
): Promise<ConsultationNoteRecord | null> {
  const { data, error } = await withTimeout(
    (async () =>
      supabaseServer
        .from("healer_consultation_notes")
        .select(
          "id, appointment_id, healer_user_id, healie_user_id, note_text, prescription_text, follow_up_plan, presenting_concern, clinical_observations, care_plan, follow_up_at, appointment_outcome, prescription_status, finalized_at, prescription_sent_at, created_at, updated_at",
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

export async function getHealerConsultationDetail(params: {
  healerUserId: string;
  appointmentId: string;
}): Promise<HealerConsultationDetail> {
  await normalizeOverdueAppointmentsStatus({
    healerUserId: params.healerUserId,
    appointmentId: params.appointmentId,
  });

  const { data, error } = await withTimeout(
    (async () =>
      supabaseServer
        .from("appointments")
        .select(
          "id, healie_user_id, slot_id, starts_at, ends_at, mode, status, booking_notes, created_at",
        )
        .eq("id", params.appointmentId)
        .eq("healer_user_id", params.healerUserId)
        .maybeSingle<RawHealerConsultationAppointmentRecord>())(),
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
    healieAppointments,
    workflow,
    noteResult,
    currentSlot,
    healerListingProfile,
    paymentSummary,
  ] = await Promise.all([
    getProfiles([data.healie_user_id, params.healerUserId]),
    getAuthUsers([data.healie_user_id, params.healerUserId]),
    getHealieConsultationProfiles([data.healie_user_id]),
    listHealerAppointmentsByHealie({
      healerUserId: params.healerUserId,
      healieUserId: data.healie_user_id,
    }),
    getHealerHealieWorkflowBundle({
      healerUserId: params.healerUserId,
      healieUserIds: [data.healie_user_id],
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
              .from("healer_availability_slots")
              .select(
                "id, healer_user_id:healer_user_id, starts_at, ends_at, mode, status, location_label, meeting_provider",
              )
              .eq("id", data.slot_id)
              .eq("healer_user_id", params.healerUserId)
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
    getHealerProfileByUserId(params.healerUserId),
    getLatestAppointmentPaymentSummary({
      appointmentId: data.id,
      healieUserId: data.healie_user_id,
    }),
  ]);

  const profile = profiles.get(data.healie_user_id);
  const authUser = authUsers.get(data.healie_user_id);
  const consultationProfile = consultationProfiles.get(data.healie_user_id);
  const assessment = workflow.assessmentsByHealie.get(data.healie_user_id);
  const chat = workflow.chatsByHealie.get(data.healie_user_id);
  const careStatus = workflow.careStatusesByHealie.get(data.healie_user_id);
  const followUpTasks =
    workflow.followUpTasksByHealie.get(data.healie_user_id) ?? [];
  const dueTasks = followUpTasks.filter(
    (task) =>
      task.status === "open" && getTimestampMs(task.due_at) <= Date.now(),
  );
  const appointmentType = deriveDashboardAppointmentType({
    appointmentHistoryCount: healieAppointments.length,
    careStatus: careStatus?.care_status ?? "new_healie",
    dueFollowUpCount: dueTasks.length,
    latestChatEscalation: chat?.latest_chat_escalation ?? false,
  });
  const healerProfile = profiles.get(params.healerUserId);
  const healerAuthUser = authUsers.get(params.healerUserId);
  const healerPhotoUrl = await createHealerProfilePhotoSignedUrl(
    healerListingProfile?.photo_path ?? null,
  );
  const healiePhotoUrl = await createHealieProfilePhotoSignedUrl(
    consultationProfile?.photo_path ?? null,
  );
  const noteHistory = workflow.notesByHealie.get(data.healie_user_id) ?? [];
  const healerBrief = buildHealerBrief({
    assessment,
    chat,
    careStatus,
    followUpTasks,
  });
  const timeline = buildHealieTimeline({
    healieUserId: data.healie_user_id,
    appointments: healieAppointments,
    noteHistory,
    followUpTasks,
    assessment,
    chat,
  });
  const appointmentById = new Map(
    healieAppointments.map((entry) => [entry.id, entry]),
  );
  const prescriptionEmailHistory = await listHealiePrescriptionEmailHistory({
    healieUserId: data.healie_user_id,
    appointmentIds: healieAppointments.map((entry) => entry.id),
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
      healie_user_id: data.healie_user_id,
      healie_name:
        authUser?.full_name?.trim() ||
        profile?.full_name?.trim() ||
        "SheHealy healie",
      healie_photo_url: healiePhotoUrl,
      healie_email: authUser?.email ?? null,
      healie_age: computeAgeFromDateOfBirth(
        consultationProfile?.date_of_birth ?? null,
      ),
      healie_gender: formatHealieGenderLabel(
        consultationProfile?.gender,
        consultationProfile?.gender_self_describe,
      ),
      healie_phone_number: consultationProfile?.phone_number?.trim() || null,
      healer_name: formatHealerDisplayName(
        healerAuthUser?.full_name?.trim() ||
          healerProfile?.full_name?.trim() ||
          "SheHealy healer",
        undefined,
        healerListingProfile?.salutation,
      ),
      healer_email: healerAuthUser?.email ?? null,
      healer_photo_url: healerPhotoUrl,
      starts_at: data.starts_at,
      ends_at: data.ends_at,
      created_at: data.created_at,
      duration_minutes: getAppointmentDurationMinutes(
        data.starts_at,
        data.ends_at,
      ),
      mode: data.mode,
      status: data.status,
      can_reschedule: canHealerRescheduleAppointment(data),
      appointment_type: appointmentType,
      payment_badge: getHealerPaymentBadge(paymentSummary?.status ?? null),
      location_label: currentSlot?.location_label?.trim() || null,
      meeting_provider: currentSlot?.meeting_provider?.trim() || null,
      booking_notes: data.booking_notes,
    },
    video_access: getVideoAccessStateForAppointment({
      appointment: {
        id: data.id,
        healie_user_id: data.healie_user_id,
        healer_user_id: params.healerUserId,
        mode: data.mode as AppointmentVideoMode,
        status: data.status as AppointmentVideoStatus,
        starts_at: data.starts_at,
        ends_at: data.ends_at,
      },
      role: "healer",
    }),
    latest_assessment_summary: assessment?.latest_summary ?? null,
    latest_assessment_at: assessment?.latest_timestamp ?? null,
    healer_brief: healerBrief,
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
          prescription_status: noteResult.note.prescription_status ?? "draft",
          finalized_at: noteResult.note.finalized_at ?? null,
          prescription_sent_at: noteResult.note.prescription_sent_at ?? null,
          created_at: noteResult.note.created_at,
          updated_at: noteResult.note.updated_at,
        }
      : null,
  };
}

export async function getHealerAppointmentRescheduleData(params: {
  healerUserId: string;
  appointmentId: string;
}): Promise<HealerAppointmentRescheduleData> {
  await normalizeOverdueAppointmentsStatus({
    healerUserId: params.healerUserId,
    appointmentId: params.appointmentId,
  });

  const { data, error } = await withTimeout(
    (async () =>
      supabaseServer
        .from("appointments")
        .select(
          "id, healie_user_id, slot_id, starts_at, ends_at, mode, status, booking_notes",
        )
        .eq("id", params.appointmentId)
        .eq("healer_user_id", params.healerUserId)
        .maybeSingle<RawHealerAppointmentRescheduleRecord>())(),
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

  if (!canHealerRescheduleAppointment(data)) {
    throw new Error(
      "Only future requested or confirmed appointments can be rescheduled.",
    );
  }

  const [
    profiles,
    authUsers,
    consultationProfiles,
    healieAppointments,
    workflow,
    currentSlot,
    healerSalutations,
  ] = await Promise.all([
    getProfiles([data.healie_user_id, params.healerUserId]),
    getAuthUsers([data.healie_user_id, params.healerUserId]),
    getHealieConsultationProfiles([data.healie_user_id]),
    listHealerAppointmentsByHealie({
      healerUserId: params.healerUserId,
      healieUserId: data.healie_user_id,
    }),
    getHealerHealieWorkflowBundle({
      healerUserId: params.healerUserId,
      healieUserIds: [data.healie_user_id],
    }),
    data.slot_id
      ? withTimeout(
          (async () =>
            supabaseServer
              .from("healer_availability_slots")
              .select(
                "id, healer_user_id:healer_user_id, starts_at, ends_at, mode, status, location_label, meeting_provider",
              )
              .eq("id", data.slot_id)
              .eq("healer_user_id", params.healerUserId)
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
    getHealerSalutations([params.healerUserId]),
  ]);

  const healieName =
    authUsers.get(data.healie_user_id)?.full_name?.trim() ||
    profiles.get(data.healie_user_id)?.full_name?.trim() ||
    "SheHealy healie";
  const healiePhotoUrl = await createHealieProfilePhotoSignedUrl(
    consultationProfiles.get(data.healie_user_id)?.photo_path ?? null,
  );
  const healerName = formatHealerDisplayName(
    authUsers.get(params.healerUserId)?.full_name?.trim() ||
      profiles.get(params.healerUserId)?.full_name?.trim() ||
      "SheHealy healer",
    undefined,
    healerSalutations.get(params.healerUserId),
  );
  const careStatus = workflow.careStatusesByHealie.get(data.healie_user_id);
  const followUpTasks =
    workflow.followUpTasksByHealie.get(data.healie_user_id) ?? [];
  const chat = workflow.chatsByHealie.get(data.healie_user_id);
  const dueTasks = followUpTasks.filter(
    (task) =>
      task.status === "open" && getTimestampMs(task.due_at) <= Date.now(),
  );
  const appointmentType = deriveDashboardAppointmentType({
    appointmentHistoryCount: healieAppointments.length,
    careStatus: careStatus?.care_status ?? "new_healie",
    dueFollowUpCount: dueTasks.length,
    latestChatEscalation: chat?.latest_chat_escalation ?? false,
  });

  return {
    appointment: {
      id: data.id,
      healie_user_id: data.healie_user_id,
      healie_name: healieName,
      healie_photo_url: healiePhotoUrl,
      healer_name: healerName,
      starts_at: data.starts_at,
      ends_at: data.ends_at,
      duration_minutes: getAppointmentDurationMinutes(
        data.starts_at,
        data.ends_at,
      ),
      status: data.status,
      can_reschedule: canHealerRescheduleAppointment(data),
      consultation_mode: data.mode,
      appointment_type: appointmentType,
      location_label: currentSlot?.location_label ?? null,
      meeting_provider: currentSlot?.meeting_provider ?? null,
      href: `/healer/consultations/${data.id}`,
    },
  };
}

export async function saveHealerConsultationDetail(params: {
  healerUserId: string;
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
  appointmentOutcome?: HealerAppointmentOutcome | null | undefined;
  careStatus?: HealerCareStatus | null | undefined;
  careStatusNote?: string | null | undefined;
  nextReviewDueAt?: string | null | undefined;
  followUpTaskTitle?: string | null | undefined;
  followUpTaskNotes?: string | null | undefined;
  followUpTaskType?: HealerFollowUpTaskType | null | undefined;
  followUpTaskStatus?: HealerFollowUpTaskStatus | null | undefined;
  prescriptionStatus?: HealerPrescriptionStatus | null | undefined;
}): Promise<HealerConsultationDetail> {
  const appointment = await getHealerConsultationDetail({
    healerUserId: params.healerUserId,
    appointmentId: params.appointmentId,
  });
  assertValidHealerAppointmentStatusTransition({
    currentStatus: appointment.appointment.status,
    nextStatus: params.status,
  });

  if (
    params.status === "confirmed" &&
    appointment.appointment.status !== "confirmed" &&
    !(await isAppointmentPaymentCapturedOrNotRequired(params.appointmentId))
  ) {
    throw new HealerAppointmentTransitionError(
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
    throw new Error(HEALER_UNATTENDED_PRESCRIPTION_ERROR);
  }

  const { error: appointmentError } = await withTimeout(
    (async () =>
      supabaseServer
        .from("appointments")
        .update({
          status: params.status,
          cancelled_by_role: params.status === "cancelled" ? "healer" : null,
        })
        .eq("id", params.appointmentId)
        .eq("healer_user_id", params.healerUserId))(),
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
        supabaseServer.from("healer_consultation_notes").upsert(
          {
            appointment_id: params.appointmentId,
            healer_user_id: params.healerUserId,
            healie_user_id: appointment.appointment.healie_user_id,
            note_text: params.noteText?.trim() || null,
            prescription_text: params.prescriptionText?.trim() || null,
            follow_up_plan: params.followUpPlan?.trim() || null,
            presenting_concern: params.presentingConcern?.trim() || null,
            clinical_observations: params.clinicalObservations?.trim() || null,
            care_plan: params.carePlan?.trim() || null,
            follow_up_at: params.followUpAt ?? null,
            appointment_outcome: params.appointmentOutcome ?? null,
            prescription_status:
              params.prescriptionStatus ??
              (params.status === "completed" ? "finalized" : "draft"),
            finalized_at:
              (params.prescriptionStatus ??
                (params.status === "completed" ? "finalized" : "draft")) ===
              "finalized"
                ? new Date().toISOString()
                : null,
            prescription_sent_at:
              (params.prescriptionStatus ??
                (params.status === "completed" ? "finalized" : "draft")) ===
              "finalized"
                ? new Date().toISOString()
                : null,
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
        healer_user_id: params.healerUserId,
        healie_user_id: appointment.appointment.healie_user_id,
        latest_appointment_id: params.appointmentId,
        care_status:
          params.careStatus ??
          appointment.care_status?.status ??
          (params.status === "completed" ? "ongoing_care" : "new_healie"),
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
            .from("healer_healie_care_statuses")
            .upsert(statusPayload, {
              onConflict: "healer_user_id,healie_user_id",
            }))(),
        8000,
      );

      if (
        careStatusError &&
        !isMissingNamedTableError(
          careStatusError,
          "healer_healie_care_statuses",
        )
      ) {
        throw new Error(
          careStatusError.message || "Failed to update healie care status.",
        );
      }
    } catch (error) {
      if (!isMissingNamedTableError(error, "healer_healie_care_statuses")) {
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
              .from("healer_follow_up_tasks")
              .select("id")
              .eq("healer_user_id", params.healerUserId)
              .eq("appointment_id", params.appointmentId)
              .eq("status", "open")
              .order("created_at", { ascending: false })
              .limit(1)
              .maybeSingle<{ id: string }>())(),
          8000,
        );

      if (
        existingTaskError &&
        !isMissingNamedTableError(existingTaskError, "healer_follow_up_tasks")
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
              .from("healer_follow_up_tasks")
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
          !isMissingNamedTableError(updateTaskError, "healer_follow_up_tasks")
        ) {
          throw new Error(
            updateTaskError.message || "Failed to update the follow-up task.",
          );
        }
      } else {
        const { error: insertTaskError } = await withTimeout(
          (async () =>
            supabaseServer.from("healer_follow_up_tasks").insert({
              healer_user_id: params.healerUserId,
              healie_user_id: appointment.appointment.healie_user_id,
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
          !isMissingNamedTableError(insertTaskError, "healer_follow_up_tasks")
        ) {
          throw new Error(
            insertTaskError.message || "Failed to create the follow-up task.",
          );
        }
      }
    } catch (error) {
      if (!isMissingNamedTableError(error, "healer_follow_up_tasks")) {
        throw error;
      }
    }
  }

  const updatedDetail = await getHealerConsultationDetail({
    healerUserId: params.healerUserId,
    appointmentId: params.appointmentId,
  });

  const [healerProfiles, healerSalutations] = await Promise.all([
    getProfiles([params.healerUserId]),
    getHealerSalutations([params.healerUserId]),
  ]);
  const healerName = formatHealerDisplayName(
    healerProfiles.get(params.healerUserId)?.full_name,
    undefined,
    healerSalutations.get(params.healerUserId),
  );

  if (appointment.appointment.status !== updatedDetail.appointment.status) {
    try {
      await queueAppointmentStatusChangedNotification({
        appointmentId: params.appointmentId,
        healieUserId: updatedDetail.appointment.healie_user_id,
        healerName: healerName,
        startsAt: updatedDetail.appointment.starts_at,
        consultationMode: updatedDetail.appointment.mode,
        previousStatus: appointment.appointment.status,
        nextStatus: updatedDetail.appointment.status,
      });
      await queueHealerAppointmentStatusChangedNotification({
        appointmentId: params.appointmentId,
        healerUserId: params.healerUserId,
        healieUserId: updatedDetail.appointment.healie_user_id,
        healerName,
        healieName: updatedDetail.appointment.healie_name,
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
        healerUserId: params.healerUserId,
        previousStatus: appointment.appointment.status,
        nextStatus: updatedDetail.appointment.status,
      });
    } catch (calendarSyncError) {
      console.error(
        "Failed to queue Google Calendar consultation status sync.",
        {
          appointmentId: params.appointmentId,
          error:
            calendarSyncError instanceof Error
              ? calendarSyncError.message
              : "Unknown Google Calendar sync error.",
        },
      );
    }
  }

  if (
    updatedDetail.notes_available &&
    updatedDetail.appointment.status === "completed" &&
    (appointment.appointment.status !== "completed" || hasNoteContent) &&
    updatedDetail.note?.updated_at
  ) {
    try {
      await queueCompletedConsultationHealieEmail({
        detail: updatedDetail,
        healerName,
      });
    } catch (notificationError) {
      console.error("Failed to queue completed consultation healie email.", {
        appointmentId: params.appointmentId,
        error:
          notificationError instanceof Error
            ? notificationError.message
            : "Unknown notification error.",
      });
    }
  }

  invalidateHealerWorkspaceCache(params.healerUserId);

  return appointment.notes_available
    ? updatedDetail
    : {
        ...updatedDetail,
        notes_available: false,
        note: null,
    };
}

export async function saveHealerPrescriptionDraft(params: {
  healerUserId: string;
  appointmentId: string;
  noteText?: string | null | undefined;
  prescriptionText?: string | null | undefined;
  followUpPlan?: string | null | undefined;
  presentingConcern?: string | null | undefined;
  clinicalObservations?: string | null | undefined;
  carePlan?: string | null | undefined;
  followUpAt?: string | null | undefined;
  careStatus?: HealerCareStatus | null | undefined;
  careStatusNote?: string | null | undefined;
  nextReviewDueAt?: string | null | undefined;
}): Promise<HealerConsultationDetail> {
  const detail = await getHealerConsultationDetail({
    healerUserId: params.healerUserId,
    appointmentId: params.appointmentId,
  });

  return saveHealerConsultationDetail({
    healerUserId: params.healerUserId,
    appointmentId: params.appointmentId,
    status: detail.appointment.status as
      | "payment_pending"
      | "requested"
      | "confirmed"
      | "completed"
      | "cancelled"
      | "no_show"
      | "payment_failed"
      | "payment_expired",
    noteText: params.noteText,
    prescriptionText: params.prescriptionText,
    followUpPlan: params.followUpPlan,
    presentingConcern: params.presentingConcern,
    clinicalObservations: params.clinicalObservations,
    carePlan: params.carePlan,
    followUpAt: params.followUpAt,
    appointmentOutcome: detail.note?.appointment_outcome ?? null,
    careStatus: params.careStatus,
    careStatusNote: params.careStatusNote,
    nextReviewDueAt: params.nextReviewDueAt,
    prescriptionStatus: "draft",
  });
}

export async function sendHealerPrescriptionToHealie(params: {
  healerUserId: string;
  appointmentId: string;
  noteText?: string | null;
  presentingConcern?: string | null;
  clinicalObservations?: string | null;
  carePlan?: string | null;
  followUpAt?: string | null;
  medications?: HealerPrescriptionMedicationInput[];
}): Promise<HealerPrescriptionSendResult> {
  const detail = await getHealerConsultationDetail({
    healerUserId: params.healerUserId,
    appointmentId: params.appointmentId,
  });

  if (detail.appointment.status === "no_show") {
    throw new Error(HEALER_UNATTENDED_PRESCRIPTION_ERROR);
  }

  const healieEmail = detail.appointment.healie_email?.trim() || null;

  if (!healieEmail) {
    throw new Error(
      "This healie doesn't have a registered email address yet.",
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
      "Add prescription details before sending them to the healie.",
    );
  }

  const savedPrescriptionNote = await persistSentPrescriptionAsConsultationNote(
    {
      detail,
      healerUserId: params.healerUserId,
      appointmentId: params.appointmentId,
      noteText: params.noteText,
      presentingConcern: params.presentingConcern,
      clinicalObservations: params.clinicalObservations,
      carePlan: params.carePlan,
      followUpAt: params.followUpAt,
      medications,
    },
  );

  if (detail.appointment.status !== "completed") {
    const { error: appointmentError } = await withTimeout(
      (async () =>
        supabaseServer
          .from("appointments")
          .update({
            status: "completed",
          })
          .eq("id", params.appointmentId)
          .eq("healer_user_id", params.healerUserId))(),
      8000,
    );

    if (appointmentError) {
      throw new Error(
        appointmentError.message || "Failed to complete the consultation.",
      );
    }
  }

  const prescriptionEvent = await getPrescriptionNotificationEvent({
    healieUserId: detail.appointment.healie_user_id,
    appointmentId: params.appointmentId,
  });
  const savedMedications = getPrescriptionMedicationRowsFromNote(
    savedPrescriptionNote,
  );

  const prescriptionNotificationResult =
    await queueHealiePrescriptionPdfNotification({
      appointmentId: params.appointmentId,
      healerUserId: params.healerUserId,
      healieUserId: detail.appointment.healie_user_id,
      healieEmail,
      healieName: detail.appointment.healie_name,
      healerName: detail.appointment.healer_name,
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
        healieUserId: detail.appointment.healie_user_id,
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

  invalidateHealerWorkspaceCache(params.healerUserId);

  return {
    queued: true,
    healie_email: healieEmail,
  };
}

export async function rescheduleHealerAppointment(params: {
  healerUserId: string;
  appointmentId: string;
  startsAt: string;
  endsAt: string;
  reason?: string | null;
  notifyHealie?: boolean;
  notifyHealer?: boolean;
}): Promise<HealerAppointmentRescheduleData> {
  const { data: appointment, error: appointmentError } = await withTimeout(
    (async () =>
      supabaseServer
        .from("appointments")
        .select(
          "id, healie_user_id, slot_id, starts_at, ends_at, mode, status, booking_notes",
        )
        .eq("id", params.appointmentId)
        .eq("healer_user_id", params.healerUserId)
        .maybeSingle<RawHealerAppointmentRescheduleRecord>())(),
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

  if (!canHealerRescheduleAppointment(appointment)) {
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
    return getHealerAppointmentRescheduleData({
      healerUserId: params.healerUserId,
      appointmentId: params.appointmentId,
    });
  }

  const [currentSlotResult, overlappingSlotsResult] = await Promise.all([
    appointment.slot_id
      ? withTimeout(
          (async () =>
            supabaseServer
              .from("healer_availability_slots")
              .select(
                "id, healer_user_id:healer_user_id, starts_at, ends_at, mode, status, location_label, meeting_provider",
              )
              .eq("id", appointment.slot_id)
              .eq("healer_user_id", params.healerUserId)
              .maybeSingle<RawSlotRecord>())(),
          8000,
        )
      : Promise.resolve({ data: null, error: null }),
    withTimeout(
      (async () =>
        supabaseServer
          .from("healer_availability_slots")
          .select(
            "id, healer_user_id:healer_user_id, starts_at, ends_at, mode, status, location_label, meeting_provider",
          )
          .eq("healer_user_id", params.healerUserId)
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
      "The selected time overlaps with another of your booked appointments.",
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
          .from("healer_availability_slots")
          .delete()
          .in("id", replaceableSlotIds)
          .eq("healer_user_id", params.healerUserId))(),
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
          .from("healer_availability_slots")
          .update({ status: "available" })
          .eq("id", currentSlot.id)
          .eq("healer_user_id", params.healerUserId))(),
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
        .from("healer_availability_slots")
        .insert({
          healer_user_id: params.healerUserId,
          starts_at: params.startsAt,
          ends_at: params.endsAt,
          mode: appointment.mode,
          status: "booked",
          location_label: currentSlot?.location_label?.trim() || "Online",
          meeting_provider: currentSlot?.meeting_provider?.trim() || null,
          metadata: {},
        })
        .select(
          "id, healer_user_id:healer_user_id, starts_at, ends_at, mode, status, location_label, meeting_provider",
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
        .eq("healer_user_id", params.healerUserId))(),
    8000,
  );

  if (updateAppointmentError) {
    throw new Error(
      updateAppointmentError.message || "Failed to reschedule the appointment.",
    );
  }

  invalidateHealerDirectoryCache();
  invalidateHealerWorkspaceCache(params.healerUserId);
  invalidateAdminWorkspaceCache();

  const [profiles, authUsers, healerSalutations] = await Promise.all([
    getProfiles([appointment.healie_user_id, params.healerUserId]),
    getAuthUsers([appointment.healie_user_id, params.healerUserId]),
    getHealerSalutations([params.healerUserId]),
  ]);

  const healieName =
    authUsers.get(appointment.healie_user_id)?.full_name?.trim() ||
    profiles.get(appointment.healie_user_id)?.full_name?.trim() ||
    "SheHealy healie";
  const healerName = formatHealerDisplayName(
    authUsers.get(params.healerUserId)?.full_name?.trim() ||
      profiles.get(params.healerUserId)?.full_name?.trim() ||
      "SheHealy healer",
    undefined,
    healerSalutations.get(params.healerUserId),
  );

  try {
    const notificationResults = await queueAppointmentRescheduledNotifications({
      appointmentId: params.appointmentId,
      healieUserId: appointment.healie_user_id,
      healerUserId: params.healerUserId,
      healieName,
      healerName: healerName,
      previousStartsAt: appointment.starts_at,
      nextStartsAt: targetSlot.starts_at,
      consultationMode: targetSlot.mode,
      notifyHealie: params.notifyHealie,
      notifyHealer: params.notifyHealer,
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
        healerUserId: params.healerUserId,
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

  return getHealerAppointmentRescheduleData({
    healerUserId: params.healerUserId,
    appointmentId: params.appointmentId,
  });
}

export async function updateHealerHealieCareStatus(params: {
  healerUserId: string;
  healieUserId: string;
  latestAppointmentId?: string | null;
  careStatus?: HealerCareStatus | null;
  notes?: string | null;
  nextReviewDueAt?: string | null;
  markReviewed?: boolean;
}): Promise<HealerHealieCareStatusDetail> {
  const existingStatus = (
    await listCareStatusesByHealieIds(params.healerUserId, [
      params.healieUserId,
    ])
  ).get(params.healieUserId);

  const payload = {
    healer_user_id: params.healerUserId,
    healie_user_id: params.healieUserId,
    latest_appointment_id:
      params.latestAppointmentId ??
      existingStatus?.latest_appointment_id ??
      null,
    care_status:
      params.careStatus ??
      existingStatus?.care_status ??
      ("ongoing_care" as HealerCareStatus),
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
        .from("healer_healie_care_statuses")
        .upsert(payload, {
          onConflict: "healer_user_id,healie_user_id",
        })
        .select("care_status, notes, last_reviewed_at, next_review_due_at")
        .single<{
          care_status: HealerCareStatus;
          notes: string | null;
          last_reviewed_at: string | null;
          next_review_due_at: string | null;
        }>())(),
    8000,
  );

  if (error) {
    throw new Error(error.message || "Failed to update healie care status.");
  }

  invalidateHealerWorkspaceCache(params.healerUserId);

  return {
    status: data.care_status,
    notes: data.notes,
    last_reviewed_at: data.last_reviewed_at,
    next_review_due_at: data.next_review_due_at,
  };
}

export async function listHealersForAdmin(): Promise<
  Array<{
    user_id: string;
    full_name: string;
    slug: string;
    salutation: HealerSalutation;
    license_number: string;
    years_experience: number;
    verification_status: "pending" | "verified" | "rejected";
    is_accepting_healies: boolean;
    terminated: boolean;
    fee_amount: number | null;
    fee_currency: string | null;
  }>
> {
  const { data, error } = await withTimeout(
    (async () =>
      supabaseServer
        .from("healer_profiles")
        .select(
          "user_id, slug, salutation, license_number, years_experience, verification_status, is_accepting_healies, fee_amount, fee_currency",
        )
        .order("created_at", { ascending: false }))(),
    8000,
  );

  if (error) {
    throw new Error(
      error.message || "Failed to load healers for admin review.",
    );
  }

  const healerProfiles = (data ?? []) as Array<{
    user_id: string;
    slug: string;
    salutation: HealerSalutation;
    license_number: string;
    years_experience: number;
    verification_status: "pending" | "verified" | "rejected";
    is_accepting_healies: boolean;
    fee_amount: number | null;
    fee_currency: string | null;
  }>;

  const profiles = await getProfiles(
    healerProfiles.map((entry) => entry.user_id),
  );

  return healerProfiles.map((entry) => ({
    ...entry,
    full_name: formatHealerDisplayName(
      profiles.get(entry.user_id)?.full_name,
      "Healer",
      entry.salutation,
    ),
    terminated: !entry.is_accepting_healies,
  }));
}

export async function updateHealerVerificationStatus(params: {
  healerUserId: string;
  verificationStatus: "pending" | "verified" | "rejected";
}): Promise<void> {
  const { error } = await withTimeout(
    (async () =>
      supabaseServer
        .from("healer_profiles")
        .update({
          verification_status: params.verificationStatus,
          verified_at:
            params.verificationStatus === "verified"
              ? new Date().toISOString()
              : null,
        })
        .eq("user_id", params.healerUserId))(),
    8000,
  );

  if (error) {
    throw new Error(error.message || "Failed to update healer verification.");
  }

  invalidateHealerDirectoryCache();
}

export async function terminateHealerProfile(params: {
  healerUserId: string;
}): Promise<void> {
  const { error } = await withTimeout(
    (async () =>
      supabaseServer
        .from("healer_profiles")
        .update({
          is_accepting_healies: false,
        })
        .eq("user_id", params.healerUserId))(),
    8000,
  );

  if (error) {
    throw new Error(error.message || "Failed to terminate healer access.");
  }

  invalidateHealerDirectoryCache();
}

export async function restoreHealerProfile(params: {
  healerUserId: string;
}): Promise<void> {
  const { error } = await withTimeout(
    (async () =>
      supabaseServer
        .from("healer_profiles")
        .update({
          is_accepting_healies: true,
        })
        .eq("user_id", params.healerUserId))(),
    8000,
  );

  if (error) {
    throw new Error(error.message || "Failed to re-enable healer access.");
  }

  invalidateHealerDirectoryCache();
}
