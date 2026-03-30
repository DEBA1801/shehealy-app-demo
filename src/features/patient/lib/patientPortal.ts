import { supabaseServer } from '@/lib/supabase-server';
import { listAppointmentsByUserId, type AppointmentRecord } from '@/src/shared/lib/appointments';
import {
  buildAssessmentSummary,
  fetchAssessmentAnswers,
} from '@/src/shared/lib/assessmentSummary';
import { getAssessmentSession } from '@/src/features/patient/lib/assessmentFlow';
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

type AssessmentAnswerListRecord = {
  assessment_session_id: string;
  response_value: {
    question_key?: string;
    input_type?: string;
    value?: string;
    label?: string | null;
  };
  answered_at: string;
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
    | 'appointment_booked';
  title: string;
  timestamp: string;
  href: string;
};

export type PatientDashboardAppointment = {
  id: string;
  doctor_user_id: string;
  doctor_slug: string | null;
  doctor_name: string;
  doctor_title: string;
  consultation_mode: string;
  starts_at: string;
  status: string;
  booking_notes: string | null;
};

export type PatientDashboardData = {
  user: {
    id: string;
    email: string | null;
    full_name: string | null;
  };
  profile_complete: boolean;
  assessments: PatientDashboardAssessment[];
  chats: PatientDashboardChat[];
  appointments: PatientDashboardAppointment[];
  timeline: PatientDashboardTimelineEvent[];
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

function withTimeout<T>(promise: Promise<T>, timeoutMs: number): Promise<T> {
  return Promise.race([
    promise,
    new Promise<T>((_, reject) => {
      setTimeout(() => {
        reject(new Error('Supabase request timed out.'));
      }, timeoutMs);
    }),
  ]);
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

async function listAssessmentSessions(
  userId: string
): Promise<AssessmentSessionListRecord[]> {
  const { data, error } = await withTimeout(
    (async () =>
      supabaseServer
        .from('assessment_sessions')
        .select(
          'id, status, current_question_id, flow_version_id, journey_id, started_at, last_activity_at, completed_at'
        )
        .eq('patient_user_id', userId)
        .order('last_activity_at', { ascending: false, nullsFirst: false })
        .limit(12))(),
    8000
  );

  if (error) {
    throw new Error(error.message || 'Failed to load assessment history.');
  }

  return (data ?? []) as AssessmentSessionListRecord[];
}

async function listAssessmentAnswers(
  sessionIds: string[]
): Promise<AssessmentAnswerListRecord[]> {
  const uniqueSessionIds = [...new Set(sessionIds)];

  if (uniqueSessionIds.length === 0) {
    return [];
  }

  const { data, error } = await withTimeout(
    (async () =>
      supabaseServer
        .from('assessment_answers')
        .select('assessment_session_id, response_value, answered_at')
        .in('assessment_session_id', uniqueSessionIds)
        .order('answered_at', { ascending: true }))(),
    8000
  );

  if (error) {
    throw new Error(error.message || 'Failed to load assessment answers.');
  }

  return (data ?? []) as AssessmentAnswerListRecord[];
}

async function listChatSessions(userId: string): Promise<ChatSessionListRecord[]> {
  const { data, error } = await withTimeout(
    (async () =>
      supabaseServer
        .from('ai_chat_sessions')
        .select(
          'id, patient_user_id, journey_id, title, context_summary, status, created_at, last_message_at'
        )
        .eq('patient_user_id', userId)
        .order('last_message_at', { ascending: false, nullsFirst: false })
        .limit(12))(),
    8000
  );

  if (error) {
    throw new Error(error.message || 'Failed to load chat history.');
  }

  return (data ?? []) as ChatSessionListRecord[];
}

async function listChatMessages(
  chatSessionIds: string[]
): Promise<ChatMessageListRecord[]> {
  const uniqueChatSessionIds = [...new Set(chatSessionIds)];

  if (uniqueChatSessionIds.length === 0) {
    return [];
  }

  const { data, error } = await withTimeout(
    (async () =>
      supabaseServer
        .from('ai_chat_messages')
        .select(
          'chat_session_id, sender_role, content, created_at, risk_level, escalation_recommended'
        )
        .in('chat_session_id', uniqueChatSessionIds)
        .order('created_at', { ascending: false }))(),
    8000
  );

  if (error) {
    throw new Error(error.message || 'Failed to load chat messages.');
  }

  return (data ?? []) as ChatMessageListRecord[];
}

function buildAssessmentSummaryMap(
  answers: AssessmentAnswerListRecord[]
): Map<string, { answerCount: number; summary: string | null }> {
  const grouped = new Map<string, AssessmentAnswerListRecord[]>();

  for (const entry of answers) {
    const current = grouped.get(entry.assessment_session_id) ?? [];
    current.push(entry);
    grouped.set(entry.assessment_session_id, current);
  }

  const summaryMap = new Map<string, { answerCount: number; summary: string | null }>();

  for (const [sessionId, sessionAnswers] of grouped.entries()) {
    summaryMap.set(sessionId, {
      answerCount: sessionAnswers.length,
      summary: sessionAnswers.length > 0 ? buildAssessmentSummary(sessionAnswers) : null,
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

export async function getPatientDashboardData(params: {
  userId: string;
  email: string | null;
  fullName: string | null;
  profileComplete: boolean;
}): Promise<PatientDashboardData> {
  const [assessments, chats, appointments] = await Promise.all([
    listAssessmentSessions(params.userId),
    listChatSessions(params.userId),
    listAppointmentsByUserId(params.userId),
  ]);

  const [assessmentAnswers, chatMessages] = await Promise.all([
    listAssessmentAnswers(assessments.map((entry) => entry.id)),
    listChatMessages(chats.map((entry) => entry.id)),
  ]);

  const assessmentSummaryMap = buildAssessmentSummaryMap(assessmentAnswers);
  const chatMetadataMap = buildChatMetadataMap(chatMessages);
  const chatByJourneyId = new Map<string, string>();

  for (const chat of chats) {
    if (chat.journey_id) {
      chatByJourneyId.set(chat.journey_id, chat.id);
    }
  }

  const formattedAssessments: PatientDashboardAssessment[] = [];
  const formattedChats: PatientDashboardChat[] = [];
  const formattedAppointments: PatientDashboardAppointment[] = [];
  const timeline: PatientDashboardTimelineEvent[] = [];

  for (const entry of assessments) {
    const summaryData = assessmentSummaryMap.get(entry.id);
    const canResume =
      (entry.status ?? 'in_progress') !== 'completed' && Boolean(entry.current_question_id);
    const reportHref = canResume
      ? `/saheli-session?session_id=${entry.id}`
      : `/patient/report?assessment_session_id=${entry.id}`;

    const formattedAssessment: PatientDashboardAssessment = {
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

    formattedAssessments.push(formattedAssessment);
    timeline.push({
      id: `assessment-start-${entry.id}`,
      kind: 'assessment_started',
      title: 'Started a guided assessment',
      timestamp: entry.started_at,
      href: reportHref,
    });

    if (entry.completed_at) {
      timeline.push({
        id: `assessment-complete-${entry.id}`,
        kind: 'assessment_completed',
        title: 'Completed an assessment report',
        timestamp: entry.completed_at,
        href: `/patient/report?assessment_session_id=${entry.id}`,
      });
    }
  }

  for (const entry of chats) {
    const metadata = chatMetadataMap.get(entry.id);
    const formattedChat: PatientDashboardChat = {
      id: entry.id,
      title: entry.title ?? 'Saheli support chat',
      status: entry.status,
      created_at: entry.created_at,
      last_message_at: entry.last_message_at,
      preview: metadata?.preview ?? truncateText(entry.context_summary, 120),
      severity: metadata?.severity ?? null,
      escalation_recommended: metadata?.escalationRecommended ?? false,
    };

    formattedChats.push(formattedChat);
    timeline.push({
      id: `chat-start-${entry.id}`,
      kind: 'chat_started',
      title: 'Opened a Saheli support chat',
      timestamp: entry.created_at,
      href: `/chat?chat_session_id=${entry.id}`,
    });

    if (entry.last_message_at) {
      timeline.push({
        id: `chat-active-${entry.id}`,
        kind: 'chat_active',
        title: 'Continued a Saheli conversation',
        timestamp: entry.last_message_at,
        href: `/chat?chat_session_id=${entry.id}`,
      });
    }
  }

  for (const entry of appointments) {
    const formattedAppointment: PatientDashboardAppointment = {
      id: entry.id,
      doctor_user_id: entry.doctor_user_id,
      doctor_slug: entry.doctor_slug,
      doctor_name: entry.doctor_name,
      doctor_title: entry.doctor_title,
      consultation_mode: entry.consultation_mode,
      starts_at: entry.starts_at,
      status: entry.status,
      booking_notes: entry.booking_notes,
    };

    formattedAppointments.push(formattedAppointment);
    timeline.push({
      id: `appointment-${entry.id}`,
      kind: 'appointment_booked',
      title: `Booked ${entry.consultation_mode.toLowerCase()} support with ${entry.doctor_name}`,
      timestamp: entry.starts_at,
      href: `/patient/consultations/${entry.id}`,
    });
  }

  timeline.sort(
    (left, right) => new Date(right.timestamp).getTime() - new Date(left.timestamp).getTime()
  );

  return {
    user: {
      id: params.userId,
      email: params.email,
      full_name: params.fullName,
    },
    profile_complete: params.profileComplete,
    assessments: formattedAssessments,
    chats: formattedChats,
    appointments: formattedAppointments,
    timeline: timeline.slice(0, 12),
  };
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
