import { NextRequest, NextResponse } from 'next/server';

import {
  createChatSessionFromAssessment,
  getChatMessages,
  getChatSession,
  type ChatMessageRecord,
  type ChatSessionRecord,
} from '@/src/features/patient/lib/chatStore';
import {
  PatientAuthError,
  requirePatientFeatureAccess,
  requireAuthenticatedUserFromRequest,
} from '@/src/features/patient/lib/patientAuth';

type ChatSessionResponse =
  | {
      session: ChatSessionRecord;
      messages: ChatMessageRecord[];
    }
  | {
      error: string;
    };

type CreateChatSessionRequestBody = {
  assessment_session_id?: unknown;
};

function isNonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0;
}

export async function GET(
  request: NextRequest
): Promise<NextResponse<ChatSessionResponse>> {
  const chatSessionId = request.nextUrl.searchParams.get('chat_session_id');

  if (!isNonEmptyString(chatSessionId)) {
    return NextResponse.json(
      { error: 'chat_session_id is required.' },
      { status: 400 }
    );
  }

  try {
    const user = await requireAuthenticatedUserFromRequest(request);
    await requirePatientFeatureAccess({
      userId: user.id,
      feature: 'chat',
    });
    const session = await getChatSession(chatSessionId.trim());

    if (!session) {
      return NextResponse.json(
        { error: 'chat_session_id was not found.' },
        { status: 404 }
      );
    }

    if (session.patient_user_id !== user.id) {
      return NextResponse.json(
        { error: 'You do not have access to this chat session.' },
        { status: 403 }
      );
    }

    const messages = await getChatMessages(session.id);

    return NextResponse.json(
      { session, messages },
      { status: 200 }
    );
  } catch (error) {
    console.error('Unexpected error while loading chat session:', error);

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
      {
        error:
          error instanceof PatientAuthError
            ? error.message
            : error instanceof Error
              ? error.message
              : 'Internal server error.',
      },
      {
        status: error instanceof PatientAuthError ? error.statusCode : 500,
      }
    );
  }
}

export async function POST(
  request: NextRequest
): Promise<NextResponse<ChatSessionResponse>> {
  let body: CreateChatSessionRequestBody;

  try {
    body = (await request.json()) as CreateChatSessionRequestBody;
  } catch {
    return NextResponse.json(
      { error: 'Invalid JSON body.' },
      { status: 400 }
    );
  }

  const assessmentSessionId = body.assessment_session_id;

  if (!isNonEmptyString(assessmentSessionId)) {
    return NextResponse.json(
      { error: 'assessment_session_id is required.' },
      { status: 400 }
    );
  }

  try {
    const user = await requireAuthenticatedUserFromRequest(request);
    await requirePatientFeatureAccess({
      userId: user.id,
      feature: 'chat',
    });
    const result = await createChatSessionFromAssessment(
      assessmentSessionId.trim(),
      user.id
    );

    return NextResponse.json(
      {
        session: result.session,
        messages: [result.initialMessage],
      },
      { status: 201 }
    );
  } catch (error) {
    console.error('Unexpected error while creating chat session:', error);

    if (
      error instanceof Error &&
      error.message === 'Supabase request timed out.'
    ) {
      return NextResponse.json(
        { error: 'Timed out while preparing the Saheli chat.' },
        { status: 504 }
      );
    }

    if (
      error instanceof Error &&
      error.message === 'Missing env var: OPENAI_API_KEY'
    ) {
      return NextResponse.json(
        { error: 'OpenAI API key is not configured.' },
        { status: 500 }
      );
    }

    return NextResponse.json(
      {
        error:
          error instanceof PatientAuthError
            ? error.message
            : error instanceof Error
              ? error.message
              : 'Internal server error.',
      },
      {
        status: error instanceof PatientAuthError ? error.statusCode : 500,
      }
    );
  }
}
