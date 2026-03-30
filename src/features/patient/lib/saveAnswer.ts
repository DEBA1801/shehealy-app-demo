import { supabaseServer } from '@/lib/supabase-server';
import {
  getAssessmentSession,
  getFlowOptions,
  getFlowQuestionByKey,
} from '@/src/features/patient/lib/assessmentFlow';

type SaveAnswerInput = {
  sessionId: string;
  questionId: string;
  answerValue: string;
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

function normalizeSaveAnswerError(message: string): string {
  if (message.includes("Could not find the table 'public.assessment_answers'")) {
    return 'The assessment_answers table is missing from Supabase.';
  }

  return message;
}

export async function saveAnswer({
  sessionId,
  questionId,
  answerValue,
}: SaveAnswerInput): Promise<string | null> {
  const session = await getAssessmentSession(sessionId);

  if (!session) {
    return 'assessment_session_id was not found.';
  }

  const flowQuestion = await getFlowQuestionByKey(session.flow_version_id, questionId);

  if (!flowQuestion) {
    return `Question "${questionId}" was not found in the published flow.`;
  }

  const flowOptions =
    flowQuestion.input_type === 'single_select'
      ? await getFlowOptions(flowQuestion.id)
      : [];

  const selectedOption =
    flowQuestion.input_type === 'single_select'
      ? flowOptions.find((option) => option.option_key === answerValue)
      : null;

  if (flowQuestion.input_type === 'single_select' && !selectedOption) {
    return `Option "${answerValue}" was not found for question "${questionId}".`;
  }

  const responseValue = {
    question_key: questionId,
    input_type: flowQuestion.input_type,
    value: answerValue,
    label: selectedOption?.label ?? null,
  };

  const { error } = await withTimeout(
    (async () =>
      supabaseServer
        .from('assessment_answers')
        .upsert(
          {
            assessment_session_id: sessionId,
            question_id: flowQuestion.id,
            selected_option_id: selectedOption?.id ?? null,
            response_value: responseValue,
            answered_at: new Date().toISOString(),
          },
          {
            onConflict: 'assessment_session_id,question_id',
          }
        ))(),
    8000
  );

  return error ? normalizeSaveAnswerError(error.message) : null;
}
