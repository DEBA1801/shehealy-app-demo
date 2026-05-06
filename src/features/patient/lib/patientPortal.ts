import { supabaseServer } from '@/lib/supabase-server';
import { withTimeout } from '@/lib/withTimeout';
import {
  countAppointmentsByUserId,
  listAppointmentsByUserId,
  listAppointmentsPageByUserId,
  normalizeOverdueAppointmentsStatus,
  type AppointmentRecord,
} from '@/src/shared/lib/appointments';
import { getPatientCancellationNotificationMessage } from '@/src/shared/lib/appointmentCancellation';
import {
  buildAssessmentSummary,
  fetchAssessmentAnswers,
  fetchAssessmentAnswersBatch,
} from '@/src/shared/lib/assessmentSummary';
import {
  listPersistedUserNotifications,
  type PersistedUserNotification,
  type UserNotificationDraft,
} from '@/src/shared/lib/userNotifications';
import { getAssessmentSession } from '@/src/features/patient/lib/assessmentFlow';
import {
  shouldNormalizePatientDashboardStatuses,
  type PatientDashboardLoadOptions,
} from '@/src/features/patient/lib/patientDashboardOptions';
import { mentalFlow } from '@/src/features/patient/lib/mentalFlow';

type AssessmentSessionListRecord = {
  id: string;
  status: string | null;
  current_question_id: string | null;
  flow_version_id: string;
  journey_id: string | null;
  started_at: string;
  last_activity_at: string | null;
  completed_at: string | null;
};

type ChatSessionListRecord = {
  id: string;
  patient_user_id: string;
  journey_id: string | null;
  title: string | null;
  context_summary: string | null;
  status: string | null;
  created_at: string;
  last_message_at: string | null;
};

type ChatMessageListRecord = {
  chat_session_id: string;
  sender_role: 'assistant' | 'patient';
  content: string;
  created_at: string;
  risk_level: string | null;
  escalation_recommended: boolean | null;
};

type PatientConsultationNotificationNote = {
  appointment_id: string;
  prescription_text: string | null;
  follow_up_plan: string | null;
  updated_at: string;
};

export type PatientDashboardAssessment = {
  id: string;
  status: string;
  started_at: string;
  last_activity_at: string | null;
  completed_at: string | null;
  answer_count: number;
  summary: string | null;
  can_resume: boolean;
  chat_session_id: string | null;
};

export type PatientDashboardChat = {
  id: string;
  title: string;
  status: string | null;
  created_at: string;
  last_message_at: string | null;
  preview: string | null;
  severity: string | null;
  escalation_recommended: boolean;
};

export type PatientDashboardTimelineEvent = {
  id: string;
  kind:
    | 'assessment_started'
    | 'assessment_completed'
    | 'chat_started'
    | 'chat_active'
    | 'appointment_booked'
    | 'appointment_cancelled';
  title: string;
  timestamp: string;
  href: string;
};

export type PatientNotification = PersistedUserNotification & {
  kind: 'doctor_note' | 'consultation_status';
};
type PatientNotificationDraft = UserNotificationDraft & {
  kind: PatientNotification['kind'];
};

export type PatientDashboardAppointment = {
  id: string;
  slot_id: string | null;
  doctor_user_id: string;
  doctor_slug: string | null;
  doctor_name: string;
  doctor_photo_url: string | null;
  doctor_title: string;
  consultation_mode: string;
  starts_at: string;
  booked_at: string | null;
  updated_at: string;
  status: string;
  cancelled_by_role: AppointmentRecord['cancelled_by_role'];
  patient_cancellation_requested_at: string | null;
  booking_notes: string | null;
};

export type PatientAssessmentHistoryFilter = 'all' | 'completed' | 'active';
export type PatientAppointmentBucket = 'all' | 'upcoming' | 'past';
export type PatientActivityFilter = 'all' | 'reports' | 'chats' | 'consultations';

export type PatientPaginatedCollection<T> = {
  items: T[];
  total: number;
  has_more: boolean;
  next_offset: number | null;
};

export type PatientDashboardData = {
  user: {
    id: string;
    email: string | null;
    full_name: string | null;
  };
  profile_complete: boolean;
  counts: {
    assessments: number;
    chats: number;
    appointments: number;
    upcoming_appointments: number;
    past_appointments: number;
  };
  recent_assessments: PatientDashboardAssessment[];
  recent_chats: PatientDashboardChat[];
  upcoming_appointments: PatientDashboardAppointment[];
  upcoming_appointments_has_more: boolean;
  past_appointments_preview: PatientDashboardAppointment[];
  past_appointments_has_more: boolean;
  recent_activity: PatientDashboardTimelineEvent[];
  recent_activity_has_more: boolean;
};

export type PatientConsultationsIndexData = {
  upcoming_appointments: PatientPaginatedCollection<PatientDashboardAppointment>;
  past_appointments: PatientPaginatedCollection<PatientDashboardAppointment>;
  total_appointments: number;
};

export type PatientAssessmentReport = {
  session: {
    id: string;
    status: string;
    started_at: string | null;
    last_activity_at: string | null;
    completed_at: string | null;
    can_resume: boolean;
  };
  summary: string;
  responses: Array<{
    question_key: string;
    question: string;
    answer: string;
    answered_at: string;
  }>;
  linked_chat_session_id: string | null;
  latest_chat_severity: string | null;
  latest_chat_escalation: boolean;
};

const DASHBOARD_ASSESSMENT_LIMIT = 3;
const DASHBOARD_CHAT_LIMIT = 3;
const DASHBOARD_UPCOMING_APPOINTMENT_LIMIT = 3;
const DASHBOARD_PAST_APPOINTMENT_LIMIT = 3;
const DASHBOARD_ACTIVITY_LIMIT = 6;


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

function isMissingConsultationNotesTableError(error: {
  message?: string | null;
  details?: string | null;
} | null): boolean {
  const combinedMessage = `${error?.message ?? ''} ${error?.details ?? ''}`.toLowerCase();

  return combinedMessage.includes("could not find the table 'public.doctor_consultation_notes'");
}

async function mapChatSessionIdsByJourneyId(
  userId: string,
  journeyIds: string[]
): Promise<Map<string, string>> {
  const uniqueJourneyIds = [...new Set(journeyIds.filter(Boolean))];

  if (uniqueJourneyIds.length === 0) {
    return new Map();
  }

  const { data, error } = await withTimeout(
    (async () =>
      supabaseServer
        .from('ai_chat_sessions')
        .select('id, journey_id, created_at')
        .eq('patient_user_id', userId)
        .in('journey_id', uniqueJourneyIds)
        .order('created_at', { ascending: false }))(),
    8000
  );

  if (error) {
    throw new Error(error.message || 'Failed to load linked chat sessions.');
  }

  const byJourneyId = new Map<string, string>();

  for (const entry of (data ?? []) as Array<{ id: string; journey_id: string | null }>) {
    if (!entry.journey_id || byJourneyId.has(entry.journey_id)) {
      continue;
    }

    byJourneyId.set(entry.journey_id, entry.id);
  }

  return byJourneyId;
}

async function listAssessmentSessions(
  userId: string,
  params?: {
    limit?: number;
    offset?: number;
    filter?: PatientAssessmentHistoryFilter;
  }
): Promise<AssessmentSessionListRecord[]> {
  const limit = params?.limit ?? 12;
  const offset = params?.offset ?? 0;
  const filter = params?.filter ?? 'all';

  const { data, error } = await withTimeout(
    (async () => {
      let query = supabaseServer
        .from('assessment_sessions')
        .select(
          'id, status, current_question_id, flow_version_id, journey_id, started_at, last_activity_at, completed_at'
        )
        .eq('patient_user_id', userId)
        .order('last_activity_at', { ascending: false, nullsFirst: false })
        .range(offset, offset + limit - 1);

      if (filter === 'completed') {
        query = query.not('completed_at', 'is', null);
      } else if (filter === 'active') {
        query = query.is('completed_at', null);
      }

      return query;
    })(),
    8000
  );

  if (error) {
    throw new Error(error.message || 'Failed to load assessment history.');
  }

  return (data ?? []) as AssessmentSessionListRecord[];
}

async function countAssessmentSessions(
  userId: string,
  filter: PatientAssessmentHistoryFilter = 'all'
): Promise<number> {
  const { count, error } = await withTimeout(
    (async () => {
      let query = supabaseServer
        .from('assessment_sessions')
        .select('id', { head: true, count: 'exact' })
        .eq('patient_user_id', userId);

      if (filter === 'completed') {
        query = query.not('completed_at', 'is', null);
      } else if (filter === 'active') {
        query = query.is('completed_at', null);
      }

      return query;
    })(),
    8000
  );

  if (error) {
    throw new Error(error.message || 'Failed to count assessment history.');
  }

  return count ?? 0;
}

async function listChatSessions(
  userId: string,
  params?: {
    limit?: number;
    offset?: number;
  }
): Promise<ChatSessionListRecord[]> {
  const limit = params?.limit ?? 12;
  const offset = params?.offset ?? 0;

  const { data, error } = await withTimeout(
    (async () =>
      supabaseServer
        .from('ai_chat_sessions')
        .select(
          'id, patient_user_id, journey_id, title, context_summary, status, created_at, last_message_at'
        )
        .eq('patient_user_id', userId)
        .order('last_message_at', { ascending: false, nullsFirst: false })
        .range(offset, offset + limit - 1))(),
    8000
  );

  if (error) {
    throw new Error(error.message || 'Failed to load chat history.');
  }

  return (data ?? []) as ChatSessionListRecord[];
}

async function countChatSessions(userId: string): Promise<number> {
  const { count, error } = await withTimeout(
    (async () =>
      supabaseServer
        .from('ai_chat_sessions')
        .select('id', { head: true, count: 'exact' })
        .eq('patient_user_id', userId))(),
    8000
  );

  if (error) {
    throw new Error(error.message || 'Failed to count chat history.');
  }

  return count ?? 0;
}

async function listLatestChatMessages(
  chatSessionIds: string[]
): Promise<ChatMessageListRecord[]> {
  const uniqueChatSessionIds = [...new Set(chatSessionIds)];

  if (uniqueChatSessionIds.length === 0) {
    return [];
  }

  // Only fetch the latest 2 messages per session (enough for preview + severity).
  // This avoids downloading entire conversation histories.
  const fetchLimit = Math.max(uniqueChatSessionIds.length * 2, 6);

  const { data, error } = await withTimeout(
    (async () =>
      supabaseServer
        .from('ai_chat_messages')
        .select(
          'chat_session_id, sender_role, content, created_at, risk_level, escalation_recommended'
        )
        .in('chat_session_id', uniqueChatSessionIds)
        .order('created_at', { ascending: false })
        .limit(fetchLimit))(),
    8000
  );

  if (error) {
    throw new Error(error.message || 'Failed to load chat messages.');
  }

  return (data ?? []) as ChatMessageListRecord[];
}

function buildAssessmentSummaryMapFromBatch(
  batch: Map<string, import('@/src/shared/lib/assessmentSummary').AssessmentAnswerRecord[]>
): Map<string, { answerCount: number; summary: string | null }> {
  const summaryMap = new Map<string, { answerCount: number; summary: string | null }>();

  for (const [sessionId, records] of batch.entries()) {
    summaryMap.set(sessionId, {
      answerCount: records.length,
      summary: records.length > 0 ? buildAssessmentSummary(records) : null,
    });
  }

  return summaryMap;
}

function buildChatMetadataMap(
  messages: ChatMessageListRecord[]
): Map<
  string,
  {
    preview: string | null;
    severity: string | null;
    escalationRecommended: boolean;
  }
> {
  const metadataMap = new Map<
    string,
    {
      preview: string | null;
      severity: string | null;
      escalationRecommended: boolean;
    }
  >();

  for (const message of messages) {
    const current = metadataMap.get(message.chat_session_id);

    if (!current) {
      metadataMap.set(message.chat_session_id, {
        preview: truncateText(message.content, 120),
        severity: message.sender_role === 'assistant' ? message.risk_level : null,
        escalationRecommended:
          message.sender_role === 'assistant' ? Boolean(message.escalation_recommended) : false,
      });
      continue;
    }

    if (current.severity === null && message.sender_role === 'assistant') {
      current.severity = message.risk_level;
      current.escalationRecommended = Boolean(message.escalation_recommended);
    }
  }

  return metadataMap;
}

function formatAssessmentListItem(
  entry: AssessmentSessionListRecord,
  summaryMap: Map<string, { answerCount: number; summary: string | null }>,
  chatByJourneyId: Map<string, string>
): PatientDashboardAssessment {
  const summaryData = summaryMap.get(entry.id);
  const canResume =
    (entry.status ?? 'in_progress') !== 'completed' && Boolean(entry.current_question_id);

  return {
    id: entry.id,
    status: entry.status ?? 'in_progress',
    started_at: entry.started_at,
    last_activity_at: entry.last_activity_at,
    completed_at: entry.completed_at,
    answer_count: summaryData?.answerCount ?? 0,
    summary: summaryData?.summary ?? null,
    can_resume: canResume,
    chat_session_id: entry.journey_id ? chatByJourneyId.get(entry.journey_id) ?? null : null,
  };
}

function formatChatListItem(
  entry: ChatSessionListRecord,
  metadataMap: Map<
    string,
    {
      preview: string | null;
      severity: string | null;
      escalationRecommended: boolean;
    }
  >
): PatientDashboardChat {
  const metadata = metadataMap.get(entry.id);

  return {
    id: entry.id,
    title: entry.title ?? 'Saheli support chat',
    status: entry.status,
    created_at: entry.created_at,
    last_message_at: entry.last_message_at,
    preview: metadata?.preview ?? truncateText(entry.context_summary, 120),
    severity: metadata?.severity ?? null,
    escalation_recommended: metadata?.escalationRecommended ?? false,
  };
}

function formatAppointmentListItem(entry: AppointmentRecord): PatientDashboardAppointment {
  return {
    id: entry.id,
    slot_id: entry.slot_id,
    doctor_user_id: entry.doctor_user_id,
    doctor_slug: entry.doctor_slug,
    doctor_name: entry.doctor_name,
    doctor_photo_url: entry.doctor_photo_url,
    doctor_title: entry.doctor_title,
    consultation_mode: entry.consultation_mode,
    starts_at: entry.starts_at,
    booked_at: entry.booked_at,
    updated_at: entry.updated_at,
    status: entry.status,
    cancelled_by_role: entry.cancelled_by_role,
    patient_cancellation_requested_at:
      entry.patient_cancellation_requested_at,
    booking_notes: entry.booking_notes,
  };
}

function getAppointmentActivityTimestamp(
  appointment: Pick<PatientDashboardAppointment, 'status' | 'booked_at' | 'updated_at' | 'starts_at'>
): string {
  if (appointment.status === 'cancelled') {
    return appointment.updated_at;
  }

  return appointment.booked_at ?? appointment.starts_at;
}

function buildAssessmentTimelineEvents(
  assessment: PatientDashboardAssessment
): PatientDashboardTimelineEvent[] {
  const reportHref = assessment.can_resume
    ? `/saheli-session?session_id=${assessment.id}`
    : `/patient/report?assessment_session_id=${assessment.id}`;
  const events: PatientDashboardTimelineEvent[] = [
    {
      id: `assessment-start-${assessment.id}`,
      kind: 'assessment_started',
      title: 'Started a guided assessment',
      timestamp: assessment.started_at,
      href: reportHref,
    },
  ];

  if (assessment.completed_at) {
    events.push({
      id: `assessment-complete-${assessment.id}`,
      kind: 'assessment_completed',
      title: 'Completed an assessment report',
      timestamp: assessment.completed_at,
      href: `/patient/report?assessment_session_id=${assessment.id}`,
    });
  }

  return events;
}

function buildChatTimelineEvents(chat: PatientDashboardChat): PatientDashboardTimelineEvent[] {
  const events: PatientDashboardTimelineEvent[] = [
    {
      id: `chat-start-${chat.id}`,
      kind: 'chat_started',
      title: 'Opened a Saheli support chat',
      timestamp: chat.created_at,
      href: `/chat?chat_session_id=${chat.id}`,
    },
  ];

  if (chat.last_message_at) {
    events.push({
      id: `chat-active-${chat.id}`,
      kind: 'chat_active',
      title: 'Continued a Saheli conversation',
      timestamp: chat.last_message_at,
      href: `/chat?chat_session_id=${chat.id}`,
    });
  }

  return events;
}

function buildAppointmentTimelineEvent(
  appointment: PatientDashboardAppointment
): PatientDashboardTimelineEvent {
  if (appointment.status === 'cancelled') {
    return {
      id: `appointment-cancelled-${appointment.id}`,
      kind: 'appointment_cancelled',
      title: `Cancelled ${appointment.consultation_mode.toLowerCase()} support with ${appointment.doctor_name}`,
      timestamp: getAppointmentActivityTimestamp(appointment),
      href: `/patient/consultations/${appointment.id}`,
    };
  }

  return {
    id: `appointment-booked-${appointment.id}`,
    kind: 'appointment_booked',
    title: `Booked ${appointment.consultation_mode.toLowerCase()} support with ${appointment.doctor_name}`,
    timestamp: getAppointmentActivityTimestamp(appointment),
    href: `/patient/consultations/${appointment.id}`,
  };
}

function buildConsultationStatusNotification(
  appointment: PatientDashboardAppointment
): PatientNotificationDraft | null {
  if (!['confirmed', 'completed', 'cancelled', 'no_show'].includes(appointment.status)) {
    return null;
  }

  const consultationTime = new Date(appointment.starts_at);
  const consultationLabel = Number.isNaN(consultationTime.getTime())
    ? appointment.doctor_name
    : `${appointment.doctor_name} on ${new Intl.DateTimeFormat('en-IN', {
        dateStyle: 'medium',
        timeStyle: 'short',
      }).format(consultationTime)}`;

  switch (appointment.status) {
    case 'confirmed':
      return {
        id: `consultation-status-${appointment.id}-${appointment.updated_at}`,
        kind: 'consultation_status',
        title: 'Consultation confirmed',
        message: `${consultationLabel} has been confirmed by your doctor.`,
        timestamp: appointment.updated_at,
        href: `/patient/consultations/${appointment.id}`,
      };
    case 'completed':
      return {
        id: `consultation-status-${appointment.id}-${appointment.updated_at}`,
        kind: 'consultation_status',
        title: 'Consultation completed',
        message: `${consultationLabel} was marked complete and is now part of your care history.`,
        timestamp: appointment.updated_at,
        href: `/patient/consultations/${appointment.id}`,
      };
    case 'cancelled':
      return {
        id: `consultation-status-${appointment.id}-${appointment.updated_at}`,
        kind: 'consultation_status',
        title: 'Consultation updated',
        message: getPatientCancellationNotificationMessage({
          cancelledByRole: appointment.cancelled_by_role,
          consultationLabel,
        }),
        timestamp: appointment.updated_at,
        href: `/patient/consultations/${appointment.id}`,
      };
    case 'no_show':
      return {
        id: `consultation-status-${appointment.id}-${appointment.updated_at}`,
        kind: 'consultation_status',
        title: 'Consultation updated',
        message: `${consultationLabel} was marked as missed.`,
        timestamp: appointment.updated_at,
        href: `/patient/consultations/${appointment.id}`,
      };
    default:
      return null;
  }
}

async function listPatientConsultationNotificationNotes(
  userId: string,
  limit: number
): Promise<PatientConsultationNotificationNote[]> {
  const { data, error } = await withTimeout(
    (async () =>
      supabaseServer
        .from('doctor_consultation_notes')
        .select('appointment_id, prescription_text, follow_up_plan, updated_at')
        .eq('patient_user_id', userId)
        .order('updated_at', { ascending: false })
        .limit(limit))(),
    8000
  );

  if (error) {
    if (isMissingConsultationNotesTableError(error)) {
      return [];
    }

    throw new Error(error.message || 'Failed to load doctor note notifications.');
  }

  return (data ?? []) as PatientConsultationNotificationNote[];
}

function buildDoctorNoteNotification(params: {
  appointment: PatientDashboardAppointment;
  note: PatientConsultationNotificationNote;
}): PatientNotificationDraft | null {
  const hasPrescription = Boolean(params.note.prescription_text?.trim());
  const hasFollowUpPlan = Boolean(params.note.follow_up_plan?.trim());

  if (!hasPrescription && !hasFollowUpPlan) {
    return null;
  }

  let title = 'Doctor updated your consultation';
  let message = `${params.appointment.doctor_name} added an update to your consultation notes.`;

  if (hasPrescription && hasFollowUpPlan) {
    title = 'Prescription and follow-up added';
    message = `${params.appointment.doctor_name} added your prescription and follow-up guidance.`;
  } else if (hasPrescription) {
    title = 'Prescription added';
    message = `${params.appointment.doctor_name} added a prescription to your consultation.`;
  } else if (hasFollowUpPlan) {
    title = 'Follow-up plan added';
    message = `${params.appointment.doctor_name} added follow-up guidance for your consultation.`;
  }

  return {
    id: `doctor-note-${params.appointment.id}-${params.note.updated_at}`,
    kind: 'doctor_note',
    title,
    message,
    timestamp: params.note.updated_at,
    href: `/patient/consultations/${params.appointment.id}`,
  };
}

function isPastAppointmentRecord(appointment: AppointmentRecord): boolean {
  if (['completed', 'cancelled', 'no_show', 'payment_failed', 'payment_expired'].includes(appointment.status)) {
    return true;
  }

  return new Date(appointment.starts_at).getTime() < Date.now();
}

function paginateItems<T>(
  items: T[],
  offset: number,
  limit: number
): PatientPaginatedCollection<T> {
  const slicedItems = items.slice(offset, offset + limit);
  const nextOffset = offset + limit;

  return {
    items: slicedItems,
    total: items.length,
    has_more: nextOffset < items.length,
    next_offset: nextOffset < items.length ? nextOffset : null,
  };
}

function buildPatientAppointmentHistoryFromAppointments(
  appointments: AppointmentRecord[],
  params: {
    limit: number;
    offset?: number;
    bucket?: PatientAppointmentBucket;
  }
): PatientPaginatedCollection<PatientDashboardAppointment> {
  const offset = params.offset ?? 0;
  const bucket = params.bucket ?? 'all';

  const filteredAppointments = appointments
    .filter((appointment) => {
      const isPast = isPastAppointmentRecord(appointment);

      if (bucket === 'upcoming') {
        return !isPast;
      }

      if (bucket === 'past') {
        return isPast;
      }

      return true;
    })
    .sort((left, right) => {
      if (bucket === 'all') {
        return (
          new Date(getAppointmentActivityTimestamp(formatAppointmentListItem(right))).getTime() -
          new Date(getAppointmentActivityTimestamp(formatAppointmentListItem(left))).getTime()
        );
      }

      if (bucket === 'past') {
        return new Date(right.starts_at).getTime() - new Date(left.starts_at).getTime();
      }

      return new Date(left.starts_at).getTime() - new Date(right.starts_at).getTime();
    })
    .map(formatAppointmentListItem);

  return paginateItems(filteredAppointments, offset, params.limit);
}

export async function getPatientAssessmentHistory(params: {
  userId: string;
  limit: number;
  offset?: number;
  filter?: PatientAssessmentHistoryFilter;
}): Promise<PatientPaginatedCollection<PatientDashboardAssessment>> {
  const offset = params.offset ?? 0;
  const filter = params.filter ?? 'all';

  const [sessions, total] = await Promise.all([
    listAssessmentSessions(params.userId, {
      limit: params.limit,
      offset,
      filter,
    }),
    countAssessmentSessions(params.userId, filter),
  ]);

  const sessionIds = sessions.map((entry) => entry.id);
  const journeyIds = sessions
    .map((entry) => entry.journey_id)
    .filter((entry): entry is string => Boolean(entry));

  const [answersBatch, chatByJourneyId] = await Promise.all([
    fetchAssessmentAnswersBatch(sessionIds),
    mapChatSessionIdsByJourneyId(params.userId, journeyIds),
  ]);

  const summaryMap = buildAssessmentSummaryMapFromBatch(answersBatch);
  const items = sessions.map((entry) =>
    formatAssessmentListItem(entry, summaryMap, chatByJourneyId)
  );
  const nextOffset = offset + params.limit;

  return {
    items,
    total,
    has_more: nextOffset < total,
    next_offset: nextOffset < total ? nextOffset : null,
  };
}

export async function getPatientChatHistory(params: {
  userId: string;
  limit: number;
  offset?: number;
}): Promise<PatientPaginatedCollection<PatientDashboardChat>> {
  const offset = params.offset ?? 0;
  const [chats, total] = await Promise.all([
    listChatSessions(params.userId, {
      limit: params.limit,
      offset,
    }),
    countChatSessions(params.userId),
  ]);

  // Only fetch the latest messages (for preview text + severity), not entire histories
  const messages = await listLatestChatMessages(chats.map((entry) => entry.id));
  const metadataMap = buildChatMetadataMap(messages);
  const items = chats.map((entry) => formatChatListItem(entry, metadataMap));
  const nextOffset = offset + params.limit;

  return {
    items,
    total,
    has_more: nextOffset < total,
    next_offset: nextOffset < total ? nextOffset : null,
  };
}

export async function getPatientAppointmentHistory(params: {
  userId: string;
  limit: number;
  offset?: number;
  bucket?: PatientAppointmentBucket;
}): Promise<PatientPaginatedCollection<PatientDashboardAppointment>> {
  const bucket = params.bucket ?? 'all';

  if (bucket !== 'all') {
    const offset = params.offset ?? 0;
    const [appointments, total] = await Promise.all([
      listAppointmentsPageByUserId({
        userId: params.userId,
        limit: params.limit,
        offset,
        bucket,
      }),
      countAppointmentsByUserId({
        userId: params.userId,
        bucket,
      }),
    ]);
    const items = appointments.map(formatAppointmentListItem);
    const nextOffset = offset + params.limit;

    return {
      items,
      total,
      has_more: nextOffset < total,
      next_offset: nextOffset < total ? nextOffset : null,
    };
  }

  const appointments = await listAppointmentsByUserId(params.userId);
  return buildPatientAppointmentHistoryFromAppointments(appointments, params);
}

export async function getPatientConsultationsIndexData(params: {
  userId: string;
  limit: number;
}): Promise<PatientConsultationsIndexData> {
  await normalizeOverdueAppointmentsStatus({ patientUserId: params.userId });

  const [upcomingAppointments, upcomingTotal, pastAppointments, pastTotal] = await Promise.all([
    listAppointmentsPageByUserId({
      userId: params.userId,
      limit: params.limit,
      bucket: 'upcoming',
      options: { normalizeStatuses: false },
    }),
    countAppointmentsByUserId({
      userId: params.userId,
      bucket: 'upcoming',
      normalizeStatuses: false,
    }),
    listAppointmentsPageByUserId({
      userId: params.userId,
      limit: params.limit,
      bucket: 'past',
      options: { normalizeStatuses: false },
    }),
    countAppointmentsByUserId({
      userId: params.userId,
      bucket: 'past',
      normalizeStatuses: false,
    }),
  ]);

  return {
    upcoming_appointments: {
      items: upcomingAppointments.map(formatAppointmentListItem),
      total: upcomingTotal,
      has_more: upcomingAppointments.length < upcomingTotal,
      next_offset: upcomingAppointments.length < upcomingTotal ? upcomingAppointments.length : null,
    },
    past_appointments: {
      items: pastAppointments.map(formatAppointmentListItem),
      total: pastTotal,
      has_more: pastAppointments.length < pastTotal,
      next_offset: pastAppointments.length < pastTotal ? pastAppointments.length : null,
    },
    total_appointments: upcomingTotal + pastTotal,
  };
}

export async function getPatientActivityFeed(params: {
  userId: string;
  limit: number;
  offset?: number;
  filter?: PatientActivityFilter;
}): Promise<PatientPaginatedCollection<PatientDashboardTimelineEvent>> {
  const offset = params.offset ?? 0;
  const filter = params.filter ?? 'all';
  const fetchWindow = offset + params.limit;

  // Fetch all data sources and counts in a single parallel round.
  // Each source is conditionally skipped based on the active filter.
  const [
    assessmentHistory,
    chatHistory,
    appointmentHistory,
    assessmentCount,
    completedAssessmentCount,
    chatCount,
  ] = await Promise.all([
    filter === 'consultations'
      ? Promise.resolve({ items: [] as PatientDashboardAssessment[] })
      : getPatientAssessmentHistory({
          userId: params.userId,
          limit: fetchWindow,
          filter: 'all',
        }),
    filter === 'consultations' || filter === 'reports'
      ? Promise.resolve({ items: [] as PatientDashboardChat[] })
      : getPatientChatHistory({
          userId: params.userId,
          limit: fetchWindow,
        }),
    filter === 'reports' || filter === 'chats'
      ? Promise.resolve({ items: [] as PatientDashboardAppointment[], total: 0 })
      : getPatientAppointmentHistory({
          userId: params.userId,
          limit: fetchWindow,
          bucket: 'all',
        }),
    filter === 'consultations' || filter === 'chats'
      ? Promise.resolve(0)
      : countAssessmentSessions(params.userId, 'all'),
    filter === 'consultations' || filter === 'chats'
      ? Promise.resolve(0)
      : countAssessmentSessions(params.userId, 'completed'),
    filter === 'consultations' || filter === 'reports'
      ? Promise.resolve(0)
      : countChatSessions(params.userId),
  ]);

  const appointmentCount = appointmentHistory.total;

  const events: PatientDashboardTimelineEvent[] = [];

  for (const assessment of assessmentHistory.items) {
    events.push(...buildAssessmentTimelineEvents(assessment));
  }

  for (const chat of chatHistory.items) {
    events.push(...buildChatTimelineEvents(chat));
  }

  for (const appointment of appointmentHistory.items) {
    events.push(buildAppointmentTimelineEvent(appointment));
  }

  events.sort(
    (left, right) => new Date(right.timestamp).getTime() - new Date(left.timestamp).getTime()
  );

  // Estimate total timeline events: assessments produce up to 2 events each
  // (started + completed), chats produce up to 2 (started + active).
  const total =
    filter === 'reports'
      ? assessmentCount + completedAssessmentCount
      : filter === 'chats'
        ? chatCount * 2
        : filter === 'consultations'
          ? appointmentCount
          : assessmentCount +
            completedAssessmentCount +
            chatCount * 2 +
            appointmentCount;

  const sliced = events.slice(offset, offset + params.limit);
  const nextOffset = offset + params.limit;

  return {
    items: sliced,
    total,
    has_more: nextOffset < total,
    next_offset: nextOffset < total ? nextOffset : null,
  };
}

export async function getPatientDashboardData(params: {
  userId: string;
  email: string | null;
  fullName: string | null;
  profileComplete: boolean;
  options?: PatientDashboardLoadOptions;
}): Promise<PatientDashboardData> {
  if (shouldNormalizePatientDashboardStatuses(params.options)) {
    await normalizeOverdueAppointmentsStatus({ patientUserId: params.userId });
  }

  const appointmentsPromise = Promise.all([
    listAppointmentsPageByUserId({
      userId: params.userId,
      limit: DASHBOARD_UPCOMING_APPOINTMENT_LIMIT,
      bucket: 'upcoming',
      options: { normalizeStatuses: false },
    }),
    countAppointmentsByUserId({
      userId: params.userId,
      bucket: 'upcoming',
      normalizeStatuses: false,
    }),
    listAppointmentsPageByUserId({
      userId: params.userId,
      limit: DASHBOARD_PAST_APPOINTMENT_LIMIT,
      bucket: 'past',
      options: { normalizeStatuses: false },
    }),
    countAppointmentsByUserId({
      userId: params.userId,
      bucket: 'past',
      normalizeStatuses: false,
    }),
  ]);

  // FLAT PARALLEL FETCH: Run all independent leaf queries in a single
  // Promise.all round instead of cascading through getPatientAssessmentHistory
  // and getPatientChatHistory (which each have internal waterfalls).
  const [
    assessmentSessions,
    assessmentTotal,
    chatSessions,
    chatTotal,
  ] = await Promise.all([
    listAssessmentSessions(params.userId, {
      limit: DASHBOARD_ASSESSMENT_LIMIT,
      filter: 'all',
    }),
    countAssessmentSessions(params.userId, 'all'),
    listChatSessions(params.userId, { limit: DASHBOARD_CHAT_LIMIT }),
    countChatSessions(params.userId),
  ]);

  // Second parallel round: use results from the first round to fetch
  // dependent data (answers, journey→chat mapping, chat previews) in parallel.
  const assessmentSessionIds = assessmentSessions.map((entry) => entry.id);
  const journeyIds = assessmentSessions
    .map((entry) => entry.journey_id)
    .filter((entry): entry is string => Boolean(entry));
  const chatSessionIds = chatSessions.map((entry) => entry.id);

  const [
    answersBatch,
    chatByJourneyId,
    chatMessages,
    [upcomingAppointmentRecords, upcomingAppointmentTotal, pastAppointmentRecords, pastAppointmentTotal],
  ] = await Promise.all([
    fetchAssessmentAnswersBatch(assessmentSessionIds),
    mapChatSessionIdsByJourneyId(params.userId, journeyIds),
    listLatestChatMessages(chatSessionIds),
    appointmentsPromise,
  ]);

  // Build assessment items
  const summaryMap = buildAssessmentSummaryMapFromBatch(answersBatch);
  const assessmentItems = assessmentSessions.map((entry) =>
    formatAssessmentListItem(entry, summaryMap, chatByJourneyId)
  );

  // Build chat items
  const chatMetadataMap = buildChatMetadataMap(chatMessages);
  const chatItems = chatSessions.map((entry) =>
    formatChatListItem(entry, chatMetadataMap)
  );

  const upcomingAppointmentItems = upcomingAppointmentRecords.map(formatAppointmentListItem);
  const pastAppointmentItems = pastAppointmentRecords.map(formatAppointmentListItem);

  // Build the activity timeline from already-fetched data instead of calling
  // getPatientActivityFeed, which would re-fetch assessments, chats, and
  // appointments — duplicating all queries above.
  const recentActivityEvents: PatientDashboardTimelineEvent[] = [];

  for (const assessment of assessmentItems) {
    recentActivityEvents.push(...buildAssessmentTimelineEvents(assessment));
  }

  for (const chat of chatItems) {
    recentActivityEvents.push(...buildChatTimelineEvents(chat));
  }

  const allPreviewAppointments = [
    ...upcomingAppointmentItems,
    ...pastAppointmentItems,
  ];

  for (const appointment of allPreviewAppointments) {
    recentActivityEvents.push(buildAppointmentTimelineEvent(appointment));
  }

  recentActivityEvents.sort(
    (left, right) =>
      new Date(right.timestamp).getTime() - new Date(left.timestamp).getTime()
  );

  const slicedActivity = recentActivityEvents.slice(0, DASHBOARD_ACTIVITY_LIMIT);
  const totalActivity =
    assessmentTotal * 2 + chatTotal * 2 + upcomingAppointmentTotal + pastAppointmentTotal;

  return {
    user: {
      id: params.userId,
      email: params.email,
      full_name: params.fullName,
    },
    profile_complete: params.profileComplete,
    counts: {
      assessments: assessmentTotal,
      chats: chatTotal,
      appointments: upcomingAppointmentTotal + pastAppointmentTotal,
      upcoming_appointments: upcomingAppointmentTotal,
      past_appointments: pastAppointmentTotal,
    },
    recent_assessments: assessmentItems,
    recent_chats: chatItems,
    upcoming_appointments: upcomingAppointmentItems,
    upcoming_appointments_has_more: upcomingAppointmentItems.length < upcomingAppointmentTotal,
    past_appointments_preview: pastAppointmentItems,
    past_appointments_has_more: pastAppointmentItems.length < pastAppointmentTotal,
    recent_activity: slicedActivity,
    recent_activity_has_more: slicedActivity.length < recentActivityEvents.length || totalActivity > DASHBOARD_ACTIVITY_LIMIT,
  };
}

export async function getPatientNotifications(params: {
  userId: string;
  limit?: number;
  offset?: number;
  unreadOnly?: boolean;
}): Promise<PatientNotification[]> {
  const requestedLimit = Math.max(params.limit ?? 5, 1);
  const offset = Math.max(params.offset ?? 0, 0);
  const candidateLimit = offset + requestedLimit;

  // Lightweight notification-specific appointment fetch:
  // Only fetch appointments with statuses that generate notifications,
  // and only fetch the fields needed for notification building.
  // This avoids the heavy getPatientAppointmentHistory which fetches ALL
  // appointments, enriches them with doctor profiles/slugs, and sorts them.
  const [appointmentResult, notes] = await Promise.all([
    withTimeout(
      (async () =>
        supabaseServer
          .from('appointments')
          .select(
            'id, patient_user_id, doctor_user_id, slot_id, starts_at, ends_at, mode, status, cancelled_by_role, patient_cancellation_requested_at, booking_notes, booked_at, created_at, updated_at'
          )
          .eq('patient_user_id', params.userId)
          .in('status', ['confirmed', 'completed', 'cancelled', 'no_show'])
          .order('updated_at', { ascending: false })
          .limit(candidateLimit))(),
      8000
    ),
    listPatientConsultationNotificationNotes(params.userId, candidateLimit),
  ]);

  if (appointmentResult.error) {
    throw new Error(appointmentResult.error.message || 'Failed to load appointment notifications.');
  }

  const rawAppointments = (appointmentResult.data ?? []) as Array<{
    id: string;
    patient_user_id: string;
    doctor_user_id: string;
    slot_id: string | null;
    starts_at: string;
    ends_at: string | null;
    mode: string;
    status: string;
    cancelled_by_role: AppointmentRecord['cancelled_by_role'];
    patient_cancellation_requested_at: string | null;
    booking_notes: string | null;
    booked_at: string | null;
    created_at: string;
    updated_at: string;
  }>;

  // Build lightweight appointment objects for notification building
  const appointments: PatientDashboardAppointment[] = rawAppointments.map((entry) => ({
    id: entry.id,
    slot_id: entry.slot_id,
    doctor_user_id: entry.doctor_user_id,
    doctor_slug: null,
    doctor_name: 'Your doctor',
    doctor_photo_url: null,
    doctor_title: '',
    consultation_mode: entry.mode,
    starts_at: entry.starts_at,
    booked_at: entry.booked_at,
    updated_at: entry.updated_at,
    status: entry.status,
    cancelled_by_role: entry.cancelled_by_role,
    patient_cancellation_requested_at:
      entry.patient_cancellation_requested_at,
    booking_notes: entry.booking_notes,
  }));

  const appointmentMap = new Map(
    appointments.map((appointment) => [appointment.id, appointment])
  );
  const notifications: PatientNotificationDraft[] = [];

  for (const appointment of appointments) {
    const notification = buildConsultationStatusNotification(appointment);

    if (notification) {
      notifications.push(notification);
    }
  }

  for (const note of notes) {
    const appointment =
      appointmentMap.get(note.appointment_id) ??
      ({
        id: note.appointment_id,
        slot_id: null,
        doctor_user_id: '',
        doctor_slug: null,
        doctor_name: 'Your doctor',
        doctor_photo_url: null,
        doctor_title: '',
        consultation_mode: '',
        starts_at: note.updated_at,
        booked_at: null,
        updated_at: note.updated_at,
        status: 'completed',
        cancelled_by_role: null,
        patient_cancellation_requested_at: null,
        booking_notes: null,
      } satisfies PatientDashboardAppointment);

    const notification = buildDoctorNoteNotification({ appointment, note });

    if (notification) {
      notifications.push(notification);
    }
  }

  notifications.sort(
    (left, right) => new Date(right.timestamp).getTime() - new Date(left.timestamp).getTime()
  );

  const persistedNotifications = await listPersistedUserNotifications({
    recipientUserId: params.userId,
    recipientRole: 'patient',
    notificationsToSync: notifications,
    limit: requestedLimit,
    offset,
    unreadOnly: params.unreadOnly,
  });

  return persistedNotifications as PatientNotification[];
}

export async function getPatientAssessmentReport(params: {
  userId: string;
  assessmentSessionId: string;
}): Promise<PatientAssessmentReport> {
  const session = await getAssessmentSession(params.assessmentSessionId);

  if (!session) {
    throw new Error('assessment_session_id was not found.');
  }

  if (session.patient_user_id !== params.userId) {
    throw new Error('You do not have access to this assessment session.');
  }

  let linkedChatSessionId: string | null = null;
  let latestChatSeverity: string | null = null;
  let latestChatEscalation = false;
  const [answers, linkedChatResult] = await Promise.all([
    fetchAssessmentAnswers(params.assessmentSessionId),
    session.journey_id
      ? withTimeout(
          (async () =>
            supabaseServer
              .from('ai_chat_sessions')
              .select('id')
              .eq('patient_user_id', params.userId)
              .eq('journey_id', session.journey_id)
              .order('created_at', { ascending: false })
              .limit(1)
              .maybeSingle<{ id: string }>())(),
          8000
        )
      : Promise.resolve({ data: null, error: null }),
  ]);
  const summary = buildAssessmentSummary(answers);

  if (linkedChatResult.error) {
    throw new Error(linkedChatResult.error.message || 'Failed to load the linked chat session.');
  }

  linkedChatSessionId = linkedChatResult.data?.id ?? null;

  if (linkedChatSessionId) {
    const { data: latestAssistantMessage, error: latestAssistantMessageError } =
      await withTimeout(
        (async () =>
          supabaseServer
            .from('ai_chat_messages')
            .select('risk_level, escalation_recommended')
            .eq('chat_session_id', linkedChatSessionId)
            .eq('sender_role', 'assistant')
            .order('created_at', { ascending: false })
            .limit(1)
            .maybeSingle<{
              risk_level: string | null;
              escalation_recommended: boolean | null;
            }>())(),
        8000
      );

    if (latestAssistantMessageError) {
      throw new Error(
        latestAssistantMessageError.message || 'Failed to load the latest chat guidance.'
      );
    }

    latestChatSeverity = latestAssistantMessage?.risk_level ?? null;
    latestChatEscalation = Boolean(latestAssistantMessage?.escalation_recommended);
  }

  const responses = answers
    .map((entry) => {
      const questionKey = entry.response_value.question_key;

      if (!questionKey) {
        return null;
      }

      const question = mentalFlow.questions[questionKey];

      return {
        question_key: questionKey,
        question: question?.text ?? questionKey,
        answer:
          entry.response_value.label?.trim() ||
          entry.response_value.value?.trim() ||
          'No answer recorded',
        answered_at: entry.answered_at,
      };
    })
    .filter(
      (
        entry
      ): entry is {
        question_key: string;
        question: string;
        answer: string;
        answered_at: string;
      } => Boolean(entry)
    );

  return {
    session: {
      id: session.id,
      status: session.status ?? 'in_progress',
      started_at: session.started_at ?? null,
      last_activity_at: session.last_activity_at ?? null,
      completed_at: session.completed_at ?? null,
      can_resume: (session.status ?? 'in_progress') !== 'completed' && Boolean(session.current_question_id),
    },
    summary,
    responses,
    linked_chat_session_id: linkedChatSessionId,
    latest_chat_severity: latestChatSeverity,
    latest_chat_escalation: latestChatEscalation,
  };
}
