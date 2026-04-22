import { NextRequest, NextResponse } from 'next/server';

import { addUserMessageAndRespond, type ChatMessageRecord } from '@/src/features/patient/lib/chatStore';
import {
  PatientAuthError,
  requirePatientFeatureAccess,
  requireAuthenticatedUserFromRequest,
} from '@/src/features/patient/lib/patientAuth';

type SendMessageRequestBody = {
  chat_session_id?: unknown;
  message?: unknown;
};

type SendMessageResponse =
  | {
      message: ChatMessageRecord;
    }
  | {
      error: string;
    };

function isNonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0;
}

export async function POST(
  request: NextRequest
): Promise<NextResponse<SendMessageResponse>> {
  let body: SendMessageRequestBody;

  try {
    body = (await request.json()) as SendMessageRequestBody;
  } catch {
    return NextResponse.json(
      { error: 'Invalid JSON body.' },
      { status: 400 }
    );
  }

  if (!isNonEmptyString(body.chat_session_id)) {
    return NextResponse.json(
      { error: 'chat_session_id is required.' },
      { status: 400 }
    );
  }

  if (!isNonEmptyString(body.message)) {
    return NextResponse.json(
      { error: 'message is required.' },
      { status: 400 }
    );
  }

  try {
    const user = await requireAuthenticatedUserFromRequest(request);
    await requirePatientFeatureAccess({
      userId: user.id,
      feature: 'chat',
    });
    const assistantMessage = await addUserMessageAndRespond({
      chatSessionId: body.chat_session_id.trim(),
      patientUserId: user.id,
      message: body.message.trim(),
    });

    return NextResponse.json(
      { message: assistantMessage },
      { status: 200 }
    );
  } catch (error) {
    console.error('Unexpected error while sending chat message:', error);

    if (
      error instanceof Error &&
      error.message === 'Supabase request timed out.'
    ) {
      return NextResponse.json(
        { error: 'Timed out while saving or loading chat data.' },
        { status: 504 }
      );
    }

    if (
      error instanceof Error &&
      error.message === 'OpenAI request timed out.'
    ) {
      return NextResponse.json(
        { error: 'Timed out while waiting for Saheli.' },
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
