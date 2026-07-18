import assert from "node:assert/strict";
import test from "node:test";

import {
  buildEivaChatInput,
  buildEivaFallbackChatReply,
  getEivaResponseStyle,
  getEivaModelName,
} from "./eiva.ts";

test("getEivaModelName defaults to GPT-5.5 for EIVA chat quality", () => {
  const originalModel = process.env.OPENAI_EIVA_MODEL;
  delete process.env.OPENAI_EIVA_MODEL;

  try {
    assert.equal(getEivaModelName(), "gpt-5.5");
  } finally {
    if (originalModel === undefined) {
      delete process.env.OPENAI_EIVA_MODEL;
    } else {
      process.env.OPENAI_EIVA_MODEL = originalModel;
    }
  }
});

test("getEivaModelName allows an explicit configured model", () => {
  const originalModel = process.env.OPENAI_EIVA_MODEL;
  process.env.OPENAI_EIVA_MODEL = " gpt-5.4-mini ";

  try {
    assert.equal(getEivaModelName(), "gpt-5.4-mini");
  } finally {
    if (originalModel === undefined) {
      delete process.env.OPENAI_EIVA_MODEL;
    } else {
      process.env.OPENAI_EIVA_MODEL = originalModel;
    }
  }
});

test("buildEivaChatInput includes ordered conversation memory", () => {
  const input = buildEivaChatInput({
    assessmentSummary: "Main check-in: anxious before an exam.",
    conversationMemory:
      "User: My mother and I have been arguing this week.",
    chatHistory: [
      {
        role: "user",
        content: "My exam is tomorrow and I cannot sleep.",
      },
      {
        role: "assistant",
        content: "That sounds exhausting. Let us slow it down.",
      },
      {
        role: "user",
        content: "I also fought with my mother today.",
      },
    ],
  });

  assert.match(input, /earlier conversation memory and recent history/i);
  assert.match(input, /My mother and I have been arguing this week\./);
  assert.match(input, /User: My exam is tomorrow and I cannot sleep\./);
  assert.match(input, /Eiva: That sounds exhausting\. Let us slow it down\./);
  assert.match(input, /User: I also fought with my mother today\./);
  assert.ok(
    input.indexOf("My exam is tomorrow") <
      input.indexOf("I also fought with my mother"),
  );
});

test("buildEivaFallbackChatReply carries previous context into degraded replies", () => {
  const result = buildEivaFallbackChatReply({
    latestUserMessage: "I also fought with my mother today.",
    chatHistory: [
      {
        role: "user",
        content: "My exam is tomorrow and I cannot sleep.",
      },
      {
        role: "assistant",
        content: "That sounds exhausting. Let us slow it down.",
      },
      {
        role: "user",
        content: "I also fought with my mother today.",
      },
    ],
  });

  assert.match(result.message, /exam/i);
  assert.match(result.message, /mother/i);
  assert.doesNotMatch(result.message, /this may feel:/i);
});

test("buildEivaFallbackChatReply ignores duplicate user turns as prior memory", () => {
  const result = buildEivaFallbackChatReply({
    latestUserMessage: "Hi I am Neha",
    chatHistory: [
      {
        role: "user",
        content: "Hi I am Neha",
      },
      {
        role: "user",
        content: "Hi I am Neha",
      },
    ],
  });

  assert.doesNotMatch(result.message, /earlier|remember/i);
  assert.doesNotMatch(result.message, /and now there is also/i);
});

test("getEivaResponseStyle keeps short messages WhatsApp-brief", () => {
  const style = getEivaResponseStyle("okay");

  assert.equal(style.length, "brief");
  assert.ok(style.maxOutputTokens >= 180);
  assert.match(style.instructions, /one WhatsApp-style bubble/i);
  assert.match(style.instructions, /one line/i);
  assert.equal(style.reasoning.effort, "none");
  assert.equal(style.textVerbosity, "low");
});

test("getEivaResponseStyle allows more room for long or complex messages", () => {
  const style = getEivaResponseStyle(
    "I have been feeling overwhelmed for weeks because work is piling up, my sleep is bad, I keep snapping at people I love, and now I do not know how to start fixing any of it. Can you help me understand what to do first?",
  );

  assert.equal(style.length, "deep");
  assert.ok(style.maxOutputTokens > 220);
  assert.match(style.instructions, /2 short WhatsApp-style bubbles/i);
  assert.match(style.instructions, /tiny list/i);
});
