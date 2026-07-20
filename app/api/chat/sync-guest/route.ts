import { NextRequest, NextResponse } from "next/server";
import { supabaseServer } from "@/lib/supabase-server";
import { withTimeout } from "@/lib/withTimeout";

import {
  mentalFlow,
  parseMentalFlowMultiSelectAnswer,
} from "@/src/features/healie/lib/mentalFlow";
import {
  getPublishedMentalFlowVersionId,
} from "@/src/features/healie/lib/assessmentFlow";
import {
  requireAuthenticatedUserFromRequest,
} from "@/src/features/healie/lib/healieAuth";
import { saveAnswer } from "@/src/features/healie/lib/saveAnswer";
import { buildAssessmentSummary } from "@/src/shared/lib/assessmentSummary";
import {
  EIVA_GUEST_COOKIE_NAME,
  mergeGuestEivaUsage,
} from "@/src/features/healie/lib/eivaEntitlements";

type SyncGuestRequestBody = {
  answers?: unknown;
  messages?: unknown;
};

export async function POST(
  request: NextRequest,
): Promise<NextResponse<{ chat_session_id?: string; error?: string }>> {
  let body: SyncGuestRequestBody;

  try {
    body = (await request.json()) as SyncGuestRequestBody;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const { answers, messages } = body;

  if (!answers || typeof answers !== "object") {
    return NextResponse.json(
      { error: "answers object is required." },
      { status: 400 },
    );
  }

  if (!Array.isArray(messages)) {
    return NextResponse.json(
      { error: "messages array is required." },
      { status: 400 },
    );
  }

  try {
    const user = await requireAuthenticatedUserFromRequest(request);
    await mergeGuestEivaUsage({
      userId: user.id,
      guestToken: request.cookies.get(EIVA_GUEST_COOKIE_NAME)?.value,
    });
    const flowVersionId = await getPublishedMentalFlowVersionId();

    // 1. Format answers to AssessmentAnswerRecord structure for summary generation
    const typedAnswers = answers as Record<string, string>;
    const answersList = Object.entries(typedAnswers).map(([key, val]) => {
      const question = mentalFlow.questions[key];
      let label = val;
      if (question) {
        if (question.type === "mcq" && question.options) {
          label = question.options.find((opt) => opt.value === val)?.label || val;
        } else if (question.type === "multi_select" && question.options) {
          try {
            const parsed = parseMentalFlowMultiSelectAnswer(val);
            if (parsed) {
              label = parsed
                .map((v) => question.options?.find((opt) => opt.value === v)?.label || v)
                .join(" • ");
            }
          } catch (e) {
            console.error(e);
          }
        }
      }
      return {
        response_value: {
          question_key: key,
          value: val,
          label: label,
          input_type: question?.type,
        },
        answered_at: new Date().toISOString(),
      };
    });

    const assessmentSummary = buildAssessmentSummary(answersList);

    // 2. Create the completed assessment session
    const { data: assessmentSession, error: assSessionError } = await withTimeout(
      (async () =>
        supabaseServer
          .from("assessment_sessions")
          .insert({
            healie_user_id: user.id,
            flow_version_id: flowVersionId,
            status: "completed",
            current_question_id: null,
            started_at: new Date().toISOString(),
            last_activity_at: new Date().toISOString(),
            completed_at: new Date().toISOString(),
          })
          .select("id")
          .single())(),
      8000,
    );

    if (assSessionError || !assessmentSession) {
      throw new Error(
        assSessionError?.message || "Failed to create assessment session during sync."
      );
    }

    // 3. Save answers through the canonical flow-question mapping so each
    // assessment_answers row receives its required question_id.
    const answerSaveErrors = await Promise.all(
      Object.entries(typedAnswers).map(([questionId, answerValue]) =>
        saveAnswer({
          sessionId: assessmentSession.id,
          questionId,
          answerValue,
          session: {
            id: assessmentSession.id,
            flow_version_id: flowVersionId,
            status: "completed",
            current_question_id: null,
            healie_user_id: user.id,
          },
        }),
      ),
    );
    const answerSaveError = answerSaveErrors.find(
      (errorMessage): errorMessage is string => Boolean(errorMessage),
    );

    if (answerSaveError) {
      throw new Error(answerSaveError);
    }

    // 4. Create chat session
    const { data: chatSession, error: chatSessionError } = await withTimeout(
      (async () =>
        supabaseServer
          .from("ai_chat_sessions")
          .insert({
            healie_user_id: user.id,
            status: "active",
            title: "EIVA support chat (guest synced)",
            context_summary: assessmentSummary,
            last_message_at: new Date().toISOString(),
          })
          .select("id")
          .single())(),
      8000,
    );

    if (chatSessionError || !chatSession) {
      throw new Error(
        chatSessionError?.message || "Failed to create chat session during sync."
      );
    }

    // 5. Insert historical guest messages
    // We space out timestamps slightly to ensure Supabase orders them correctly by created_at.
    const nowTime = Date.now();
    const messagesInsertPayload = messages.map((msg, index) => {
      const isAssistant = msg.sender_role === "assistant";
      return {
        chat_session_id: chatSession.id,
        sender_role: msg.sender_role === "healie" ? "patient" : msg.sender_role,
        sender_user_id: isAssistant ? null : user.id,
        content: msg.content,
        content_json: msg.content_json ?? {},
        risk_level: msg.risk_level,
        escalation_recommended: msg.escalation_recommended ?? false,
        created_at: new Date(nowTime - (messages.length - index) * 1000).toISOString(),
      };
    });

    const { error: messagesError } = await withTimeout(
      (async () =>
        supabaseServer
          .from("ai_chat_messages")
          .insert(messagesInsertPayload))(),
      8000,
    );

    if (messagesError) {
      throw new Error(
        messagesError.message || "Failed to save message history during sync."
      );
    }

    return NextResponse.json({ chat_session_id: chatSession.id }, { status: 200 });
  } catch (error) {
    console.error("Unexpected error during guest chat sync:", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Internal server error." },
      { status: 500 },
    );
  }
}
