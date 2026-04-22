import { NextRequest, NextResponse } from 'next/server';

import {
  mentalFlow,
  type MentalFlowOption,
  type MentalFlowQuestion,
} from '@/src/features/patient/lib/mentalFlow';
import {
  getAssessmentSession,
  getFlowQuestionByKey,
  updateAssessmentSessionProgress,
} from '@/src/features/patient/lib/assessmentFlow';
import {
  PatientAuthError,
  requirePatientFeatureAccess,
  requireAuthenticatedUserFromRequest,
} from '@/src/features/patient/lib/patientAuth';
import { saveAnswer } from '@/src/features/patient/lib/saveAnswer';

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
  if (question.type === 'mcq') {
    const selectedOption: MentalFlowOption | undefined = question.options?.find(
      (option) => option.value === answer
    );

    return selectedOption?.next ?? question.next ?? null;
  }

  return question.next ?? null;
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

    if (session.patient_user_id !== user.id) {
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

    const nextQuestionId = getNextQuestionId(currentQuestion, normalizedAnswer);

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
