import { NextRequest, NextResponse } from 'next/server';

import {
  getAssessmentSession,
  getFlowQuestionById,
} from '@/src/features/patient/lib/assessmentFlow';
import { mentalFlow, type MentalFlowQuestion } from '@/src/features/patient/lib/mentalFlow';
import {
  PatientAuthError,
  requirePatientFeatureAccess,
  requireAuthenticatedUserFromRequest,
} from '@/src/features/patient/lib/patientAuth';

type SessionDetailResponse =
  | {
      session: {
        id: string;
        status: string;
        started_at: string | null;
        last_activity_at: string | null;
        completed_at: string | null;
      };
      done: boolean;
      question: MentalFlowQuestion | null;
    }
  | { error: string };

export async function GET(
  request: NextRequest
): Promise<NextResponse<SessionDetailResponse>> {
  const sessionId = request.nextUrl.searchParams.get('session_id');

  if (!sessionId?.trim()) {
    return NextResponse.json(
      { error: 'session_id is required.' },
      { status: 400 }
    );
  }

  try {
    const user = await requireAuthenticatedUserFromRequest(request);
    await requirePatientFeatureAccess({
      userId: user.id,
      feature: 'chat',
    });
    const session = await getAssessmentSession(sessionId.trim());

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

    if ((session.status ?? 'in_progress') === 'completed' || !session.current_question_id) {
      return NextResponse.json(
        {
          session: {
            id: session.id,
            status: session.status ?? 'completed',
            started_at: session.started_at ?? null,
            last_activity_at: session.last_activity_at ?? null,
            completed_at: session.completed_at ?? null,
          },
          done: true,
          question: null,
        },
        { status: 200 }
      );
    }

    const flowQuestionRecord = await getFlowQuestionById(session.current_question_id);

    if (!flowQuestionRecord) {
      return NextResponse.json(
        { error: 'The current question for this session could not be found.' },
        { status: 404 }
      );
    }

    const question = mentalFlow.questions[flowQuestionRecord.question_key] ?? null;

    if (!question) {
      return NextResponse.json(
        { error: 'The current question is missing from the app flow definition.' },
        { status: 500 }
      );
    }

    return NextResponse.json(
      {
        session: {
          id: session.id,
          status: session.status ?? 'in_progress',
          started_at: session.started_at ?? null,
          last_activity_at: session.last_activity_at ?? null,
          completed_at: session.completed_at ?? null,
        },
        done: false,
        question,
      },
      { status: 200 }
    );
  } catch (error) {
    console.error('Unexpected error while loading session detail:', error);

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
        { error: 'Timed out while loading your assessment session.' },
        { status: 504 }
      );
    }

    return NextResponse.json(
      {
        error: error instanceof Error ? error.message : 'Internal server error.',
      },
      { status: 500 }
    );
  }
}
