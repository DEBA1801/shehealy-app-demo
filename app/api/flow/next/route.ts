import { NextRequest, NextResponse } from 'next/server';
import { supabaseServer } from '@/lib/supabase-server';
import { withTimeout } from '@/lib/withTimeout';

import {
  mentalFlow,
  type MentalFlowOption,
  type MentalFlowQuestion,
  parseMentalFlowMultiSelectAnswer,
  shouldUseHigherNeedBranch,
} from '@/src/features/healie/lib/mentalFlow';
import {
  getAssessmentSession,
  getFlowQuestionByKey,
  updateAssessmentSessionProgress,
} from '@/src/features/healie/lib/assessmentFlow';
import {
  PatientAuthError,
  requirePatientFeatureAccess,
  requireAuthenticatedUserFromRequest,
} from '@/src/features/healie/lib/healieAuth';
import { saveAnswer } from '@/src/features/healie/lib/saveAnswer';

type FlowNextRequestBody = {
  session_id?: unknown;
  current_question_id?: unknown;
  answer?: unknown;
};

type FlowNextResponse =
  | { done: true }
  | { done: false; question: MentalFlowQuestion }
  | { error: string };

function isNonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0;
}

function getQuestion(questionId: string): MentalFlowQuestion | null {
  return mentalFlow.questions[questionId] ?? null;
}

function validateAnswer(question: MentalFlowQuestion, answer: string): string | null {
  if (question.type === 'multi_select') {
    const selectedValues = parseMentalFlowMultiSelectAnswer(answer);

    if (!selectedValues) {
      return 'Choose at least one option for this question.';
    }

    if (
      typeof question.maxSelections === 'number' &&
      selectedValues.length > question.maxSelections
    ) {
      return `Choose no more than ${question.maxSelections} options.`;
    }

    const validValues = new Set(question.options?.map((option) => option.value) ?? []);
    const hasInvalidSelection = selectedValues.some((value) => !validValues.has(value));

    if (hasInvalidSelection) {
      return 'Invalid answer option for this question.';
    }

    return null;
  }

  if (question.type === 'mcq') {
    const validOption = question.options?.some((option) => option.value === answer);
    return validOption ? null : 'Invalid answer option for this question.';
  }

  if (question.type === 'scale') {
    const numericAnswer = Number(answer);

    if (
      Number.isNaN(numericAnswer) ||
      !question.scale ||
      numericAnswer < question.scale.min ||
      numericAnswer > question.scale.max
    ) {
      return 'Invalid scale answer for this question.';
    }
  }

  return null;
}

function getNextQuestionId(question: MentalFlowQuestion, answer: string): string | null {
  if (question.type === 'multi_select') {
    return question.next ?? null;
  }

  if (question.type === 'mcq') {
    const selectedOption: MentalFlowOption | undefined = question.options?.find(
      (option) => option.value === answer
    );

    return selectedOption?.next ?? question.next ?? null;
  }

  return question.next ?? null;
}

async function getSessionAnswerValues(
  sessionId: string
): Promise<Record<string, string>> {
  const { data, error } = await withTimeout(
    (async () =>
      supabaseServer
        .from('assessment_answers')
        .select('response_value')
        .eq('assessment_session_id', sessionId))(),
    8000
  );

  if (error) {
    throw new Error(error.message || 'Failed to read saved assessment answers.');
  }

  const values: Record<string, string> = {};

  for (const entry of (data ?? []) as Array<{
    response_value?: { question_key?: string; value?: string };
  }>) {
    const questionKey = entry.response_value?.question_key;
    const value = entry.response_value?.value;

    if (typeof questionKey === 'string' && typeof value === 'string') {
      values[questionKey] = value;
    }
  }

  return values;
}

async function resolveNextQuestionId(params: {
  sessionId: string;
  currentQuestion: MentalFlowQuestion;
  normalizedAnswer: string;
}): Promise<string | null> {
  const { currentQuestion, normalizedAnswer, sessionId } = params;

  if (currentQuestion.id !== 'q4') {
    return getNextQuestionId(currentQuestion, normalizedAnswer);
  }

  const savedAnswers = await getSessionAnswerValues(sessionId);
  const selectedFeelings =
    parseMentalFlowMultiSelectAnswer(savedAnswers.q1 ?? '') ?? [];
  const impactLevel = Number(savedAnswers.q3);
  const safeImpactLevel = Number.isNaN(impactLevel) ? null : impactLevel;

  return shouldUseHigherNeedBranch({
    selectedFeelings,
    impactLevel: safeImpactLevel,
    supportStateValue: normalizedAnswer,
  })
    ? 'q6a'
    : 'q10';
}

export async function POST(
  request: NextRequest
): Promise<NextResponse<FlowNextResponse>> {
  let body: FlowNextRequestBody;

  try {
    body = (await request.json()) as FlowNextRequestBody;
  } catch {
    return NextResponse.json(
      { error: 'Invalid JSON body.' },
      { status: 400 }
    );
  }

  const { session_id, current_question_id, answer } = body;

  if (!isNonEmptyString(session_id)) {
    return NextResponse.json(
      { error: 'session_id is required.' },
      { status: 400 }
    );
  }

  let verifiedSession:
    | Awaited<ReturnType<typeof getAssessmentSession>>
    | null = null;

  try {
    const user = await requireAuthenticatedUserFromRequest(request);
    await requirePatientFeatureAccess({
      userId: user.id,
      feature: 'chat',
    });
    const session = await getAssessmentSession(session_id.trim());

    if (!session) {
      return NextResponse.json(
        { error: 'session_id was not found.' },
        { status: 404 }
      );
    }

    if (session.healie_user_id !== user.id) {
      return NextResponse.json(
        { error: 'You do not have access to this assessment session.' },
        { status: 403 }
      );
    }

    verifiedSession = session;
  } catch (error) {
    console.error('Unexpected error while verifying session:', error);

    if (error instanceof PatientAuthError) {
      return NextResponse.json(
        { error: error.message },
        { status: error.statusCode }
      );
    }

    if (
      error instanceof Error &&
      error.message === 'Supabase request timed out.'
    ) {
      return NextResponse.json(
        { error: 'Timed out while connecting to Supabase.' },
        { status: 504 }
      );
    }

    return NextResponse.json(
      { error: 'Internal server error.' },
      { status: 500 }
    );
  }

  if (current_question_id === undefined || current_question_id === null || current_question_id === '') {
    const firstQuestion = getQuestion(mentalFlow.start);

    if (!firstQuestion) {
      return NextResponse.json(
        { error: 'Flow is not configured correctly.' },
        { status: 500 }
      );
    }

    return NextResponse.json(
      { done: false, question: firstQuestion },
      { status: 200 }
    );
  }

  if (!isNonEmptyString(current_question_id)) {
    return NextResponse.json(
      { error: 'current_question_id must be a string when provided.' },
      { status: 400 }
    );
  }

  if (!isNonEmptyString(answer)) {
    return NextResponse.json(
      { error: 'answer is required when current_question_id is provided.' },
      { status: 400 }
    );
  }

  const currentQuestion = getQuestion(current_question_id.trim());

  if (!currentQuestion) {
    return NextResponse.json(
      { error: 'Question not found in flow.' },
      { status: 404 }
    );
  }

  const normalizedAnswer = answer.trim();
  const answerValidationError = validateAnswer(currentQuestion, normalizedAnswer);

  if (answerValidationError) {
    return NextResponse.json(
      { error: answerValidationError },
      { status: 400 }
    );
  }

  try {
    if (!verifiedSession) {
      return NextResponse.json(
        { error: 'session_id was not found.' },
        { status: 404 }
      );
    }

    const saveError = await saveAnswer({
      sessionId: session_id.trim(),
      questionId: currentQuestion.id,
      answerValue: normalizedAnswer,
      session: verifiedSession,
    });

    if (saveError) {
      console.error('Failed to save flow answer:', saveError);

      return NextResponse.json(
        { error: saveError },
        { status: 500 }
      );
    }

    const nextQuestionId = await resolveNextQuestionId({
      sessionId: verifiedSession.id,
      currentQuestion,
      normalizedAnswer,
    });

    if (!nextQuestionId) {
      await updateAssessmentSessionProgress({
        sessionId: verifiedSession.id,
        status: 'completed',
        currentQuestionId: null,
        completedAt: new Date().toISOString(),
      });

      return NextResponse.json(
        { done: true },
        { status: 200 }
      );
    }

    const nextQuestion = getQuestion(nextQuestionId);

    if (!nextQuestion) {
      console.error('Next question missing from flow:', {
        currentQuestionId: currentQuestion.id,
        nextQuestionId,
      });

      return NextResponse.json(
        { error: 'Flow is not configured correctly.' },
        { status: 500 }
      );
    }

    const nextFlowQuestion = await getFlowQuestionByKey(
      verifiedSession.flow_version_id,
      nextQuestion.id
    );

    if (!nextFlowQuestion?.id) {
      return NextResponse.json(
        { error: `Next flow question "${nextQuestion.id}" was not found in Supabase.` },
        { status: 500 }
      );
    }

    await updateAssessmentSessionProgress({
      sessionId: verifiedSession.id,
      status: 'in_progress',
      currentQuestionId: nextFlowQuestion.id,
      completedAt: null,
    });

    return NextResponse.json(
      { done: false, question: nextQuestion },
      { status: 200 }
    );
  } catch (error) {
    console.error('Unexpected error while advancing flow:', error);

    if (
      error instanceof Error &&
      error.message === 'Supabase request timed out.'
    ) {
      return NextResponse.json(
        { error: 'Timed out while connecting to Supabase.' },
        { status: 504 }
      );
    }

    return NextResponse.json(
      { error: 'Internal server error.' },
      { status: 500 }
    );
  }
}
