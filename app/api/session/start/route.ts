import { NextResponse } from 'next/server';

import { supabaseServer } from '@/lib/supabase-server';
import {
  getFirstFlowQuestion,
  getPublishedMentalFlowVersionId,
  resolvePatientUserId,
} from '@/src/lib/assessmentFlow';

type StartSessionResponse =
  | { session_id: string }
  | { error: string };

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

async function createSession(): Promise<NextResponse<StartSessionResponse>> {
  try {
    const flowVersionId = await getPublishedMentalFlowVersionId();
    const firstQuestion = await getFirstFlowQuestion(flowVersionId);
    const patientUserId = await resolvePatientUserId();

    if (!firstQuestion?.id) {
      return NextResponse.json(
        { error: 'No first question was found for the published flow.' },
        { status: 500 }
      );
    }

    const { data, error } = await withTimeout(
      (async () =>
        supabaseServer
          .from('assessment_sessions')
          .insert({
            patient_user_id: patientUserId,
            flow_version_id: flowVersionId,
            status: 'in_progress',
            current_question_id: firstQuestion.id,
            started_at: new Date().toISOString(),
            last_activity_at: new Date().toISOString(),
          })
          .select('id')
          .single())(),
      8000
    );

    if (error) {
      console.error('Failed to create session:', error);

      return NextResponse.json(
        { error: error.message || 'Failed to start session.' },
        { status: 500 }
      );
    }

    if (!data?.id) {
      console.error('Session insert succeeded but no session id was returned.');

      return NextResponse.json(
        { error: 'Failed to start session.' },
        { status: 500 }
      );
    }

    return NextResponse.json(
      { session_id: data.id },
      { status: 201 }
    );
  } catch (error) {
    console.error('Unexpected error while starting session:', error);

    if (error instanceof Error) {
      if (error.message === 'Supabase request timed out.') {
        return NextResponse.json(
          { error: 'Timed out while connecting to Supabase.' },
          { status: 504 }
        );
      }

      if (error.message.includes('No patient profile found.')) {
        return NextResponse.json(
          { error: error.message },
          { status: 500 }
        );
      }

      if (
        error.message.includes('Flow definition') ||
        error.message.includes('published flow version') ||
        error.message.includes('first flow question')
      ) {
        return NextResponse.json(
          { error: error.message },
          { status: 500 }
        );
      }

      return NextResponse.json(
        { error: error.message || 'Internal server error.' },
        { status: 500 }
      );
    }

    return NextResponse.json(
      { error: 'Internal server error.' },
      { status: 500 }
    );
  }
}

export async function GET(): Promise<NextResponse<StartSessionResponse>> {
  return NextResponse.json(
    { error: 'Use POST to create a session.' },
    { status: 405 }
  );
}

export async function POST(): Promise<NextResponse<StartSessionResponse>> {
  return createSession();
}
