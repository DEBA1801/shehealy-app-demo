import { supabaseServer } from "@/lib/supabase-server";
import { withTimeout } from "@/lib/withTimeout";
import { getAssessmentSession } from "@/src/features/healie/lib/assessmentFlow";
import {
  buildAssessmentSummary,
  fetchAssessmentAnswers,
} from "@/src/shared/lib/assessmentSummary";
import {
  applyEivaSafetyOverrides,
  type EivaChatResult,
  generateEivaAssessmentWelcome,
  generateEivaChatReply,
} from "./eiva";

export type ChatSenderRole = "assistant" | "healie";

/**
 * The database enum `message_sender_role` still uses `"patient"` for the
 * healie user role.  These helpers translate at the boundary so that all
 * application code can use the canonical `"healie"` value.
 */
function toDbSenderRole(role: ChatSenderRole): string {
  return role === "healie" ? "patient" : role;
}

function fromDbSenderRole(role: string): ChatSenderRole {
  return role === "patient" ? "healie" : (role as ChatSenderRole);
}

function normalizeMessageRows<T extends { sender_role: string }>(rows: T[]): (T & { sender_role: ChatSenderRole })[] {
  return rows.map((row) => ({ ...row, sender_role: fromDbSenderRole(row.sender_role) }));
}

export type ChatSessionRecord = {
  id: string;
  healie_user_id: string;
  title: string | null;
  context_summary: string | null;
  status: string | null;
  created_at: string;
  last_message_at: string | null;
};

export type ChatMessageRecord = {
  id: string;
  sender_role: ChatSenderRole;
  content: string;
  created_at: string;
  risk_level: string | null;
  escalation_recommended: boolean | null;
  content_json: {
    severity?: string;
    recommend_healer?: boolean;
    recommend_self_help?: boolean;
  } | null;
};

function getFallbackWelcome(assessmentSummary: string): EivaChatResult {
  return {
    message:
      `Thank you for completing the check-in. I am here with you now. ` +
      `From what you shared, it sounds like there is a lot weighing on you right now. ` +
      `We can take this one step at a time, and I can help you think through what feels heaviest first.\n\n` +
      `${assessmentSummary}\n\n` +
      `If you want, start by telling me what feels hardest today. If things feel too heavy to manage alone, I can also guide you toward support through a SheHealy healer or another trusted mental health professional in India.`,
    severity: "medium",
    recommend_healer: false,
    recommend_self_help: true,
  };
}

function getFallbackChatReply(userMessage: string): EivaChatResult {
  return {
    message:
      `I am here with you. What you shared matters, and we can take it one small step at a time.\n\n` +
      `From your last message, it sounds like this may feel: "${userMessage}".\n\n` +
      `If it helps, tell me whether this feels most like stress, sadness, overwhelm, or confusion right now, and we can work through that together. If you need more support, I can also nudge you toward a SheHealy healer or another trusted mental health professional in India.`,
    severity: "medium",
    recommend_healer: false,
    recommend_self_help: true,
  };
}

function mapRiskLevel(severity: EivaChatResult["severity"]): string {
  return severity;
}

async function updateChatSessionActivity(chatSessionId: string): Promise<void> {
  const { error } = await withTimeout(
    (async () =>
      supabaseServer
        .from("ai_chat_sessions")
        .update({
          status: "active",
          last_message_at: new Date().toISOString(),
        })
        .eq("id", chatSessionId))(),
    8000,
  );

  if (error) {
    throw new Error(error.message || "Failed to update the chat session.");
  }
}

async function insertAssistantMessage(params: {
  chatSessionId: string;
  result: EivaChatResult;
}): Promise<ChatMessageRecord> {
  const { data, error } = await withTimeout(
    (async () =>
      supabaseServer
        .from("ai_chat_messages")
        .insert({
          chat_session_id: params.chatSessionId,
          sender_role: "assistant",
          sender_user_id: null,
          content: params.result.message,
          content_json: {
            severity: params.result.severity,
            recommend_healer: params.result.recommend_healer,
            recommend_self_help: params.result.recommend_self_help,
          },
          model_name: "gpt-5.2",
          risk_level: mapRiskLevel(params.result.severity),
          escalation_recommended: params.result.recommend_healer,
        })
        .select(
          "id, sender_role, content, created_at, risk_level, escalation_recommended, content_json",
        )
        .single<ChatMessageRecord>())(),
    8000,
  );

  if (error) {
    throw new Error(error.message || "Failed to save the assistant message.");
  }

  await updateChatSessionActivity(params.chatSessionId);

  return data;
}

async function updateAssistantMessage(params: {
  messageId: string;
  result: EivaChatResult;
}): Promise<ChatMessageRecord> {
  const { data, error } = await withTimeout(
    (async () =>
      supabaseServer
        .from("ai_chat_messages")
        .update({
          content: params.result.message,
          content_json: {
            severity: params.result.severity,
            recommend_healer: params.result.recommend_healer,
            recommend_self_help: params.result.recommend_self_help,
          },
          model_name: "gpt-5.2",
          risk_level: mapRiskLevel(params.result.severity),
          escalation_recommended: params.result.recommend_healer,
        })
        .eq("id", params.messageId)
        .select(
          "id, sender_role, content, created_at, risk_level, escalation_recommended, content_json",
        )
        .single<ChatMessageRecord>())(),
    8000,
  );

  if (error) {
    throw new Error(error.message || "Failed to update the assistant message.");
  }

  return data;
}

export async function getChatSession(
  chatSessionId: string,
): Promise<ChatSessionRecord | null> {
  const { data, error } = await withTimeout(
    (async () =>
      supabaseServer
        .from("ai_chat_sessions")
        .select(
          "id, healie_user_id, title, context_summary, status, created_at, last_message_at",
        )
        .eq("id", chatSessionId)
        .maybeSingle<ChatSessionRecord>())(),
    8000,
  );

  if (error) {
    throw new Error(error.message || "Failed to fetch the chat session.");
  }

  return data ?? null;
}

export async function getChatMessages(
  chatSessionId: string,
): Promise<ChatMessageRecord[]> {
  const { data, error } = await withTimeout(
    (async () =>
      supabaseServer
        .from("ai_chat_messages")
        .select(
          "id, sender_role, content, created_at, risk_level, escalation_recommended, content_json",
        )
        .eq("chat_session_id", chatSessionId)
        .order("created_at", { ascending: true }))(),
    8000,
  );

  if (error) {
    throw new Error(error.message || "Failed to fetch chat messages.");
  }

  return normalizeMessageRows((data ?? []) as ChatMessageRecord[]);
}

async function getRecentChatMessages(
  chatSessionId: string,
  limit = 30,
): Promise<ChatMessageRecord[]> {
  const { data, error } = await withTimeout(
    (async () =>
      supabaseServer
        .from("ai_chat_messages")
        .select(
          "id, sender_role, content, created_at, risk_level, escalation_recommended, content_json",
        )
        .eq("chat_session_id", chatSessionId)
        .order("created_at", { ascending: false })
        .limit(limit))(),
    8000,
  );

  if (error) {
    throw new Error(error.message || "Failed to fetch recent chat messages.");
  }

  return normalizeMessageRows(((data ?? []) as ChatMessageRecord[]).reverse());
}

export async function createChatSessionFromAssessment(
  assessmentSessionId: string,
  healieUserId: string,
): Promise<{
  session: ChatSessionRecord;
  initialMessage: ChatMessageRecord;
}> {
  const assessmentSession = await getAssessmentSession(assessmentSessionId);

  if (!assessmentSession) {
    throw new Error("assessment_session_id was not found.");
  }

  if (assessmentSession.healie_user_id !== healieUserId) {
    throw new Error("You do not have access to this assessment session.");
  }

  const answers = await fetchAssessmentAnswers(assessmentSessionId);
  const assessmentSummary = buildAssessmentSummary(answers);

  const { data: chatSession, error: chatSessionError } = await withTimeout(
    (async () =>
      supabaseServer
        .from("ai_chat_sessions")
        .insert({
          healie_user_id: healieUserId,
          journey_id: assessmentSession.journey_id ?? null,
          status: "active",
          title: "EIVA support chat",
          context_summary: assessmentSummary,
          last_message_at: new Date().toISOString(),
        })
        .select(
          "id, healie_user_id, title, context_summary, status, created_at, last_message_at",
        )
        .single<ChatSessionRecord>())(),
    8000,
  );

  if (chatSessionError) {
    throw new Error(
      chatSessionError.message || "Failed to create the chat session.",
    );
  }

  const initialMessage = await insertAssistantMessage({
    chatSessionId: chatSession.id,
    result: getFallbackWelcome(assessmentSummary),
  });

  void (async () => {
    try {
      const welcomeResult =
        await generateEivaAssessmentWelcome(assessmentSummary);
      await updateAssistantMessage({
        messageId: initialMessage.id,
        result: welcomeResult,
      });
    } catch (error) {
      console.error("Deferred EIVA welcome generation failed:", error);
    }
  })();

  return {
    session: chatSession,
    initialMessage,
  };
}

export async function addUserMessageAndRespond(params: {
  chatSessionId: string;
  healieUserId: string;
  message: string;
}): Promise<ChatMessageRecord> {
  const chatSession = await getChatSession(params.chatSessionId);

  if (!chatSession) {
    throw new Error("chat_session_id was not found.");
  }

  if (chatSession.healie_user_id !== params.healieUserId) {
    throw new Error("You do not have access to this chat session.");
  }

  const existingMessagesPromise = getRecentChatMessages(params.chatSessionId);

  const { error: userMessageError } = await withTimeout(
    (async () =>
      supabaseServer.from("ai_chat_messages").insert({
        chat_session_id: params.chatSessionId,
        sender_role: toDbSenderRole("healie"),
        sender_user_id: params.healieUserId,
        content: params.message,
      }))(),
    8000,
  );

  if (userMessageError) {
    throw new Error(
      userMessageError.message || "Failed to save the user message.",
    );
  }

  await updateChatSessionActivity(params.chatSessionId);

  const existingMessages = await existingMessagesPromise;
  const chatHistory = [
    ...existingMessages,
    {
      id: "pending-user-message",
      sender_role: "healie" as const,
      content: params.message,
      created_at: new Date().toISOString(),
      risk_level: null,
      escalation_recommended: null,
      content_json: null,
    },
  ]
    .filter(
      (
        entry,
      ): entry is ChatMessageRecord & {
        sender_role: "assistant" | "healie";
      } => entry.sender_role === "assistant" || entry.sender_role === "healie",
    )
    .map((entry): { role: "user" | "assistant"; content: string } => ({
      role: entry.sender_role === "healie" ? "user" : "assistant",
      content: entry.content,
    }));

  let result: EivaChatResult;

  try {
    result = await generateEivaChatReply({
      assessmentSummary:
        chatSession.context_summary ?? "No assessment summary was recorded.",
      chatHistory,
    });
  } catch (error) {
    console.error("Falling back to default EIVA chat reply:", error);
    result = applyEivaSafetyOverrides(
      getFallbackChatReply(params.message),
      params.message,
    );
  }

  return insertAssistantMessage({
    chatSessionId: params.chatSessionId,
    result,
  });
}
