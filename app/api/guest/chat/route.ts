import { NextRequest, NextResponse } from "next/server";

import {
  generateEivaAssessmentWelcome,
  generateEivaChatReply,
  applyEivaSafetyOverrides,
  buildEivaFallbackChatReply,
  type EivaChatResult,
} from "@/src/features/healie/lib/eiva";
import { RATE_LIMIT_POLICIES } from "@/src/shared/lib/rateLimit";
import {
  enforceRateLimit,
  enforceRequestBodyLimit,
  getRequestIp,
  rateLimitErrorResponse,
} from "@/src/shared/lib/rateLimitServer";
import {
  attachGuestTokenCookie,
  consumeEivaQuestion,
  getEivaEntitlement,
  getOrCreateGuestToken,
  isEivaSubscriptionRequired,
} from "@/src/features/healie/lib/eivaEntitlements";

type GuestChatRequestBody = {
  assessmentSummary?: unknown;
  chatHistory?: unknown;
  conversationMemory?: unknown;
};

function isNonEmptyString(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

function isValidChatHistory(value: unknown): value is Array<{ role: "user" | "assistant"; content: string }> {
  if (!Array.isArray(value)) {
    return false;
  }

  return value.every(
    (item) =>
      item &&
      typeof item === "object" &&
      (item.role === "user" || item.role === "assistant") &&
      typeof item.content === "string",
  );
}

export async function POST(
  request: NextRequest,
): Promise<NextResponse> {
  let body: GuestChatRequestBody;

  try {
    enforceRequestBodyLimit(request, 32_768);
    body = (await request.json()) as GuestChatRequestBody;
  } catch (error) {
    if (error instanceof RangeError) {
      return NextResponse.json({ error: error.message }, { status: 413 });
    }

    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const { assessmentSummary, chatHistory, conversationMemory } = body;

  if (!isNonEmptyString(assessmentSummary)) {
    return NextResponse.json(
      { error: "assessmentSummary is required." },
      { status: 400 },
    );
  }

  if (chatHistory !== undefined && !isValidChatHistory(chatHistory)) {
    return NextResponse.json(
      { error: "chatHistory must be a valid array of role/content messages." },
      { status: 400 },
    );
  }

  if (
    conversationMemory !== undefined &&
    typeof conversationMemory !== "string"
  ) {
    return NextResponse.json(
      { error: "conversationMemory must be a string." },
      { status: 400 },
    );
  }

  if (assessmentSummary.length > 6_000) {
    return NextResponse.json(
      { error: "assessmentSummary is too long." },
      { status: 400 },
    );
  }

  if (
    typeof conversationMemory === "string" &&
    conversationMemory.length > 3_000
  ) {
    return NextResponse.json(
      { error: "conversationMemory exceeds the supported size." },
      { status: 400 },
    );
  }

  if (
    chatHistory &&
    (chatHistory.length > 20 ||
      chatHistory.some((entry) => entry.content.length > 2_000))
  ) {
    return NextResponse.json(
      { error: "chatHistory exceeds the supported size." },
      { status: 400 },
    );
  }

  try {
    await enforceRateLimit({
      routeKey: "ai:guest:ip",
      identifier: getRequestIp(request),
      policy: RATE_LIMIT_POLICIES.guestAiIp,
    });
    const guest = getOrCreateGuestToken(request);
    const entitlement =
      !chatHistory || chatHistory.length === 0
        ? await getEivaEntitlement({ guestToken: guest.token })
        : await consumeEivaQuestion({ guestToken: guest.token });

    if (isEivaSubscriptionRequired(entitlement)) {
      const response = NextResponse.json(
        {
          error: "EIVA_SUBSCRIPTION_REQUIRED",
          entitlement,
        },
        { status: 402 },
      );
      attachGuestTokenCookie(response, guest.token);
      return response;
    }

    let result: EivaChatResult;

    if (!chatHistory || chatHistory.length === 0) {
      // Generate initial welcome message
      result = await generateEivaAssessmentWelcome(assessmentSummary.trim());
    } else {
      // Generate subsequent chat reply
      const formattedHistory = chatHistory.map((msg) => ({
        role: msg.role,
        content: msg.content.trim(),
      }));

      const latestUserMessage = formattedHistory[formattedHistory.length - 1]?.content ?? "";

      try {
        result = await generateEivaChatReply({
          assessmentSummary: assessmentSummary.trim(),
          chatHistory: formattedHistory,
          conversationMemory:
            typeof conversationMemory === "string"
              ? conversationMemory.trim()
              : undefined,
        });
      } catch (error) {
        console.error("Falling back to default guest EIVA chat reply:", error);
        result = applyEivaSafetyOverrides(
          buildEivaFallbackChatReply({
            latestUserMessage,
            chatHistory: formattedHistory,
          }),
          latestUserMessage,
        );
      }
    }

    const response = NextResponse.json(
      {
        message: result.message,
        result,
        entitlement,
      },
      { status: 200 },
    );
    attachGuestTokenCookie(response, guest.token);
    return response;
  } catch (error) {
    console.error("Unexpected error in guest chat endpoint:", error);
    const rateLimitResponse = rateLimitErrorResponse(error);

    if (rateLimitResponse) {
      return rateLimitResponse;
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
      { error: error instanceof Error ? error.message : "Internal server error." },
      { status: 500 },
    );
  }
}
