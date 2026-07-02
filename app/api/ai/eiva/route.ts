import { NextRequest, NextResponse } from "next/server";
import OpenAI from "openai";

import { supabaseServer } from "@/lib/supabase-server";
import { withTimeout } from "@/lib/withTimeout";
import { getAssessmentSession } from "@/src/features/healie/lib/assessmentFlow";
import { getEivaModelName } from "@/src/features/healie/lib/eiva";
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

type EivaRequestBody = {
  session_id?: unknown;
};

type StoredAnswer = {
  response_value: {
    question_key?: string;
    input_type?: string;
    value?: string;
    label?: string | null;
  };
  answered_at: string;
};

type EivaResponse = { message: string } | { error: string };

let openaiSingleton: OpenAI | null = null;

function isNonEmptyString(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

async function fetchSessionAnswers(sessionId: string): Promise<StoredAnswer[]> {
  const { data, error } = await withTimeout(
    (async () =>
      supabaseServer
        .from("assessment_answers")
        .select("response_value, answered_at")
        .eq("assessment_session_id", sessionId)
        .order("answered_at", { ascending: true }))(),
    8000,
  );

  if (error) {
    throw new Error(error.message || "Failed to fetch answers.");
  }

  return (data ?? []) as StoredAnswer[];
}

function buildReadableContext(answers: StoredAnswer[]): string {
  const summaryFragments = answers
    .map((entry) => {
      const responseValue = entry.response_value ?? {};
      const questionKey = responseValue.question_key;
      const readableAnswer =
        responseValue.label ?? responseValue.value ?? "No answer provided";

      if (!questionKey) {
        return null;
      }

      return `${questionKey}: ${readableAnswer}.`;
    })
    .filter((entry): entry is string => Boolean(entry));

  if (summaryFragments.length === 0) {
    return "The user has started a session, but no mental health answers are available yet.";
  }

  return summaryFragments.join(" ");
}

async function generateEivaMessage(context: string): Promise<string> {
  const apiKey = process.env.OPENAI_API_KEY;

  if (!apiKey) {
    throw new Error("Missing env var: OPENAI_API_KEY");
  }

  if (!openaiSingleton) {
    openaiSingleton = new OpenAI({ apiKey });
  }

  const openai = openaiSingleton;

  const response = await withTimeout(
    openai.responses.create({
      model: getEivaModelName(),
      instructions: `You are Eiva, a compassionate and empathetic mental health assistant designed for women.

Your tone must be:

* Calm
* Supportive
* Non-judgmental
* Safe

Rules:

* Do NOT diagnose medical conditions
* Do NOT sound robotic
* Speak like a caring human
* Validate feelings first
* Then gently suggest small helpful steps
* If signs of distress are serious, suggest talking to a professional

Keep response structured:

1. Emotional validation
2. Gentle insight
3. Small actionable suggestions
4. Optional encouragement to seek help`,
      input: `Session reflection summary:\n${context}`,
    }),
    20000,
  );

  const message = response.output_text?.trim();

  if (!message) {
    throw new Error("OpenAI returned an empty response.");
  }

  return message;
}

export async function POST(
  request: NextRequest,
): Promise<NextResponse<EivaResponse>> {
  let body: EivaRequestBody;

  try {
    enforceRequestBodyLimit(request, 16_384);
    body = (await request.json()) as EivaRequestBody;
  } catch (error) {
    if (error instanceof RangeError) {
      return NextResponse.json({ error: error.message }, { status: 413 });
    }

    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const { session_id } = body;

  if (!isNonEmptyString(session_id)) {
    return NextResponse.json(
      { error: "session_id is required." },
      { status: 400 },
    );
  }

  const sessionId = session_id.trim();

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
    const session = await getAssessmentSession(sessionId);

    if (!session) {
      return NextResponse.json(
        { error: "session_id was not found." },
        { status: 404 },
      );
    }

    if (session.healie_user_id !== user.id) {
      return NextResponse.json(
        { error: "You do not have access to this assessment session." },
        { status: 403 },
      );
    }

    const answers = await fetchSessionAnswers(sessionId);

    if (answers.length === 0) {
      return NextResponse.json(
        { error: "No answers found for this session." },
        { status: 404 },
      );
    }

    const readableContext = buildReadableContext(answers);
    const message = await generateEivaMessage(readableContext);

    return NextResponse.json({ message }, { status: 200 });
  } catch (error) {
    console.error("Unexpected error while generating Eiva response:", error);
    const rateLimitResponse = rateLimitErrorResponse(error);

    if (rateLimitResponse) {
      return rateLimitResponse as NextResponse<EivaResponse>;
    }

    if (error instanceof HealieAuthError) {
      return NextResponse.json(
        { error: error.message },
        { status: error.statusCode },
      );
    }

    if (error instanceof Error) {
      if (error.message === "Supabase request timed out.") {
        return NextResponse.json(
          { error: "Timed out while processing the Eiva response." },
          { status: 504 },
        );
      }

      if (error.message === "Missing env var: OPENAI_API_KEY") {
        return NextResponse.json(
          { error: "OpenAI API key is not configured." },
          { status: 500 },
        );
      }
    }

    return NextResponse.json(
      { error: "Internal server error." },
      { status: 500 },
    );
  }
}
