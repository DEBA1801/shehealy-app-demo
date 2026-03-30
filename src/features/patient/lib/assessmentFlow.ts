import { supabaseServer } from '@/lib/supabase-server';

const MENTAL_FLOW_CODE = 'mental_health_checkin';

type FlowDefinitionRecord = {
  id: string;
};

type FlowVersionRecord = {
  id: string;
};

let publishedMentalFlowVersionIdPromise: Promise<string> | null = null;

export type AssessmentSessionRecord = {
  id: string;
  flow_version_id: string;
  status?: 'in_progress' | 'completed' | string;
  current_question_id: string | null;
  patient_user_id?: string;
  journey_id?: string | null;
  started_at?: string;
  last_activity_at?: string;
  completed_at?: string | null;
};

export type FlowQuestionRecord = {
  id: string;
  question_key: string;
  title: string;
  description: string | null;
  input_type: string;
  placeholder: string | null;
  order_index: number;
};

export type FlowOptionRecord = {
  id: string;
  option_key: string;
  label: string;
  value: unknown;
  order_index: number;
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

export async function getPublishedMentalFlowVersionId(): Promise<string> {
  if (publishedMentalFlowVersionIdPromise) {
    return publishedMentalFlowVersionIdPromise;
  }

  publishedMentalFlowVersionIdPromise = (async () => {
  const { data: flowDefinition, error: flowDefinitionError } = await withTimeout(
    (async () =>
      supabaseServer
        .from('flow_definitions')
        .select('id')
        .eq('code', MENTAL_FLOW_CODE)
        .maybeSingle<FlowDefinitionRecord>())(),
    8000
  );

  if (flowDefinitionError) {
    throw new Error(
      flowDefinitionError.message || 'Failed to load the flow definition.'
    );
  }

  if (!flowDefinition?.id) {
    throw new Error(
      `Flow definition "${MENTAL_FLOW_CODE}" was not found.`
    );
  }

  const { data: flowVersion, error: flowVersionError } = await withTimeout(
    (async () =>
      supabaseServer
        .from('flow_versions')
        .select('id')
        .eq('flow_definition_id', flowDefinition.id)
        .eq('status', 'published')
        .order('version_number', { ascending: false })
        .limit(1)
        .maybeSingle<FlowVersionRecord>())(),
    8000
  );

  if (flowVersionError) {
    throw new Error(
      flowVersionError.message || 'Failed to load the published flow version.'
    );
  }

  if (!flowVersion?.id) {
    throw new Error('No published flow version was found.');
  }

  return flowVersion.id;
  })().catch((error) => {
    publishedMentalFlowVersionIdPromise = null;
    throw error;
  });

  return publishedMentalFlowVersionIdPromise;
}

export async function getAssessmentSession(
  sessionId: string
): Promise<AssessmentSessionRecord | null> {
  const { data, error } = await withTimeout(
    (async () =>
      supabaseServer
        .from('assessment_sessions')
        .select(
          'id, flow_version_id, status, current_question_id, patient_user_id, journey_id, started_at, last_activity_at, completed_at'
        )
        .eq('id', sessionId)
        .maybeSingle<AssessmentSessionRecord>())(),
    8000
  );

  if (error) {
    throw new Error(error.message || 'Failed to load the assessment session.');
  }

  return data ?? null;
}

export async function getFirstFlowQuestion(
  flowVersionId: string
): Promise<FlowQuestionRecord | null> {
  const { data, error } = await withTimeout(
    (async () =>
      supabaseServer
        .from('flow_questions')
        .select(
          'id, question_key, title, description, input_type, placeholder, order_index'
        )
        .eq('flow_version_id', flowVersionId)
        .order('order_index', { ascending: true })
        .limit(1)
        .maybeSingle<FlowQuestionRecord>())(),
    8000
  );

  if (error) {
    throw new Error(error.message || 'Failed to load the first flow question.');
  }

  return data ?? null;
}

export async function getFlowQuestionByKey(
  flowVersionId: string,
  questionKey: string
): Promise<FlowQuestionRecord | null> {
  const { data, error } = await withTimeout(
    (async () =>
      supabaseServer
        .from('flow_questions')
        .select(
          'id, question_key, title, description, input_type, placeholder, order_index'
        )
        .eq('flow_version_id', flowVersionId)
        .eq('question_key', questionKey)
        .maybeSingle<FlowQuestionRecord>())(),
    8000
  );

  if (error) {
    throw new Error(error.message || 'Failed to load the flow question.');
  }

  return data ?? null;
}

export async function getFlowQuestionById(
  flowQuestionId: string
): Promise<FlowQuestionRecord | null> {
  const { data, error } = await withTimeout(
    (async () =>
      supabaseServer
        .from('flow_questions')
        .select(
          'id, question_key, title, description, input_type, placeholder, order_index'
        )
        .eq('id', flowQuestionId)
        .maybeSingle<FlowQuestionRecord>())(),
    8000
  );

  if (error) {
    throw new Error(error.message || 'Failed to load the flow question.');
  }

  return data ?? null;
}

export async function getFlowOptions(
  questionId: string
): Promise<FlowOptionRecord[]> {
  const { data, error } = await withTimeout(
    (async () =>
      supabaseServer
        .from('flow_question_options')
        .select('id, option_key, label, value, order_index')
        .eq('question_id', questionId)
        .order('order_index', { ascending: true }))(),
    8000
  );

  if (error) {
    throw new Error(error.message || 'Failed to load the flow options.');
  }

  return (data ?? []) as FlowOptionRecord[];
}

export async function resolvePatientUserId(): Promise<string> {
  const envPatientUserId = process.env.TEST_PATIENT_USER_ID?.trim();

  if (envPatientUserId) {
    return envPatientUserId;
  }

  const { data, error } = await withTimeout(
    (async () =>
      supabaseServer
        .from('patient_profiles')
        .select('user_id')
        .limit(1)
        .maybeSingle<{ user_id: string }>())(),
    8000
  );

  if (error) {
    throw new Error(error.message || 'Failed to look up a patient profile.');
  }

  if (!data?.user_id) {
    throw new Error(
      'No patient profile found. Create one test auth user and matching patient_profiles row, or set TEST_PATIENT_USER_ID in .env.local.'
    );
  }

  return data.user_id;
}

export async function updateAssessmentSessionProgress(params: {
  sessionId: string;
  status?: 'in_progress' | 'completed';
  currentQuestionId?: string | null;
  completedAt?: string | null;
}): Promise<void> {
  const updatePayload: {
    status?: 'in_progress' | 'completed';
    current_question_id?: string | null;
    completed_at?: string | null;
    last_activity_at: string;
  } = {
    last_activity_at: new Date().toISOString(),
  };

  if (params.status) {
    updatePayload.status = params.status;
  }

  if (params.currentQuestionId !== undefined) {
    updatePayload.current_question_id = params.currentQuestionId;
  }

  if (params.completedAt !== undefined) {
    updatePayload.completed_at = params.completedAt;
  }

  const { error } = await withTimeout(
    (async () =>
      supabaseServer
        .from('assessment_sessions')
        .update(updatePayload)
        .eq('id', params.sessionId))(),
    8000
  );

  if (error) {
    throw new Error(error.message || 'Failed to update the assessment session.');
  }
}
