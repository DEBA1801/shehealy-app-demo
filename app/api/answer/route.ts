import { NextRequest, NextResponse } from 'next/server';

import { getAssessmentSession } from '@/src/features/patient/lib/assessmentFlow';
import { mentalFlow } from '@/src/features/patient/lib/mentalFlow';
import {
  PatientAuthError,
  requireAuthenticatedUserFromRequest,
} from '@/src/features/patient/lib/patientAuth';
import { saveAnswer } from '@/src/features/patient/lib/saveAnswer';
import { sessionExists } from '@/src/features/patient/lib/sessionExists';

type AnswerRequestBody = {
  session_id?: unknown;
  question_id?: unknown;
  answer?: unknown;
};

type AnswerResponse =
  | { success: true }
  | { error: string };

function isNonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0;
}

export async function POST(
  request: NextRequest
): Promise<NextResponse<AnswerResponse>> {
  let body: AnswerRequestBody;

  try {
    body = (await request.json()) as AnswerRequestBody;
  } catch {
    return NextResponse.json(
      { error: 'Invalid JSON body.' },
      { status: 400 }
    );
  }

  const { session_id, question_id, answer } = body;

  if (!isNonEmptyString(session_id)) {
    return NextResponse.json(
      { error: 'session_id is required.' },
      { status: 400 }
    );
  }

  if (!isNonEmptyString(question_id)) {
    return NextResponse.json(
      { error: 'question_id is required.' },
      { status: 400 }
    );
  }

  if (!isNonEmptyString(answer)) {
    return NextResponse.json(
      { error: 'answer is required.' },
      { status: 400 }
    );
  }

  if (!mentalFlow.questions[question_id.trim()]) {
    return NextResponse.json(
      { error: 'question_id is not part of the configured flow.' },
      { status: 400 }
    );
  }

  try {
    const user = await requireAuthenticatedUserFromRequest(request);
    const hasSession = await sessionExists(session_id.trim());

    if (!hasSession) {
      return NextResponse.json(
        { error: 'session_id was not found.' },
        { status: 404 }
      );
    }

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

    const saveError = await saveAnswer({
      sessionId: session_id.trim(),
      questionId: question_id.trim(),
      answerValue: answer.trim(),
    });

    if (saveError) {
      console.error('Failed to save answer:', saveError);

      return NextResponse.json(
        { error: saveError },
        { status: 500 }
      );
    }

    return NextResponse.json(
      { success: true },
      { status: 201 }
    );
  } catch (error) {
    console.error('Unexpected error while saving answer:', error);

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
}
