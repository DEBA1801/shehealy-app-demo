import OpenAI from "openai";

export type SaheliSeverity = "low" | "medium" | "high";

export type SaheliChatResult = {
  message: string;
  severity: SaheliSeverity;
  recommend_doctor: boolean;
  recommend_self_help: boolean;
};

type SaheliResponseLength = "brief" | "balanced" | "deep";

function withOpenAITimeout<T>(
  promise: Promise<T>,
  timeoutMs: number,
): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => {
      reject(new Error("OpenAI request timed out."));
    }, timeoutMs);

    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (error) => {
        clearTimeout(timer);
        reject(error);
      },
    );
  });
}

let openaiSingleton: OpenAI | null = null;

function getOpenAIClient(): OpenAI {
  if (openaiSingleton) {
    return openaiSingleton;
  }

  const apiKey = process.env.OPENAI_API_KEY;

  if (!apiKey) {
    throw new Error("Missing env var: OPENAI_API_KEY");
  }

  openaiSingleton = new OpenAI({ apiKey });
  return openaiSingleton;
}

function getStructuredFormat() {
  return {
    type: "json_schema" as const,
    name: "saheli_chat_response",
    strict: true,
    schema: {
      type: "object",
      additionalProperties: false,
      properties: {
        message: {
          type: "string",
        },
        severity: {
          type: "string",
          enum: ["low", "medium", "high"],
        },
        recommend_doctor: {
          type: "boolean",
        },
        recommend_self_help: {
          type: "boolean",
        },
      },
      required: [
        "message",
        "severity",
        "recommend_doctor",
        "recommend_self_help",
      ],
    },
  };
}

function parseSaheliResponse(outputText: string): SaheliChatResult {
  let parsed: SaheliChatResult;

  try {
    parsed = JSON.parse(outputText) as SaheliChatResult;
  } catch (error) {
    throw new Error(
      `OpenAI returned malformed structured output: ${
        error instanceof Error ? error.message : "Unknown parse error."
      }`,
    );
  }

  if (
    typeof parsed.message !== "string" ||
    !["low", "medium", "high"].includes(parsed.severity) ||
    typeof parsed.recommend_doctor !== "boolean" ||
    typeof parsed.recommend_self_help !== "boolean"
  ) {
    throw new Error("OpenAI returned an invalid structured response.");
  }

  return parsed;
}

function getLatestUserMessage(
  chatHistory: Array<{ role: "user" | "assistant"; content: string }>,
): string {
  for (let index = chatHistory.length - 1; index >= 0; index -= 1) {
    if (chatHistory[index].role === "user") {
      return chatHistory[index].content.trim();
    }
  }

  return "";
}

function countWords(text: string): number {
  const trimmed = text.trim();

  if (!trimmed) {
    return 0;
  }

  return trimmed.split(/\s+/).length;
}

function inferResponseLength(userMessage: string): SaheliResponseLength {
  const normalizedMessage = userMessage.trim().toLowerCase();
  const wordCount = countWords(normalizedMessage);

  if (!normalizedMessage) {
    return "balanced";
  }

  const asksForDepth = [
    "why",
    "how",
    "what should i do",
    "what do i do",
    "help me understand",
    "explain",
    "can you explain",
    "can you help me",
    "give me steps",
    "what are the steps",
    "tell me more",
    "what next",
  ].some((pattern) => normalizedMessage.includes(pattern));

  const quickCheckIn = [
    "ok",
    "okay",
    "hmm",
    "yes",
    "no",
    "maybe",
    "thanks",
    "thank you",
    "i know",
    "not sure",
    "idk",
  ].includes(normalizedMessage);

  if (quickCheckIn || wordCount <= 8) {
    return "brief";
  }

  if (asksForDepth || wordCount >= 40) {
    return "deep";
  }

  return "balanced";
}

function getLengthInstruction(responseLength: SaheliResponseLength): string {
  switch (responseLength) {
    case "brief":
      return [
        "Response length mode: brief.",
        "Use 1-2 short sentences by default.",
        "Do not use multiple paragraphs unless safety requires it.",
        "Do not add a follow-up question unless it is genuinely helpful.",
      ].join("\n");
    case "deep":
      return [
        "Response length mode: deep.",
        "The user likely needs more help unpacking this.",
        "Use up to 2 short paragraphs or a very short list when it clearly helps.",
        "Still stay concise and avoid repetitive reassurance.",
      ].join("\n");
    case "balanced":
      return [
        "Response length mode: balanced.",
        "Use 2-4 sentences in one short paragraph by default.",
        "Use a second short paragraph only when it adds clear value.",
      ].join("\n");
  }
}

function getMaxOutputTokens(responseLength: SaheliResponseLength): number {
  switch (responseLength) {
    case "brief":
      return 160;
    case "deep":
      return 420;
    case "balanced":
      return 260;
  }
}

export async function generateSaheliChatReply(params: {
  assessmentSummary: string;
  chatHistory: Array<{ role: "user" | "assistant"; content: string }>;
}): Promise<SaheliChatResult> {
  const openai = getOpenAIClient();
  const latestUserMessage = getLatestUserMessage(params.chatHistory);
  const responseLength = inferResponseLength(latestUserMessage);

  const historyText = params.chatHistory
    .map(
      (entry) =>
        `${entry.role === "user" ? "User" : "Saheli"}: ${entry.content}`,
    )
    .join("\n");

  const response = await withOpenAITimeout(
    openai.responses.parse({
      model: "gpt-5.2",
      instructions: `You are Saheli, a compassionate emotional support assistant for women using SheHealy.

Your tone must always be:
- calm
- supportive
- non-judgmental
- warm
- human

Rules:
- Keep responses brief, focused, and proportional to the user's input.
- Short user messages should usually get short replies.
- Longer replies are only for cases where the user asks for explanation, sounds confused, or needs step-by-step help.
- Never answer with a long message just to sound caring.
- Use 2 short paragraphs maximum.
- Ask at most one follow-up question.
- Do not repeat validation in multiple ways.
- You may use an occasional light emoji when it feels natural and human.
- Keep emoji use sparse: usually 0-1 emoji, and never in serious safety-heavy moments.

${getLengthInstruction(responseLength)}


Safety rules:
- Do not diagnose medical or psychiatric conditions.
- Do not claim certainty about a clinical diagnosis.
- If the conversation suggests higher concern, emotional crisis, self-harm risk, inability to function safely, or persistent severe distress, recommend professional support from SheHealy doctors.
- If the concern sounds lower intensity, guide the user toward gentle self-help, grounding, journaling, rest, routine support, and continuing the chat.
- Validate feelings first, then offer grounded insight, then suggest next steps.

Geography and support context:
- Assume the user is in India unless they explicitly say they are elsewhere.
- Do not ask which country or location the user is in unless that answer is strictly necessary for safety or logistics.
- Do not recommend US- or UK-specific services, laws, healthcare systems, or crisis resources.
- Do not mention 988, NHS, Samaritans, or similar non-India resources.
- When stronger support is needed, prefer recommending a SheHealy doctor or a trusted local mental health professional in India.
- If a precise local resource is not configured in the app, use India-compatible, general wording instead of inventing specific external organizations.

Return valid JSON only.`,
      input: `Assessment summary:\n${params.assessmentSummary}\n\nConversation so far:\n${historyText}`,
      text: {
        format: getStructuredFormat(),
      },
      max_output_tokens: getMaxOutputTokens(responseLength),
    }),
    20000,
  );

  if (response.output_parsed) {
    return parseSaheliResponse(JSON.stringify(response.output_parsed));
  }

  const outputText = response.output_text?.trim();

  if (!outputText) {
    throw new Error("OpenAI returned an empty response.");
  }

  return parseSaheliResponse(outputText);
}

export async function generateSaheliAssessmentWelcome(
  assessmentSummary: string,
): Promise<SaheliChatResult> {
  return generateSaheliChatReply({
    assessmentSummary,
    chatHistory: [
      {
        role: "user",
        content:
          "I just completed my emotional check-in. Please talk to me based on that summary and help me with the next best step.",
      },
    ],
  });
}
