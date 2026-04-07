import { revalidateTag, unstable_cache } from 'next/cache';

import { supabaseServer } from '@/lib/supabase-server';
import { withTimeout } from '@/lib/withTimeout';
import {
  computeAgeFromDateOfBirth,
  formatPatientGenderLabel,
  type PatientConsultationGender,
} from '@/src/features/patient/lib/patientProfile';
import {
  queueAppointmentStatusChangedNotification,
  queueConsultationNoteAvailableNotification,
  queueDoctorAppointmentStatusChangedNotification,
} from '@/src/shared/lib/notifications';
import {
  buildAssessmentSummary,
  extractAssessmentSignals,
  type AssessmentAnswerRecord,
  type AssessmentSignalSnapshot,
} from '@/src/shared/lib/assessmentSummary';
import {
  invalidateDoctorDirectoryCache,
  normalizeLegacyAvailableSlots,
  type DoctorConsultationMode,
} from '@/src/shared/lib/doctors';

export type DoctorAvailabilitySlot = {
  id: string;
  starts_at: string;
  ends_at: string;
  mode: DoctorConsultationMode;
  status: 'available' | 'blocked' | 'booked' | 'cancelled';
  location_label: string | null;
  meeting_provider: string | null;
};

const DOCTOR_WORKSPACE_REVALIDATE_SECONDS = 30;

function getDoctorWorkspaceTag(doctorUserId: string): string {
  return `doctor-workspace:${doctorUserId}`;
}

export function invalidateDoctorWorkspaceCache(doctorUserId: string): void {
  revalidateTag(getDoctorWorkspaceTag(doctorUserId), 'max');
}

export type DoctorAssignedPatient = {
  patient_user_id: string;
  patient_name: string;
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
  | 'new_patient'
  | 'ongoing_care'
  | 'high_attention'
  | 'awaiting_response'
  | 'completed_care';

export type DoctorFollowUpTaskType =
  | 'check_in'
  | 'medication_review'
  | 'reassess_sleep'
  | 'follow_up_visit'
  | 'care_plan_review'
  | 'custom';

export type DoctorFollowUpTaskStatus = 'open' | 'completed' | 'cancelled';

export type DoctorAppointmentOutcome =
  | 'routine_follow_up'
  | 'requires_follow_up'
  | 'referred_out'
  | 'self_help_plan_given'
  | 'urgent_review_needed';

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
  kind: 'assessment' | 'chat' | 'appointment' | 'consultation_note' | 'follow_up';
  title: string;
  timestamp: string;
  href: string | null;
  tone: 'default' | 'attention' | 'positive';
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
    patient_email: string | null;
    patient_age: number | null;
    patient_gender: string | null;
    patient_phone_number: string | null;
    starts_at: string;
    ends_at: string | null;
    mode: DoctorConsultationMode;
    status: string;
    booking_notes: string | null;
  };
  latest_assessment_summary: string | null;
  latest_assessment_at: string | null;
  doctor_brief: DoctorPatientBrief;
  note: DoctorConsultationNote | null;
  care_status: DoctorPatientCareStatusDetail | null;
  follow_up_tasks: DoctorFollowUpTask[];
  timeline: DoctorPatientTimelineEvent[];
  prescription_history: Array<{
    appointment_id: string;
    starts_at: string | null;
    prescription_text: string | null;
    care_plan: string | null;
    updated_at: string;
  }>;
  notes_available: boolean;
};

export type DoctorDashboardActionItem = {
  id: string;
  title: string;
  meta: string;
  href: string;
  tone: 'default' | 'attention' | 'positive';
};

export type DoctorDashboardData = {
  availability_count: number;
  assigned_patients_count: number;
  upcoming_consultations_count: number;
  pending_consultations_count: number;
  follow_ups_due_count: number;
  notes_pending_count: number;
  high_attention_patients_count: number;
  today_consultations_count: number;
  today_consultations: DoctorDashboardActionItem[];
  due_follow_ups: DoctorDashboardActionItem[];
  patients_requiring_review: DoctorDashboardActionItem[];
};

export type DoctorWorkQueuePriority = 'urgent' | 'high' | 'medium' | 'low';

export type DoctorWorkQueueSectionId =
  | 'urgent_attention'
  | 'due_follow_ups'
  | 'pending_consultation_notes'
  | 'upcoming_today';

export type DoctorWorkQueueItem = {
  id: string;
  patient_user_id: string;
  patient_name: string;
  appointment_id: string | null;
  title: string;
  reason: string;
  priority: DoctorWorkQueuePriority;
  due_at: string | null;
  href: string;
  care_status: DoctorCareStatus;
  latest_chat_severity: string | null;
  latest_chat_escalation: boolean;
  open_follow_up_count: number;
  due_follow_up_count: number;
  last_contact_at: string | null;
};

export type DoctorWorkQueueSection = {
  id: DoctorWorkQueueSectionId;
  title: string;
  description: string;
  items: DoctorWorkQueueItem[];
};

export type DoctorWorkQueueResponse = {
  generated_at: string;
  summary: {
    urgent_attention_count: number;
    due_follow_ups_count: number;
    pending_consultation_notes_count: number;
    upcoming_today_count: number;
  };
  sections: DoctorWorkQueueSection[];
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

type ProfileRecord = {
  id: string;
  full_name: string | null;
};

type AuthUserLookup = {
  id: string;
  email: string | null;
  full_name: string | null;
};

type PatientConsultationProfileRecord = {
  user_id: string;
  date_of_birth: string | null;
  gender: PatientConsultationGender | null;
  gender_self_describe: string | null;
  phone_number: string | null;
};

let patientProfilesSupportConsultationFields = true;

type AssessmentSessionLookup = {
  id: string;
  patient_user_id: string;
  completed_at: string | null;
  last_activity_at: string | null;
};

type AssessmentAnswerLookup = {
  assessment_session_id: string;
  response_value: AssessmentAnswerRecord['response_value'];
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
  sender_role: 'assistant' | 'patient';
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
    error.message.includes("Could not find the table 'public.doctor_consultation_notes'")
  );
}

function isMissingPatientConsultationProfileColumnError(error: {
  message?: string | null;
  details?: string | null;
} | null): boolean {
  const combinedMessage = `${error?.message ?? ''} ${error?.details ?? ''}`.toLowerCase();

  return (
    combinedMessage.includes('patient_profiles.date_of_birth') ||
    combinedMessage.includes('patient_profiles.gender') ||
    combinedMessage.includes('patient_profiles.gender_self_describe') ||
    combinedMessage.includes('patient_profiles.phone_number') ||
    combinedMessage.includes('column date_of_birth does not exist') ||
    combinedMessage.includes('column gender does not exist') ||
    combinedMessage.includes('column gender_self_describe does not exist') ||
    combinedMessage.includes('column phone_number does not exist')
  );
}

async function getProfiles(userIds: string[]): Promise<Map<string, ProfileRecord>> {
  const uniqueUserIds = [...new Set(userIds)];

  if (uniqueUserIds.length === 0) {
    return new Map();
  }

  const { data, error } = await withTimeout(
    (async () =>
      supabaseServer.from('profiles').select('id, full_name').in('id', uniqueUserIds))(),
    8000
  );

  if (error) {
    throw new Error(error.message || 'Failed to load profile records.');
  }

  return new Map(((data ?? []) as ProfileRecord[]).map((entry) => [entry.id, entry]));
}

async function getAuthUsers(userIds: string[]): Promise<Map<string, AuthUserLookup>> {
  const uniqueUserIds = [...new Set(userIds)];

  if (uniqueUserIds.length === 0) {
    return new Map();
  }

  const lookups = await Promise.all(
    uniqueUserIds.map(async (userId) => {
      const { data, error } = await withTimeout(supabaseServer.auth.admin.getUserById(userId), 8000);

      if (error) {
        throw new Error(error.message || 'Failed to load auth user.');
      }

      return {
        id: userId,
        email: data.user?.email ?? null,
        full_name:
          typeof data.user?.user_metadata?.full_name === 'string'
            ? data.user.user_metadata.full_name
            : null,
      } satisfies AuthUserLookup;
    })
  );

  return new Map(lookups.map((entry) => [entry.id, entry]));
}

async function getPatientConsultationProfiles(
  userIds: string[]
): Promise<Map<string, PatientConsultationProfileRecord>> {
  const uniqueUserIds = [...new Set(userIds)];

  if (uniqueUserIds.length === 0) {
    return new Map();
  }

  if (patientProfilesSupportConsultationFields) {
    const { data, error } = await withTimeout(
      (async () =>
        supabaseServer
          .from('patient_profiles')
          .select('user_id, date_of_birth, gender, gender_self_describe, phone_number')
          .in('user_id', uniqueUserIds))(),
      8000
    );

    if (!error) {
      return new Map(
        ((data ?? []) as PatientConsultationProfileRecord[]).map((entry) => [entry.user_id, entry])
      );
    }

    if (!isMissingPatientConsultationProfileColumnError(error)) {
      throw new Error(error.message || 'Failed to load patient consultation profiles.');
    }

    patientProfilesSupportConsultationFields = false;
  }

  return new Map();
}

function getTimestampMs(value: string | null | undefined): number {
  if (!value) {
    return 0;
  }

  const timestamp = Date.parse(value);
  return Number.isNaN(timestamp) ? 0 : timestamp;
}

function pickLatestTimestamp(values: Array<string | null | undefined>): string | null {
  let latestValue: string | null = null;
  let latestTimestamp = 0;

  for (const value of values) {
    const timestamp = getTimestampMs(value);

    if (timestamp > latestTimestamp) {
      latestTimestamp = timestamp;
      latestValue = value ?? null;
    }
  }

  return latestValue;
}

function pickEarliestTimestamp(values: Array<string | null | undefined>): string | null {
  let earliestValue: string | null = null;
  let earliestTimestamp = Number.POSITIVE_INFINITY;

  for (const value of values) {
    const timestamp = getTimestampMs(value);

    if (timestamp <= 0) {
      continue;
    }

    if (timestamp < earliestTimestamp) {
      earliestTimestamp = timestamp;
      earliestValue = value ?? null;
    }
  }

  return earliestValue;
}

function truncateText(value: string | null, maxLength: number): string | null {
  if (!value) {
    return null;
  }

  const trimmed = value.trim();

  if (trimmed.length <= maxLength) {
    return trimmed;
  }

  return `${trimmed.slice(0, maxLength - 1).trimEnd()}...`;
}

function formatCareStatusLabel(status: DoctorCareStatus): string {
  switch (status) {
    case 'new_patient':
      return 'New patient';
    case 'ongoing_care':
      return 'Ongoing care';
    case 'high_attention':
      return 'High attention';
    case 'awaiting_response':
      return 'Awaiting response';
    case 'completed_care':
      return 'Completed care';
    default:
      return 'Patient status';
  }
}

function formatTaskTypeLabel(taskType: DoctorFollowUpTaskType): string {
  switch (taskType) {
    case 'check_in':
      return 'Check-in';
    case 'medication_review':
      return 'Medication review';
    case 'reassess_sleep':
      return 'Reassess sleep';
    case 'follow_up_visit':
      return 'Follow-up visit';
    case 'care_plan_review':
      return 'Care plan review';
    case 'custom':
      return 'Follow-up task';
    default:
      return 'Follow-up task';
  }
}

function formatModeLabel(mode: DoctorConsultationMode): string {
  switch (mode) {
    case 'voice':
      return 'Voice';
    case 'video':
      return 'Video';
    case 'chat':
      return 'Chat';
    case 'in_person':
      return 'In person';
    default:
      return mode;
  }
}

function isHighSeverityChat(value: string | null | undefined): boolean {
  return value === 'high';
}

function isSameLocalDay(value: string | null | undefined, reference = new Date()): boolean {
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

function hasStructuredConsultationNoteContent(
  note: ConsultationNoteRecord | null | undefined
): boolean {
  return Boolean(
    note &&
      (
        note.note_text?.trim() ||
        note.prescription_text?.trim() ||
        note.follow_up_plan?.trim() ||
        note.presenting_concern?.trim() ||
        note.clinical_observations?.trim() ||
        note.care_plan?.trim() ||
        note.follow_up_at ||
        note.appointment_outcome
      )
  );
}

function priorityRank(priority: DoctorWorkQueuePriority): number {
  switch (priority) {
    case 'urgent':
      return 4;
    case 'high':
      return 3;
    case 'medium':
      return 2;
    case 'low':
      return 1;
    default:
      return 0;
  }
}

function compareQueueItems(
  left: DoctorWorkQueueItem,
  right: DoctorWorkQueueItem,
  params?: { scheduledAscending?: boolean }
): number {
  const leftDueAt = getTimestampMs(left.due_at);
  const rightDueAt = getTimestampMs(right.due_at);
  const leftOverdue = leftDueAt > 0 && leftDueAt <= Date.now();
  const rightOverdue = rightDueAt > 0 && rightDueAt <= Date.now();

  if (leftOverdue !== rightOverdue) {
    return leftOverdue ? -1 : 1;
  }

  const leftPriority = priorityRank(left.priority);
  const rightPriority = priorityRank(right.priority);

  if (leftPriority !== rightPriority) {
    return rightPriority - leftPriority;
  }

  if (left.due_follow_up_count !== right.due_follow_up_count) {
    return right.due_follow_up_count - left.due_follow_up_count;
  }

  if (leftDueAt !== rightDueAt) {
    return params?.scheduledAscending ? leftDueAt - rightDueAt : rightDueAt - leftDueAt;
  }

  return getTimestampMs(right.last_contact_at) - getTimestampMs(left.last_contact_at);
}

function isMissingNamedTableError(error: unknown, tableName: string): boolean {
  return error instanceof Error && error.message.includes(`Could not find the table 'public.${tableName}'`);
}

function buildAssignedPatientRecords(params: {
  patientIds: string[];
  latestAppointmentByPatient: Map<string, RawDoctorAppointmentRecord>;
  profiles: Map<string, ProfileRecord>;
  authUsers: Map<string, AuthUserLookup>;
  consultationProfiles: Map<string, PatientConsultationProfileRecord>;
  workflow: {
    assessmentsByPatient: Map<string, PatientAssessmentContext>;
    chatsByPatient: Map<string, PatientChatContext>;
    careStatusesByPatient: Map<string, CareStatusRecord>;
    followUpTasksByPatient: Map<string, FollowUpTaskRecord[]>;
    notesByPatient: Map<string, ConsultationNoteRecord[]>;
  };
}): DoctorAssignedPatient[] {
  return params.patientIds.map((patientUserId) => {
    const latestAppointment = params.latestAppointmentByPatient.get(patientUserId);
    const profile = params.profiles.get(patientUserId);
    const authUser = params.authUsers.get(patientUserId);
    const consultationProfile = params.consultationProfiles.get(patientUserId);
    const assessment = params.workflow.assessmentsByPatient.get(patientUserId);
    const chat = params.workflow.chatsByPatient.get(patientUserId);
    const careStatus = params.workflow.careStatusesByPatient.get(patientUserId);
    const followUpTasks = params.workflow.followUpTasksByPatient.get(patientUserId) ?? [];
    const noteHistory = params.workflow.notesByPatient.get(patientUserId) ?? [];

    if (!latestAppointment) {
      throw new Error('Missing appointment while building assigned patients.');
    }

    const openFollowUpCount = followUpTasks.filter((task) => task.status === 'open').length;
    const dueFollowUpCount = followUpTasks.filter(
      (task) => task.status === 'open' && getTimestampMs(task.due_at) <= Date.now()
    ).length;
    const lastContactAt = pickLatestTimestamp([
      latestAppointment.starts_at,
      assessment?.latest_timestamp ?? null,
      chat?.last_chat_activity_at ?? null,
      noteHistory[0]?.updated_at ?? null,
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
        authUser?.full_name?.trim() || profile?.full_name?.trim() || 'SheHealy patient',
      patient_email: authUser?.email ?? null,
      patient_age: computeAgeFromDateOfBirth(consultationProfile?.date_of_birth ?? null),
      patient_gender: formatPatientGenderLabel(
        consultationProfile?.gender,
        consultationProfile?.gender_self_describe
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
      care_status: careStatus?.care_status ?? 'new_patient',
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

function getAssessmentTimelineTimestamp(session: AssessmentSessionLookup): string | null {
  return session.completed_at ?? session.last_activity_at ?? null;
}

function buildAssessmentSnapshotPoints(signals: AssessmentSignalSnapshot | null): string[] {
  if (!signals) {
    return [];
  }

  const points: string[] = [];

  if (signals.sleep_state) {
    points.push(`Sleep: ${signals.sleep_state}`);
  }

  if (typeof signals.energy_level === 'number') {
    points.push(`Energy strain: ${signals.energy_level}/5`);
  }

  if (typeof signals.focus_level === 'number') {
    points.push(`Focus strain: ${signals.focus_level}/5`);
  }

  if (signals.support_state) {
    points.push(`Support: ${signals.support_state}`);
  }

  if (typeof signals.safety_level === 'number') {
    points.push(`Emotional safety: ${signals.safety_level}/5`);
  }

  return points.slice(0, 4);
}

function buildAssessmentRiskFlags(params: {
  signals: AssessmentSignalSnapshot | null;
  latestChatEscalation: boolean;
  latestChatSeverity: string | null;
  careStatus: DoctorCareStatus;
  dueFollowUpCount: number;
}): string[] {
  const flags: string[] = [];

  if (params.latestChatEscalation) {
    flags.push('Recent Saheli chat recommended escalation.');
  }

  if (params.latestChatSeverity && params.latestChatSeverity !== 'low') {
    flags.push(`Latest Saheli chat risk signal: ${params.latestChatSeverity}.`);
  }

  if (params.signals?.safety_level !== null && params.signals?.safety_level !== undefined && params.signals.safety_level <= 2) {
    flags.push('Patient reported low emotional safety in the latest assessment.');
  }

  if (params.signals?.support_state === 'Not really') {
    flags.push('Patient reported limited available support.');
  }

  if (
    (params.signals?.energy_level ?? 0) >= 4 &&
    (params.signals?.focus_level ?? 0) >= 4
  ) {
    flags.push('High day-to-day strain across energy and focus.');
  }

  if (params.careStatus === 'high_attention') {
    flags.push('This patient is currently marked as high attention.');
  }

  if (params.dueFollowUpCount > 0) {
    flags.push('There are overdue follow-up tasks for this patient.');
  }

  return flags;
}

function getAssessmentStrainScore(signals: AssessmentSignalSnapshot | null): number | null {
  if (!signals) {
    return null;
  }

  const energy = signals.energy_level ?? 3;
  const focus = signals.focus_level ?? 3;
  const safety = signals.safety_level ?? 3;

  return energy + focus + (6 - safety);
}

function buildSinceLastVisitSummary(params: {
  latestSignals: AssessmentSignalSnapshot | null;
  previousSignals: AssessmentSignalSnapshot | null;
}): string | null {
  if (!params.latestSignals || !params.previousSignals) {
    return null;
  }

  const latestScore = getAssessmentStrainScore(params.latestSignals);
  const previousScore = getAssessmentStrainScore(params.previousSignals);

  if (latestScore === null || previousScore === null) {
    return null;
  }

  const delta = latestScore - previousScore;

  if (delta >= 2) {
    return 'Since the previous assessment, overall strain appears to be worsening.';
  }

  if (delta <= -2) {
    return 'Since the previous assessment, overall strain appears to be easing.';
  }

  if (
    params.latestSignals.support_state !== params.previousSignals.support_state &&
    params.latestSignals.support_state
  ) {
    return `Since the previous assessment, the patient's support picture has shifted to: ${params.latestSignals.support_state}.`;
  }

  return 'Since the previous assessment, symptom burden looks broadly stable.';
}

async function listAssessmentSessionsByPatientIds(
  patientUserIds: string[]
): Promise<AssessmentSessionLookup[]> {
  if (patientUserIds.length === 0) {
    return [];
  }

  const { data, error } = await withTimeout(
    (async () =>
      supabaseServer
        .from('assessment_sessions')
        .select('id, patient_user_id, completed_at, last_activity_at')
        .in('patient_user_id', patientUserIds)
        .order('completed_at', { ascending: false, nullsFirst: false })
        .order('last_activity_at', { ascending: false, nullsFirst: false }))(),
    8000
  );

  if (error) {
    throw new Error(error.message || 'Failed to load assessment sessions.');
  }

  return (data ?? []) as AssessmentSessionLookup[];
}

async function listAssessmentAnswersBySessionIds(
  sessionIds: string[]
): Promise<Map<string, AssessmentAnswerLookup[]>> {
  if (sessionIds.length === 0) {
    return new Map();
  }

  const { data, error } = await withTimeout(
    (async () =>
      supabaseServer
        .from('assessment_answers')
        .select('assessment_session_id, response_value, answered_at')
        .in('assessment_session_id', sessionIds)
        .order('answered_at', { ascending: true }))(),
    8000
  );

  if (error) {
    throw new Error(error.message || 'Failed to load assessment answers.');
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
  patientUserIds: string[]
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
    selectedSessions.map((entry) => entry.id)
  );
  const context = new Map<string, PatientAssessmentContext>();

  for (const patientUserId of patientUserIds) {
    const sessionsForPatient = topSessionsByPatient.get(patientUserId) ?? [];
    const latestSession = sessionsForPatient[0];
    const previousSession = sessionsForPatient[1];
    const latestAnswers = latestSession ? answersBySessionId.get(latestSession.id) ?? [] : [];
    const previousAnswers = previousSession ? answersBySessionId.get(previousSession.id) ?? [] : [];

    context.set(patientUserId, {
      latest_summary:
        latestAnswers.length > 0
          ? buildAssessmentSummary(latestAnswers, { audience: 'doctor' })
          : null,
      latest_timestamp: latestSession ? getAssessmentTimelineTimestamp(latestSession) : null,
      latest_signals: latestAnswers.length > 0 ? extractAssessmentSignals(latestAnswers) : null,
      previous_signals:
        previousAnswers.length > 0 ? extractAssessmentSignals(previousAnswers) : null,
    });
  }

  return context;
}

async function listChatSessionsByPatientIds(
  patientUserIds: string[]
): Promise<ChatSessionLookup[]> {
  if (patientUserIds.length === 0) {
    return [];
  }

  const { data, error } = await withTimeout(
    (async () =>
      supabaseServer
        .from('ai_chat_sessions')
        .select('id, patient_user_id, created_at, last_message_at, context_summary')
        .in('patient_user_id', patientUserIds)
        .order('last_message_at', { ascending: false, nullsFirst: false })
        .order('created_at', { ascending: false }))(),
    8000
  );

  if (error) {
    throw new Error(error.message || 'Failed to load patient chat sessions.');
  }

  return (data ?? []) as ChatSessionLookup[];
}

async function listChatMessagesBySessionIds(
  chatSessionIds: string[]
): Promise<Map<string, ChatMessageLookup>> {
  if (chatSessionIds.length === 0) {
    return new Map();
  }

  const { data, error } = await withTimeout(
    (async () =>
      supabaseServer
        .from('ai_chat_messages')
        .select(
          'chat_session_id, sender_role, content, created_at, risk_level, escalation_recommended'
        )
        .in('chat_session_id', chatSessionIds)
        .eq('sender_role', 'assistant')
        .order('created_at', { ascending: false }))(),
    8000
  );

  if (error) {
    throw new Error(error.message || 'Failed to load patient chat messages.');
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
  patientUserIds: string[]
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
    [...latestChatByPatient.values()].map((entry) => entry.id)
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
        140
      ),
      latest_chat_severity: latestAssistantMessage?.risk_level ?? null,
      latest_chat_escalation: Boolean(latestAssistantMessage?.escalation_recommended),
      last_chat_activity_at: latestChat?.last_message_at ?? latestChat?.created_at ?? null,
    });
  }

  return chatContextByPatient;
}

async function listCareStatusesByPatientIds(
  doctorUserId: string,
  patientUserIds: string[]
): Promise<Map<string, CareStatusRecord>> {
  if (patientUserIds.length === 0) {
    return new Map();
  }

  const { data, error } = await withTimeout(
    (async () =>
      supabaseServer
        .from('doctor_patient_care_statuses')
        .select(
          'patient_user_id, latest_appointment_id, care_status, notes, last_reviewed_at, next_review_due_at'
        )
        .eq('doctor_user_id', doctorUserId)
        .in('patient_user_id', patientUserIds))(),
    8000
  );

  if (error) {
    if (isMissingNamedTableError(error, 'doctor_patient_care_statuses')) {
      return new Map();
    }

    throw new Error(error.message || 'Failed to load patient care statuses.');
  }

  return new Map(
    ((data ?? []) as CareStatusRecord[]).map((entry) => [entry.patient_user_id, entry])
  );
}

async function listFollowUpTasksByPatientIds(
  doctorUserId: string,
  patientUserIds: string[]
): Promise<Map<string, FollowUpTaskRecord[]>> {
  if (patientUserIds.length === 0) {
    return new Map();
  }

  const { data, error } = await withTimeout(
    (async () =>
      supabaseServer
        .from('doctor_follow_up_tasks')
        .select(
          'id, patient_user_id, appointment_id, task_type, title, notes, due_at, status, completed_at, created_at, updated_at'
        )
        .eq('doctor_user_id', doctorUserId)
        .in('patient_user_id', patientUserIds)
        .order('due_at', { ascending: true }))(),
    8000
  );

  if (error) {
    if (isMissingNamedTableError(error, 'doctor_follow_up_tasks')) {
      return new Map();
    }

    throw new Error(error.message || 'Failed to load follow-up tasks.');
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
  patientUserIds: string[]
): Promise<Map<string, ConsultationNoteRecord[]>> {
  if (patientUserIds.length === 0) {
    return new Map();
  }

  const { data, error } = await withTimeout(
    (async () =>
      supabaseServer
        .from('doctor_consultation_notes')
        .select(
          'id, appointment_id, doctor_user_id, patient_user_id, note_text, prescription_text, follow_up_plan, presenting_concern, clinical_observations, care_plan, follow_up_at, appointment_outcome, created_at, updated_at'
        )
        .eq('doctor_user_id', doctorUserId)
        .in('patient_user_id', patientUserIds)
        .order('updated_at', { ascending: false }))(),
    8000
  );

  if (error) {
    if (isMissingNamedTableError(error, 'doctor_consultation_notes')) {
      return new Map();
    }

    throw new Error(error.message || 'Failed to load consultation notes.');
  }

  const notesByPatient = new Map<string, ConsultationNoteRecord[]>();

  for (const note of (data ?? []) as ConsultationNoteRecord[]) {
    const current = notesByPatient.get(note.patient_user_id) ?? [];
    current.push(note);
    notesByPatient.set(note.patient_user_id, current);
  }

  return notesByPatient;
}

function buildDoctorBrief(params: {
  assessment: PatientAssessmentContext | undefined;
  chat: PatientChatContext | undefined;
  careStatus: CareStatusRecord | undefined;
  followUpTasks: FollowUpTaskRecord[];
}): DoctorPatientBrief {
  const assessment = params.assessment;
  const chat = params.chat;
  const careStatus = params.careStatus?.care_status ?? 'new_patient';
  const dueFollowUpCount = params.followUpTasks.filter(
    (task) => task.status === 'open' && getTimestampMs(task.due_at) <= Date.now()
  ).length;

  return {
    summary: assessment?.latest_summary ?? null,
    risk_flags: buildAssessmentRiskFlags({
      signals: assessment?.latest_signals ?? null,
      latestChatEscalation: chat?.latest_chat_escalation ?? false,
      latestChatSeverity: chat?.latest_chat_severity ?? null,
      careStatus,
      dueFollowUpCount,
    }),
    snapshot_points: buildAssessmentSnapshotPoints(assessment?.latest_signals ?? null),
    since_last_visit: buildSinceLastVisitSummary({
      latestSignals: assessment?.latest_signals ?? null,
      previousSignals: assessment?.previous_signals ?? null,
    }),
    latest_chat_severity: chat?.latest_chat_severity ?? null,
    latest_chat_escalation: chat?.latest_chat_escalation ?? false,
    last_chat_activity_at: chat?.last_chat_activity_at ?? null,
  };
}

export async function listDoctorAvailabilitySlots(
  doctorUserId: string
): Promise<DoctorAvailabilitySlot[]> {
  const { data, error } = await withTimeout(
    (async () =>
      supabaseServer
        .from('doctor_availability_slots')
        .select(
          'id, doctor_user_id, starts_at, ends_at, mode, status, location_label, meeting_provider'
        )
        .eq('doctor_user_id', doctorUserId)
        .order('starts_at', { ascending: true }))(),
    8000
  );

  if (error) {
    throw new Error(error.message || 'Failed to load availability slots.');
  }

  const { slots: normalizedSlots } = await normalizeLegacyAvailableSlots((data ?? []) as RawSlotRecord[]);

  return normalizedSlots.map<DoctorAvailabilitySlot>((slot) => ({
    id: slot.id,
    starts_at: slot.starts_at,
    ends_at: slot.ends_at,
    mode: slot.mode,
    status:
      slot.status === 'available' ||
      slot.status === 'blocked' ||
      slot.status === 'booked' ||
      slot.status === 'cancelled'
        ? slot.status
        : 'available',
    location_label: slot.location_label,
    meeting_provider: slot.meeting_provider,
  }));
}

export async function createDoctorAvailabilitySlot(params: {
  doctorUserId: string;
  startsAt: string;
  endsAt: string;
  mode: DoctorConsultationMode;
  status?: 'available' | 'blocked';
  locationLabel?: string | null;
  meetingProvider?: string | null;
}): Promise<DoctorAvailabilitySlot> {
  const { data: overlappingSlots, error: overlapError } = await withTimeout(
    (async () =>
      supabaseServer
        .from('doctor_availability_slots')
        .select('id, status')
        .eq('doctor_user_id', params.doctorUserId)
        .lt('starts_at', params.endsAt)
        .gt('ends_at', params.startsAt))(),
    8000
  );

  if (overlapError) {
    throw new Error(overlapError.message || 'Failed to validate overlapping slots.');
  }

  const bookedOverlap = ((overlappingSlots ?? []) as Array<{ id: string; status: string | null }>)
    .find((slot) => slot.status === 'booked');

  if (bookedOverlap) {
    throw new Error(
      'This time overlaps with a booked consultation and cannot be replaced.'
    );
  }

  const overlappingSlotIds = ((overlappingSlots ?? []) as Array<{ id: string; status: string | null }>)
    .map((slot) => slot.id);

  if (overlappingSlotIds.length > 0) {
    const { error: deleteError } = await withTimeout(
      (async () =>
        supabaseServer
          .from('doctor_availability_slots')
          .delete()
          .in('id', overlappingSlotIds)
          .eq('doctor_user_id', params.doctorUserId))(),
      8000
    );

    if (deleteError) {
      throw new Error(deleteError.message || 'Failed to replace overlapping slots.');
    }
  }

  const { data, error } = await withTimeout(
    (async () =>
      supabaseServer
        .from('doctor_availability_slots')
        .insert({
          doctor_user_id: params.doctorUserId,
          starts_at: params.startsAt,
          ends_at: params.endsAt,
          mode: params.mode,
          status: params.status ?? 'available',
          location_label: params.locationLabel?.trim() || 'Online',
          meeting_provider: params.meetingProvider?.trim() || null,
          metadata: {},
        })
        .select('id, starts_at, ends_at, mode, status, location_label, meeting_provider')
        .single<RawSlotRecord>())(),
    8000
  );

  if (error) {
    if (error.code === '23P01') {
      throw new Error(
        'This time overlaps with an existing availability or blocked period that could not be replaced.'
      );
    }

    throw new Error(error.message || 'Failed to create the availability slot.');
  }

  invalidateDoctorDirectoryCache();
  invalidateDoctorWorkspaceCache(params.doctorUserId);
  return data;
}

export async function updateDoctorAvailabilitySlot(params: {
  doctorUserId: string;
  slotId: string;
  status: 'available' | 'blocked' | 'cancelled';
}): Promise<DoctorAvailabilitySlot> {
  const { data, error } = await withTimeout(
    (async () =>
      supabaseServer
        .from('doctor_availability_slots')
        .update({ status: params.status })
        .eq('id', params.slotId)
        .eq('doctor_user_id', params.doctorUserId)
        .select('id, starts_at, ends_at, mode, status, location_label, meeting_provider')
        .single<RawSlotRecord>())(),
    8000
  );

  if (error) {
    if (error.code === '23P01') {
      throw new Error(
        'This update would overlap with an existing availability or blocked period.'
      );
    }

    throw new Error(error.message || 'Failed to update the slot.');
  }

  invalidateDoctorDirectoryCache();
  invalidateDoctorWorkspaceCache(params.doctorUserId);
  return data;
}

async function listDoctorAppointmentsRaw(
  doctorUserId: string
): Promise<RawDoctorAppointmentRecord[]> {
  const { data, error } = await withTimeout(
    (async () =>
      supabaseServer
        .from('appointments')
        .select('id, patient_user_id, starts_at, ends_at, mode, status, booking_notes')
        .eq('doctor_user_id', doctorUserId)
        .order('starts_at', { ascending: false }))(),
    8000
  );

  if (error) {
    throw new Error(error.message || 'Failed to load doctor consultations.');
  }

  return (data ?? []) as RawDoctorAppointmentRecord[];
}

async function listDoctorAppointmentsByPatient(params: {
  doctorUserId: string;
  patientUserId: string;
}): Promise<RawDoctorAppointmentRecord[]> {
  const { data, error } = await withTimeout(
    (async () =>
      supabaseServer
        .from('appointments')
        .select('id, patient_user_id, starts_at, ends_at, mode, status, booking_notes')
        .eq('doctor_user_id', params.doctorUserId)
        .eq('patient_user_id', params.patientUserId)
        .order('starts_at', { ascending: false }))(),
    8000
  );

  if (error) {
    throw new Error(error.message || 'Failed to load patient consultation history.');
  }

  return (data ?? []) as RawDoctorAppointmentRecord[];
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
  record: CareStatusRecord | undefined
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

  const [assessmentsByPatient, chatsByPatient, careStatusesByPatient, followUpTasksByPatient, notesByPatient] =
    await Promise.all([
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
      kind: 'assessment',
      title: 'Latest assessment completed',
      timestamp: params.assessment.latest_timestamp,
      href: null,
      tone: 'default',
      source: 'Added by patient assessment',
      meta: params.assessment.latest_summary
        ? truncateText(params.assessment.latest_summary, 120)
        : null,
    });
  }

  if (params.chat?.last_chat_activity_at) {
    timeline.push({
      id: `chat-${params.patientUserId}`,
      kind: 'chat',
      title: params.chat.latest_chat_escalation
        ? 'Saheli conversation flagged for escalation'
        : 'Recent Saheli conversation',
      timestamp: params.chat.last_chat_activity_at,
      href: null,
      tone: params.chat.latest_chat_escalation ? 'attention' : 'default',
      source: 'Added by Saheli',
      meta: params.chat.preview,
    });
  }

  for (const appointment of params.appointments.slice(0, 4)) {
    timeline.push({
      id: `appointment-${appointment.id}`,
      kind: 'appointment',
      title: `${formatModeLabel(appointment.mode)} consultation ${appointment.status}`,
      timestamp: appointment.starts_at,
      href: `/doctor/consultations/${appointment.id}`,
      tone: appointment.status === 'completed' ? 'positive' : 'default',
      source: 'Added by booking system',
      meta: appointment.booking_notes ? truncateText(appointment.booking_notes, 120) : null,
    });
  }

  for (const note of params.noteHistory.slice(0, 3)) {
    timeline.push({
      id: `note-${note.id}`,
      kind: 'consultation_note',
      title: 'Consultation documentation updated',
      timestamp: note.updated_at,
      href: `/doctor/consultations/${note.appointment_id}`,
      tone:
        note.appointment_outcome === 'urgent_review_needed' ? 'attention' : 'positive',
      source: 'Added by you',
      meta: truncateText(
        note.clinical_observations ??
          note.care_plan ??
          note.follow_up_plan ??
          note.note_text ??
          null,
        120
      ),
    });
  }

  for (const task of params.followUpTasks.slice(0, 4)) {
    timeline.push({
      id: `follow-up-${task.id}`,
      kind: 'follow_up',
      title:
        task.status === 'completed'
          ? `${formatTaskTypeLabel(task.task_type)} completed`
          : `${formatTaskTypeLabel(task.task_type)} due`,
      timestamp: task.status === 'completed' ? task.completed_at ?? task.updated_at : task.due_at,
      href: task.appointment_id ? `/doctor/consultations/${task.appointment_id}` : null,
      tone:
        task.status === 'open' && getTimestampMs(task.due_at) <= Date.now()
          ? 'attention'
          : task.status === 'completed'
            ? 'positive'
            : 'default',
      source: 'Added by you',
      meta: truncateText(task.title || task.notes, 120),
    });
  }

  return timeline
    .sort((left, right) => getTimestampMs(right.timestamp) - getTimestampMs(left.timestamp))
    .slice(0, 8);
}

async function buildDoctorDashboardData(
  doctorUserId: string
): Promise<DoctorDashboardData> {
  const [slots, appointments] = await Promise.all([
    listDoctorAvailabilitySlots(doctorUserId),
    listDoctorAppointmentsRaw(doctorUserId),
  ]);

  const now = Date.now();
  const assignedPatients = new Set<string>();
  const appointmentsByPatient = new Map<string, RawDoctorAppointmentRecord[]>();
  let upcomingConsultationsCount = 0;
  let pendingConsultationsCount = 0;
  let todayConsultationsCount = 0;

  for (const appointment of appointments) {
    assignedPatients.add(appointment.patient_user_id);
    const current = appointmentsByPatient.get(appointment.patient_user_id) ?? [];
    current.push(appointment);
    appointmentsByPatient.set(appointment.patient_user_id, current);

    if (appointment.status === 'requested') {
      pendingConsultationsCount += 1;
    }

    const appointmentTime = getTimestampMs(appointment.starts_at);

    if (appointmentTime >= now) {
      upcomingConsultationsCount += 1;
    }

    const appointmentDate = new Date(appointment.starts_at);
    const nowDate = new Date();

    if (
      appointmentDate.getFullYear() === nowDate.getFullYear() &&
      appointmentDate.getMonth() === nowDate.getMonth() &&
      appointmentDate.getDate() === nowDate.getDate()
    ) {
      todayConsultationsCount += 1;
    }
  }

  let availableCount = 0;

  for (const slot of slots) {
    if (slot.status === 'available') {
      availableCount += 1;
    }
  }

  const patientIds = [...assignedPatients];
  const [profiles, workflow] = await Promise.all([
    getProfiles(patientIds),
    getDoctorPatientWorkflowBundle({
      doctorUserId,
      patientUserIds: patientIds,
    }),
  ]);

  let followUpsDueCount = 0;
  let highAttentionPatientsCount = 0;
  let notesPendingCount = 0;

  const todayConsultations = appointments
    .filter((appointment) => {
      const appointmentDate = new Date(appointment.starts_at);
      const nowDate = new Date();

      return (
        appointmentDate.getFullYear() === nowDate.getFullYear() &&
        appointmentDate.getMonth() === nowDate.getMonth() &&
        appointmentDate.getDate() === nowDate.getDate()
      );
    })
    .slice(0, 4)
    .map((appointment) => ({
      id: appointment.id,
      title: profiles.get(appointment.patient_user_id)?.full_name?.trim() || 'SheHealy patient',
      meta: `${formatModeLabel(appointment.mode)} at ${new Date(appointment.starts_at).toLocaleTimeString('en-IN', {
        hour: 'numeric',
        minute: '2-digit',
      })} • ${appointment.status}`,
      href: `/doctor/consultations/${appointment.id}`,
      tone: appointment.status === 'requested' ? 'attention' : 'default',
    })) satisfies DoctorDashboardActionItem[];

  const dueFollowUpActions: DoctorDashboardActionItem[] = [];
  const patientsRequiringReview: DoctorDashboardActionItem[] = [];

  for (const patientUserId of patientIds) {
    const careStatus = workflow.careStatusesByPatient.get(patientUserId);
    const followUpTasks = workflow.followUpTasksByPatient.get(patientUserId) ?? [];
    const noteHistory = workflow.notesByPatient.get(patientUserId) ?? [];
    const patientName = profiles.get(patientUserId)?.full_name?.trim() || 'SheHealy patient';
    const dueTasks = followUpTasks.filter(
      (task) => task.status === 'open' && getTimestampMs(task.due_at) <= now
    );

    followUpsDueCount += dueTasks.length;

    if (careStatus?.care_status === 'high_attention') {
      highAttentionPatientsCount += 1;
    }

    const mostRecentAppointment = (appointmentsByPatient.get(patientUserId) ?? [])[0];

    if (
      mostRecentAppointment &&
      getTimestampMs(mostRecentAppointment.starts_at) < now &&
      noteHistory.length === 0
    ) {
      notesPendingCount += 1;
    }

    for (const task of dueTasks.slice(0, 2)) {
      if (dueFollowUpActions.length >= 4) {
        break;
      }

      dueFollowUpActions.push({
        id: task.id,
        title: `${patientName}: ${task.title}`,
        meta: `Due ${new Date(task.due_at).toLocaleDateString('en-IN')} • ${formatTaskTypeLabel(task.task_type)}`,
        href: task.appointment_id
          ? `/doctor/consultations/${task.appointment_id}`
          : '/doctor/patients',
        tone: 'attention',
      });
    }

    const reviewIsDue =
      careStatus?.care_status === 'high_attention' ||
      (careStatus?.next_review_due_at
        ? getTimestampMs(careStatus.next_review_due_at) <= now
        : false);

    if (reviewIsDue && patientsRequiringReview.length < 4) {
      patientsRequiringReview.push({
        id: patientUserId,
        title: patientName,
        meta: `${formatCareStatusLabel(careStatus?.care_status ?? 'new_patient')} • ${dueTasks.length} due follow-up${dueTasks.length === 1 ? '' : 's'}`,
        href: mostRecentAppointment
          ? `/doctor/consultations/${mostRecentAppointment.id}`
          : '/doctor/patients',
        tone: careStatus?.care_status === 'high_attention' ? 'attention' : 'default',
      });
    }
  }

  return {
    availability_count: availableCount,
    assigned_patients_count: assignedPatients.size,
    upcoming_consultations_count: upcomingConsultationsCount,
    pending_consultations_count: pendingConsultationsCount,
    follow_ups_due_count: followUpsDueCount,
    notes_pending_count: notesPendingCount,
    high_attention_patients_count: highAttentionPatientsCount,
    today_consultations_count: todayConsultationsCount,
    today_consultations: todayConsultations,
    due_follow_ups: dueFollowUpActions,
    patients_requiring_review: patientsRequiringReview,
  };
}

async function buildAssignedPatients(
  doctorUserId: string
): Promise<DoctorAssignedPatient[]> {
  const appointments = await listDoctorAppointmentsRaw(doctorUserId);
  const latestAppointmentByPatient = new Map<string, RawDoctorAppointmentRecord>();
  const appointmentsByPatient = new Map<string, RawDoctorAppointmentRecord[]>();

  for (const appointment of appointments) {
    if (!latestAppointmentByPatient.has(appointment.patient_user_id)) {
      latestAppointmentByPatient.set(appointment.patient_user_id, appointment);
    }

    const current = appointmentsByPatient.get(appointment.patient_user_id) ?? [];
    current.push(appointment);
    appointmentsByPatient.set(appointment.patient_user_id, current);
  }

  const patientIds = [...latestAppointmentByPatient.keys()];
  const [profiles, authUsers, consultationProfiles, workflow] = await Promise.all([
    getProfiles(patientIds),
    getAuthUsers(patientIds),
    getPatientConsultationProfiles(patientIds),
    getDoctorPatientWorkflowBundle({
      doctorUserId,
      patientUserIds: patientIds,
    }),
  ]);

  return buildAssignedPatientRecords({
    patientIds,
    latestAppointmentByPatient,
    profiles,
    authUsers,
    consultationProfiles,
    workflow,
  });
}

async function buildDoctorWorkQueue(
  doctorUserId: string
): Promise<DoctorWorkQueueResponse> {
  const appointments = await listDoctorAppointmentsRaw(doctorUserId);
  const latestAppointmentByPatient = new Map<string, RawDoctorAppointmentRecord>();
  const appointmentsByPatient = new Map<string, RawDoctorAppointmentRecord[]>();

  for (const appointment of appointments) {
    if (!latestAppointmentByPatient.has(appointment.patient_user_id)) {
      latestAppointmentByPatient.set(appointment.patient_user_id, appointment);
    }

    const current = appointmentsByPatient.get(appointment.patient_user_id) ?? [];
    current.push(appointment);
    appointmentsByPatient.set(appointment.patient_user_id, current);
  }

  const patientIds = [...latestAppointmentByPatient.keys()];
  const [profiles, authUsers, consultationProfiles, workflow] = await Promise.all([
    getProfiles(patientIds),
    getAuthUsers(patientIds),
    getPatientConsultationProfiles(patientIds),
    getDoctorPatientWorkflowBundle({
      doctorUserId,
      patientUserIds: patientIds,
    }),
  ]);

  const patients = buildAssignedPatientRecords({
    patientIds,
    latestAppointmentByPatient,
    profiles,
    authUsers,
    consultationProfiles,
    workflow,
  });
  const patientsById = new Map(patients.map((patient) => [patient.patient_user_id, patient]));
  const now = Date.now();

  const urgentAttentionItems = patients
    .filter(
      (patient) =>
        patient.care_status === 'high_attention' ||
        patient.latest_chat_escalation ||
        isHighSeverityChat(patient.latest_chat_severity)
    )
    .map<DoctorWorkQueueItem>((patient) => {
      const earliestDueAt = pickEarliestTimestamp([
        patient.next_review_due_at,
        ...(workflow.followUpTasksByPatient.get(patient.patient_user_id) ?? [])
          .filter((task) => task.status === 'open')
          .map((task) => task.due_at),
      ]);
      const reasonParts: string[] = [];

      if (patient.care_status === 'high_attention') {
        reasonParts.push('Marked high attention.');
      }
      if (patient.latest_chat_escalation) {
        reasonParts.push('Recent Saheli chat recommended escalation.');
      }
      if (isHighSeverityChat(patient.latest_chat_severity)) {
        reasonParts.push('Latest Saheli chat severity is high.');
      }
      if (patient.due_follow_up_count > 0) {
        reasonParts.push(
          `${patient.due_follow_up_count} overdue follow-up${patient.due_follow_up_count === 1 ? '' : 's'}.`
        );
      }

      return {
        id: `urgent-${patient.patient_user_id}`,
        patient_user_id: patient.patient_user_id,
        patient_name: patient.patient_name,
        appointment_id: patient.latest_appointment.id,
        title: patient.patient_name,
        reason: reasonParts.join(' '),
        priority: 'urgent',
        due_at: earliestDueAt,
        href: `/doctor/consultations/${patient.latest_appointment.id}`,
        care_status: patient.care_status,
        latest_chat_severity: patient.latest_chat_severity,
        latest_chat_escalation: patient.latest_chat_escalation,
        open_follow_up_count: patient.open_follow_up_count,
        due_follow_up_count: patient.due_follow_up_count,
        last_contact_at: patient.last_contact_at,
      };
    })
    .sort((left, right) => compareQueueItems(left, right));

  const dueFollowUpItems = patients
    .filter((patient) => {
      const reviewDue =
        patient.next_review_due_at && getTimestampMs(patient.next_review_due_at) <= now;

      return patient.due_follow_up_count > 0 || reviewDue;
    })
    .map<DoctorWorkQueueItem>((patient) => {
      const reviewDue =
        patient.next_review_due_at && getTimestampMs(patient.next_review_due_at) <= now;
      const dueTaskTimes = (workflow.followUpTasksByPatient.get(patient.patient_user_id) ?? [])
        .filter((task) => task.status === 'open' && getTimestampMs(task.due_at) <= now)
        .map((task) => task.due_at);
      const earliestDueAt = pickEarliestTimestamp([
        reviewDue ? patient.next_review_due_at : null,
        ...dueTaskTimes,
      ]);
      const reasonParts: string[] = [];

      if (patient.due_follow_up_count > 0) {
        reasonParts.push(
          `${patient.due_follow_up_count} follow-up task${patient.due_follow_up_count === 1 ? '' : 's'} overdue.`
        );
      }

      if (reviewDue) {
        reasonParts.push('Patient review date is due.');
      }

      return {
        id: `follow-up-${patient.patient_user_id}`,
        patient_user_id: patient.patient_user_id,
        patient_name: patient.patient_name,
        appointment_id: patient.latest_appointment.id,
        title: patient.patient_name,
        reason: reasonParts.join(' '),
        priority:
          patient.latest_chat_escalation ||
          isHighSeverityChat(patient.latest_chat_severity) ||
          patient.care_status === 'high_attention'
            ? 'urgent'
            : 'high',
        due_at: earliestDueAt,
        href: `/doctor/consultations/${patient.latest_appointment.id}`,
        care_status: patient.care_status,
        latest_chat_severity: patient.latest_chat_severity,
        latest_chat_escalation: patient.latest_chat_escalation,
        open_follow_up_count: patient.open_follow_up_count,
        due_follow_up_count: patient.due_follow_up_count,
        last_contact_at: patient.last_contact_at,
      };
    })
    .sort((left, right) => compareQueueItems(left, right));

  const pendingConsultationNotesItems: DoctorWorkQueueItem[] = [];

  for (const appointment of appointments) {
    if (
      appointment.status !== 'completed' &&
      appointment.status !== 'confirmed'
    ) {
      continue;
    }

    if (getTimestampMs(appointment.starts_at) > now) {
      continue;
    }

    {
      const patient = patientsById.get(appointment.patient_user_id);

      if (!patient) {
        continue;
      }

      const noteHistory = workflow.notesByPatient.get(appointment.patient_user_id) ?? [];
      const note = noteHistory.find((entry) => entry.appointment_id === appointment.id) ?? null;
      const careStatus = workflow.careStatusesByPatient.get(appointment.patient_user_id);
      const hasCompleteWorkflow =
        hasStructuredConsultationNoteContent(note) &&
        careStatus?.latest_appointment_id === appointment.id;

      if (hasCompleteWorkflow) {
        continue;
      }

      const reasonParts: string[] = [];

      if (!hasStructuredConsultationNoteContent(note)) {
        reasonParts.push('Structured consultation notes are still missing.');
      }

      if (careStatus?.latest_appointment_id !== appointment.id) {
        reasonParts.push('Care status has not been updated for this visit.');
      }

      pendingConsultationNotesItems.push({
        id: `notes-${appointment.id}`,
        patient_user_id: appointment.patient_user_id,
        patient_name: patient.patient_name,
        appointment_id: appointment.id,
        title: `${patient.patient_name} consultation`,
        reason: reasonParts.join(' '),
        priority:
          patient.latest_chat_escalation ||
          isHighSeverityChat(patient.latest_chat_severity) ||
          patient.care_status === 'high_attention'
            ? 'urgent'
            : 'high',
        due_at: appointment.starts_at,
        href: `/doctor/consultations/${appointment.id}`,
        care_status: patient.care_status,
        latest_chat_severity: patient.latest_chat_severity,
        latest_chat_escalation: patient.latest_chat_escalation,
        open_follow_up_count: patient.open_follow_up_count,
        due_follow_up_count: patient.due_follow_up_count,
        last_contact_at: patient.last_contact_at,
      });
    }
  }

  pendingConsultationNotesItems.sort((left, right) => compareQueueItems(left, right));

  const upcomingTodayItems: DoctorWorkQueueItem[] = [];

  for (const appointment of appointments) {
    if (
      !isSameLocalDay(appointment.starts_at) ||
      getTimestampMs(appointment.starts_at) < now ||
      (appointment.status !== 'requested' && appointment.status !== 'confirmed')
    ) {
      continue;
    }

    {
      const patient = patientsById.get(appointment.patient_user_id);

      if (!patient) {
        continue;
      }

      const reasonParts = [
        `${formatModeLabel(appointment.mode)} consultation today.`,
        appointment.status === 'requested'
          ? 'Patient is waiting for confirmation.'
          : 'Upcoming consultation is on your schedule.',
      ];

      upcomingTodayItems.push({
        id: `today-${appointment.id}`,
        patient_user_id: appointment.patient_user_id,
        patient_name: patient.patient_name,
        appointment_id: appointment.id,
        title: `${patient.patient_name} consultation`,
        reason: reasonParts.join(' '),
        priority:
          patient.latest_chat_escalation ||
          isHighSeverityChat(patient.latest_chat_severity) ||
          patient.care_status === 'high_attention'
            ? 'urgent'
            : appointment.status === 'requested'
              ? 'high'
              : 'medium',
        due_at: appointment.starts_at,
        href: `/doctor/consultations/${appointment.id}`,
        care_status: patient.care_status,
        latest_chat_severity: patient.latest_chat_severity,
        latest_chat_escalation: patient.latest_chat_escalation,
        open_follow_up_count: patient.open_follow_up_count,
        due_follow_up_count: patient.due_follow_up_count,
        last_contact_at: patient.last_contact_at,
      });
    }
  }

  upcomingTodayItems.sort((left, right) =>
    compareQueueItems(left, right, { scheduledAscending: true })
  );

  return {
    generated_at: new Date().toISOString(),
    summary: {
      urgent_attention_count: urgentAttentionItems.length,
      due_follow_ups_count: dueFollowUpItems.length,
      pending_consultation_notes_count: pendingConsultationNotesItems.length,
      upcoming_today_count: upcomingTodayItems.length,
    },
    sections: [
      {
        id: 'urgent_attention',
        title: 'Urgent attention',
        description:
          'Patients escalated by care status or recent Saheli risk signals.',
        items: urgentAttentionItems,
      },
      {
        id: 'due_follow_ups',
        title: 'Due follow-ups',
        description:
          'Patients whose follow-up tasks or review dates are already due.',
        items: dueFollowUpItems,
      },
      {
        id: 'pending_consultation_notes',
        title: 'Pending consultation notes',
        description:
          'Past or completed consultations that still need structured documentation.',
        items: pendingConsultationNotesItems,
      },
      {
        id: 'upcoming_today',
        title: 'Upcoming today',
        description:
          'Requested or confirmed consultations still scheduled for today.',
        items: upcomingTodayItems,
      },
    ],
  };
}

export async function getDoctorDashboardData(
  doctorUserId: string
): Promise<DoctorDashboardData> {
  const cached = unstable_cache(
    async () => buildDoctorDashboardData(doctorUserId),
    ['doctor-dashboard', doctorUserId],
    {
      revalidate: DOCTOR_WORKSPACE_REVALIDATE_SECONDS,
      tags: [getDoctorWorkspaceTag(doctorUserId)],
    }
  );

  return cached();
}

export async function listAssignedPatients(
  doctorUserId: string
): Promise<DoctorAssignedPatient[]> {
  const cached = unstable_cache(
    async () => buildAssignedPatients(doctorUserId),
    ['doctor-patients', doctorUserId],
    {
      revalidate: DOCTOR_WORKSPACE_REVALIDATE_SECONDS,
      tags: [getDoctorWorkspaceTag(doctorUserId)],
    }
  );

  return cached();
}

export async function getDoctorWorkQueue(
  doctorUserId: string
): Promise<DoctorWorkQueueResponse> {
  const cached = unstable_cache(
    async () => buildDoctorWorkQueue(doctorUserId),
    ['doctor-work-queue', doctorUserId],
    {
      revalidate: DOCTOR_WORKSPACE_REVALIDATE_SECONDS,
      tags: [getDoctorWorkspaceTag(doctorUserId)],
    }
  );

  return cached();
}

async function getConsultationNoteByAppointmentId(
  appointmentId: string
): Promise<ConsultationNoteRecord | null> {
  const { data, error } = await withTimeout(
    (async () =>
      supabaseServer
        .from('doctor_consultation_notes')
        .select(
          'id, appointment_id, doctor_user_id, patient_user_id, note_text, prescription_text, follow_up_plan, presenting_concern, clinical_observations, care_plan, follow_up_at, appointment_outcome, created_at, updated_at'
        )
        .eq('appointment_id', appointmentId)
        .maybeSingle<ConsultationNoteRecord>())(),
    8000
  );

  if (error) {
    throw new Error(error.message || 'Failed to load consultation notes.');
  }

  return data ?? null;
}

export async function getDoctorConsultationDetail(params: {
  doctorUserId: string;
  appointmentId: string;
}): Promise<DoctorConsultationDetail> {
  const { data, error } = await withTimeout(
    (async () =>
      supabaseServer
        .from('appointments')
        .select('id, patient_user_id, starts_at, ends_at, mode, status, booking_notes')
        .eq('id', params.appointmentId)
        .eq('doctor_user_id', params.doctorUserId)
        .maybeSingle<RawDoctorAppointmentRecord>())(),
    8000
  );

  if (error) {
    throw new Error(error.message || 'Failed to load the consultation.');
  }

  if (!data) {
    throw new Error('appointment_id was not found.');
  }

  const [profiles, authUsers, consultationProfiles, patientAppointments, workflow, noteResult] =
    await Promise.all([
    getProfiles([data.patient_user_id]),
    getAuthUsers([data.patient_user_id]),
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
  ]);

  const profile = profiles.get(data.patient_user_id);
  const authUser = authUsers.get(data.patient_user_id);
  const consultationProfile = consultationProfiles.get(data.patient_user_id);
  const assessment = workflow.assessmentsByPatient.get(data.patient_user_id);
  const chat = workflow.chatsByPatient.get(data.patient_user_id);
  const careStatus = workflow.careStatusesByPatient.get(data.patient_user_id);
  const followUpTasks = workflow.followUpTasksByPatient.get(data.patient_user_id) ?? [];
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
  const appointmentById = new Map(patientAppointments.map((entry) => [entry.id, entry]));
  const prescriptionHistory = noteHistory
    .filter((entry) => entry.prescription_text?.trim() || entry.care_plan?.trim())
    .slice(0, 6)
    .map((entry) => ({
      appointment_id: entry.appointment_id,
      starts_at: appointmentById.get(entry.appointment_id)?.starts_at ?? null,
      prescription_text: entry.prescription_text,
      care_plan: entry.care_plan,
      updated_at: entry.updated_at,
    }));

  return {
    appointment: {
      id: data.id,
      patient_user_id: data.patient_user_id,
      patient_name:
        authUser?.full_name?.trim() || profile?.full_name?.trim() || 'SheHealy patient',
      patient_email: authUser?.email ?? null,
      patient_age: computeAgeFromDateOfBirth(consultationProfile?.date_of_birth ?? null),
      patient_gender: formatPatientGenderLabel(
        consultationProfile?.gender,
        consultationProfile?.gender_self_describe
      ),
      patient_phone_number: consultationProfile?.phone_number?.trim() || null,
      starts_at: data.starts_at,
      ends_at: data.ends_at,
      mode: data.mode,
      status: data.status,
      booking_notes: data.booking_notes,
    },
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

export async function saveDoctorConsultationDetail(params: {
  doctorUserId: string;
  appointmentId: string;
  status: 'requested' | 'confirmed' | 'completed' | 'cancelled' | 'no_show';
  noteText?: string | null;
  prescriptionText?: string | null;
  followUpPlan?: string | null;
  presentingConcern?: string | null;
  clinicalObservations?: string | null;
  carePlan?: string | null;
  followUpAt?: string | null;
  appointmentOutcome?: DoctorAppointmentOutcome | null;
  careStatus?: DoctorCareStatus | null;
  careStatusNote?: string | null;
  nextReviewDueAt?: string | null;
  followUpTaskTitle?: string | null;
  followUpTaskNotes?: string | null;
  followUpTaskType?: DoctorFollowUpTaskType | null;
  followUpTaskStatus?: DoctorFollowUpTaskStatus | null;
}): Promise<DoctorConsultationDetail> {
  const appointment = await getDoctorConsultationDetail({
    doctorUserId: params.doctorUserId,
    appointmentId: params.appointmentId,
  });
  const hasNoteContent = Boolean(
    params.noteText?.trim() ||
      params.prescriptionText?.trim() ||
      params.followUpPlan?.trim() ||
      params.presentingConcern?.trim() ||
      params.clinicalObservations?.trim() ||
      params.carePlan?.trim() ||
      params.followUpAt ||
      params.appointmentOutcome
  );

  const { error: appointmentError } = await withTimeout(
    (async () =>
      supabaseServer
        .from('appointments')
        .update({ status: params.status })
        .eq('id', params.appointmentId)
        .eq('doctor_user_id', params.doctorUserId))(),
    8000
  );

  if (appointmentError) {
    throw new Error(appointmentError.message || 'Failed to update the consultation.');
  }

  if (appointment.notes_available) {
    const { error: noteError } = await withTimeout(
      (async () =>
        supabaseServer.from('doctor_consultation_notes').upsert(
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
            onConflict: 'appointment_id',
          }
        ))(),
      8000
    );

    if (noteError) {
      throw new Error(noteError.message || 'Failed to save the consultation note.');
    }
  } else if (hasNoteContent) {
    throw new Error(
      'Consultation notes are not available yet because the notes table has not been created in Supabase.'
    );
  }

  try {
    const statusPayload = {
      doctor_user_id: params.doctorUserId,
      patient_user_id: appointment.appointment.patient_user_id,
      latest_appointment_id: params.appointmentId,
      care_status:
        params.careStatus ??
        appointment.care_status?.status ??
        (params.status === 'completed' ? 'ongoing_care' : 'new_patient'),
      notes:
        params.careStatusNote !== undefined
          ? params.careStatusNote?.trim() || null
          : appointment.care_status?.notes ?? null,
      last_reviewed_at: new Date().toISOString(),
      next_review_due_at:
        params.nextReviewDueAt ??
        appointment.care_status?.next_review_due_at ??
        params.followUpAt ??
        null,
    };

    const { error: careStatusError } = await withTimeout(
      (async () =>
        supabaseServer.from('doctor_patient_care_statuses').upsert(statusPayload, {
          onConflict: 'doctor_user_id,patient_user_id',
        }))(),
      8000
    );

    if (careStatusError && !isMissingNamedTableError(careStatusError, 'doctor_patient_care_statuses')) {
      throw new Error(careStatusError.message || 'Failed to update patient care status.');
    }
  } catch (error) {
    if (!isMissingNamedTableError(error, 'doctor_patient_care_statuses')) {
      throw error;
    }
  }

  if (params.followUpAt) {
    const followUpTaskTitle =
      params.followUpTaskTitle?.trim() ||
      appointment.note?.follow_up_plan?.trim() ||
      params.followUpPlan?.trim() ||
      'Scheduled follow-up';
    const followUpTaskType =
      params.followUpTaskType ??
      (params.appointmentOutcome === 'self_help_plan_given'
        ? 'care_plan_review'
        : params.appointmentOutcome === 'urgent_review_needed'
          ? 'check_in'
          : params.appointmentOutcome === 'referred_out'
            ? 'custom'
            : 'follow_up_visit');

    try {
      const { data: existingTask, error: existingTaskError } = await withTimeout(
        (async () =>
          supabaseServer
            .from('doctor_follow_up_tasks')
            .select('id')
            .eq('doctor_user_id', params.doctorUserId)
            .eq('appointment_id', params.appointmentId)
            .eq('status', 'open')
            .order('created_at', { ascending: false })
            .limit(1)
            .maybeSingle<{ id: string }>())(),
        8000
      );

      if (existingTaskError && !isMissingNamedTableError(existingTaskError, 'doctor_follow_up_tasks')) {
        throw new Error(existingTaskError.message || 'Failed to load existing follow-up tasks.');
      }

      if (existingTask?.id) {
        const { error: updateTaskError } = await withTimeout(
          (async () =>
            supabaseServer
              .from('doctor_follow_up_tasks')
              .update({
                task_type: followUpTaskType,
                title: followUpTaskTitle,
                notes: params.followUpTaskNotes?.trim() || params.carePlan?.trim() || null,
                due_at: params.followUpAt,
                status: params.followUpTaskStatus ?? 'open',
                completed_at:
                  (params.followUpTaskStatus ?? 'open') === 'completed'
                    ? new Date().toISOString()
                    : null,
              })
              .eq('id', existingTask.id))(),
          8000
        );

        if (updateTaskError && !isMissingNamedTableError(updateTaskError, 'doctor_follow_up_tasks')) {
          throw new Error(updateTaskError.message || 'Failed to update the follow-up task.');
        }
      } else {
        const { error: insertTaskError } = await withTimeout(
          (async () =>
            supabaseServer.from('doctor_follow_up_tasks').insert({
              doctor_user_id: params.doctorUserId,
              patient_user_id: appointment.appointment.patient_user_id,
              appointment_id: params.appointmentId,
              task_type: followUpTaskType,
              title: followUpTaskTitle,
              notes: params.followUpTaskNotes?.trim() || params.carePlan?.trim() || null,
              due_at: params.followUpAt,
              status: params.followUpTaskStatus ?? 'open',
              completed_at:
                (params.followUpTaskStatus ?? 'open') === 'completed'
                  ? new Date().toISOString()
                  : null,
            }))(),
          8000
        );

        if (insertTaskError && !isMissingNamedTableError(insertTaskError, 'doctor_follow_up_tasks')) {
          throw new Error(insertTaskError.message || 'Failed to create the follow-up task.');
        }
      }
    } catch (error) {
      if (!isMissingNamedTableError(error, 'doctor_follow_up_tasks')) {
        throw error;
      }
    }
  }

  const updatedDetail = await getDoctorConsultationDetail({
    doctorUserId: params.doctorUserId,
    appointmentId: params.appointmentId,
  });

  const doctorProfiles = await getProfiles([params.doctorUserId]);
  const doctorName =
    doctorProfiles.get(params.doctorUserId)?.full_name?.trim() || 'SheHealy doctor';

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
      console.error('Failed to queue consultation status notification.', {
        appointmentId: params.appointmentId,
        error:
          notificationError instanceof Error
            ? notificationError.message
            : 'Unknown notification error.',
      });
    }
  }

  if (
    updatedDetail.notes_available &&
    hasNoteContent &&
    updatedDetail.appointment.status === 'completed' &&
    updatedDetail.note?.updated_at
  ) {
    try {
      await queueConsultationNoteAvailableNotification({
        appointmentId: params.appointmentId,
        patientUserId: updatedDetail.appointment.patient_user_id,
        patientName: updatedDetail.appointment.patient_name,
        patientEmail: updatedDetail.appointment.patient_email,
        doctorName,
        startsAt: updatedDetail.appointment.starts_at,
        followUpPlan: updatedDetail.note.follow_up_plan ?? null,
        noteUpdatedAt: updatedDetail.note.updated_at,
      });
    } catch (notificationError) {
      console.error('Failed to queue consultation note notification.', {
        appointmentId: params.appointmentId,
        error:
          notificationError instanceof Error
            ? notificationError.message
            : 'Unknown notification error.',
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
    await listCareStatusesByPatientIds(params.doctorUserId, [params.patientUserId])
  ).get(params.patientUserId);

  const payload = {
    doctor_user_id: params.doctorUserId,
    patient_user_id: params.patientUserId,
    latest_appointment_id:
      params.latestAppointmentId ?? existingStatus?.latest_appointment_id ?? null,
    care_status:
      params.careStatus ?? existingStatus?.care_status ?? ('ongoing_care' as DoctorCareStatus),
    notes:
      params.notes !== undefined ? params.notes?.trim() || null : existingStatus?.notes ?? null,
    next_review_due_at:
      params.nextReviewDueAt !== undefined
        ? params.nextReviewDueAt
        : existingStatus?.next_review_due_at ?? null,
    last_reviewed_at:
      params.markReviewed === false
        ? existingStatus?.last_reviewed_at ?? null
        : new Date().toISOString(),
  };

  const { data, error } = await withTimeout(
    (async () =>
      supabaseServer
        .from('doctor_patient_care_statuses')
        .upsert(payload, {
          onConflict: 'doctor_user_id,patient_user_id',
        })
        .select('care_status, notes, last_reviewed_at, next_review_due_at')
        .single<{
          care_status: DoctorCareStatus;
          notes: string | null;
          last_reviewed_at: string | null;
          next_review_due_at: string | null;
        }>())(),
    8000
  );

  if (error) {
    throw new Error(error.message || 'Failed to update patient care status.');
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
    verification_status: 'pending' | 'verified' | 'rejected';
    is_accepting_patients: boolean;
    terminated: boolean;
    fee_amount: number | null;
    fee_currency: string | null;
  }>
> {
  const { data, error } = await withTimeout(
    (async () =>
      supabaseServer
        .from('doctor_profiles')
        .select(
          'user_id, slug, license_number, years_experience, verification_status, is_accepting_patients, fee_amount, fee_currency'
        )
        .order('created_at', { ascending: false }))(),
    8000
  );

  if (error) {
    throw new Error(error.message || 'Failed to load doctors for admin review.');
  }

  const doctorProfiles = (data ?? []) as Array<{
    user_id: string;
    slug: string;
    license_number: string;
    years_experience: number;
    verification_status: 'pending' | 'verified' | 'rejected';
    is_accepting_patients: boolean;
    fee_amount: number | null;
    fee_currency: string | null;
  }>;

  const profiles = await getProfiles(doctorProfiles.map((entry) => entry.user_id));

  return doctorProfiles.map((entry) => ({
    ...entry,
    full_name: profiles.get(entry.user_id)?.full_name?.trim() || 'Doctor',
    terminated: !entry.is_accepting_patients,
  }));
}

export async function updateDoctorVerificationStatus(params: {
  doctorUserId: string;
  verificationStatus: 'pending' | 'verified' | 'rejected';
}): Promise<void> {
  const { error } = await withTimeout(
    (async () =>
      supabaseServer
        .from('doctor_profiles')
        .update({
          verification_status: params.verificationStatus,
          verified_at:
            params.verificationStatus === 'verified' ? new Date().toISOString() : null,
        })
        .eq('user_id', params.doctorUserId))(),
    8000
  );

  if (error) {
    throw new Error(error.message || 'Failed to update doctor verification.');
  }

  invalidateDoctorDirectoryCache();
}

export async function terminateDoctorProfile(params: {
  doctorUserId: string;
}): Promise<void> {
  const { error } = await withTimeout(
    (async () =>
      supabaseServer
        .from('doctor_profiles')
        .update({
          is_accepting_patients: false,
        })
        .eq('user_id', params.doctorUserId))(),
    8000
  );

  if (error) {
    throw new Error(error.message || 'Failed to terminate doctor access.');
  }

  invalidateDoctorDirectoryCache();
}

export async function restoreDoctorProfile(params: {
  doctorUserId: string;
}): Promise<void> {
  const { error } = await withTimeout(
    (async () =>
      supabaseServer
        .from('doctor_profiles')
        .update({
          is_accepting_patients: true,
        })
        .eq('user_id', params.doctorUserId))(),
    8000
  );

  if (error) {
    throw new Error(error.message || 'Failed to re-enable doctor access.');
  }

  invalidateDoctorDirectoryCache();
}
