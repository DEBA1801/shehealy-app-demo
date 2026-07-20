import { NextRequest, NextResponse } from "next/server";

import {
  addUserMessageAndRespond,
  type ChatMessageRecord,
} from "@/src/features/healie/lib/chatStore";
import {
  HealieAuthError,
  requireHealieFeatureAccess,
  requireAuthenticatedUserFromRequest,
} from "@/src/features/healie/lib/healieAuth";
import { RATE_LIMIT_POLICIES } from "@/src/shared/lib/rateLimit";
import {
  enforceRateLimit,
  enforceRequestBodyLimit,
  rateLimitErrorResponse,
} from "@/src/shared/lib/rateLimitServer";
import {
  consumeEivaQuestion,
  isEivaSubscriptionRequired,
  type EivaEntitlement,
} from "@/src/features/healie/lib/eivaEntitlements";

type SendMessageRequestBody = {
  chat_session_id?: unknown;
  message?: unknown;
};

type SendMessageResponse =
  | {
      message: ChatMessageRecord;
      entitlement: EivaEntitlement;
    }
  | {
      error: string;
    };

function isNonEmptyString(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

export async function POST(
  request: NextRequest,
): Promise<NextResponse<SendMessageResponse>> {
  let body: SendMessageRequestBody;

  try {
    enforceRequestBodyLimit(request, 16_384);
    body = (await request.json()) as SendMessageRequestBody;
  } catch (error) {
    if (error instanceof RangeError) {
      return NextResponse.json({ error: error.message }, { status: 413 });
    }

    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  if (!isNonEmptyString(body.chat_session_id)) {
    return NextResponse.json(
      { error: "chat_session_id is required." },
      { status: 400 },
    );
  }

  if (!isNonEmptyString(body.message)) {
    return NextResponse.json(
      { error: "message is required." },
      { status: 400 },
    );
  }

  if (body.message.length > 2_000) {
    return NextResponse.json(
      { error: "message must be 2000 characters or fewer." },
      { status: 400 },
    );
  }

  try {
    const user = await requireAuthenticatedUserFromRequest(request);
    await enforceRateLimit({
      routeKey: "ai:authenticated:user",
      identifier: user.id,
      policy: RATE_LIMIT_POLICIES.authenticatedAiUser,
    });
    await requireHealieFeatureAccess({
      userId: user.id,
      feature: "chat",
    });
    const entitlement = await consumeEivaQuestion({ userId: user.id });

    if (isEivaSubscriptionRequired(entitlement)) {
      return NextResponse.json(
        {
          error: "EIVA_SUBSCRIPTION_REQUIRED",
          entitlement,
        },
        { status: 402 },
      );
    }

    const assistantMessage = await addUserMessageAndRespond({
      chatSessionId: body.chat_session_id.trim(),
      healieUserId: user.id,
      message: body.message.trim(),
    });

    return NextResponse.json(
      { message: assistantMessage, entitlement },
      { status: 200 },
    );
  } catch (error) {
    console.error("Unexpected error while sending chat message:", error);
    const rateLimitResponse = rateLimitErrorResponse(error);

    if (rateLimitResponse) {
      return rateLimitResponse as NextResponse<SendMessageResponse>;
    }

    if (
      error instanceof Error &&
      error.message === "Supabase request timed out."
    ) {
      return NextResponse.json(
        { error: "Timed out while saving or loading chat data." },
        { status: 504 },
      );
    }

    if (
      error instanceof Error &&
      error.message === "OpenAI request timed out."
    ) {
      return NextResponse.json(
        { error: "Timed out while waiting for Eiva." },
        { status: 504 },
      );
    }

    if (
      error instanceof Error &&
      error.message === "Missing env var: OPENAI_API_KEY"
    ) {
      return NextResponse.json(
        { error: "OpenAI API key is not configured." },
        { status: 500 },
      );
    }

    return NextResponse.json(
      {
        error:
          error instanceof HealieAuthError
            ? error.message
            : error instanceof Error
              ? error.message
              : "Internal server error.",
      },
      {
        status: error instanceof HealieAuthError ? error.statusCode : 500,
      },
    );
  }
}
