import OpenAI from "openai";

export type SaheliSeverity = "low" | "medium" | "high";

export type SaheliChatResult = {
  message: string;
  severity: SaheliSeverity;
  recommend_doctor: boolean;
  recommend_self_help: boolean;
};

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

export async function generateSaheliChatReply(params: {
  assessmentSummary: string;
  chatHistory: Array<{ role: "user" | "assistant"; content: string }>;
}): Promise<SaheliChatResult> {
  const openai = getOpenAIClient();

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
- Keep responses brief and focused.
- Use 2-4 short paragraphs maximum.
- Ask at most one follow-up question.
- Do not repeat validation in multiple ways.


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
      max_output_tokens: 500,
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
