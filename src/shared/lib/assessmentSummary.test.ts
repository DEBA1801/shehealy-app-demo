import assert from "node:assert/strict";
import test from "node:test";

import {
  buildAssessmentSummary,
  extractAssessmentSignals,
  type AssessmentAnswerRecord,
} from "./assessmentSummary.ts";

function makeAnswer(
  questionKey: string,
  value: string,
  label: string | null = value,
): AssessmentAnswerRecord {
  return {
    response_value: {
      question_key: questionKey,
      value,
      label,
    },
    answered_at: new Date().toISOString(),
  };
}

test("extractAssessmentSignals maps adaptive flow answers into downstream signals", () => {
  const answers: AssessmentAnswerRecord[] = [
    makeAnswer(
      "q1",
      '["overwhelmed","unsupported"]',
      "Overwhelmed • I feel unsupported",
    ),
    makeAnswer("q2", "month_plus", "More than a month"),
    makeAnswer("q3", "4", "4"),
    makeAnswer(
      "q4",
      "not_supported",
      "I do not really feel supported",
    ),
    makeAnswer(
      "q6a",
      "guidance",
      "Guidance on what to do next",
    ),
    makeAnswer(
      "q9",
      "I need help figuring out what to do next.",
      "I need help figuring out what to do next.",
    ),
  ];

  const signals = extractAssessmentSignals(answers);

  assert.equal(signals.emotional_state, "Overwhelmed");
  assert.equal(signals.duration, "More than a month");
  assert.equal(signals.overwhelm_detail, "feeling overwhelmed right now");
  assert.equal(signals.sleep_state, null);
  assert.equal(signals.energy_level, 4);
  assert.equal(signals.focus_level, 4);
  assert.equal(signals.support_state, "I do not really feel supported");
  assert.equal(signals.support_need, "Guidance on what to do next");
  assert.equal(signals.safety_level, 2);
  assert.equal(
    signals.additional_context,
    "I need help figuring out what to do next.",
  );
});

test("buildAssessmentSummary avoids legacy sleep claims for adaptive scale answers", () => {
  const answers: AssessmentAnswerRecord[] = [
    makeAnswer('q1', '["anxious"]', "Anxious"),
    makeAnswer("q2", "days", "Just the last few days"),
    makeAnswer("q3", "3", "3"),
    makeAnswer(
      "q4",
      "supported_safe",
      "I feel supported and emotionally safe",
    ),
    makeAnswer("q10", "summary", "A gentle summary of what I shared"),
  ];

  const summary = buildAssessmentSummary(answers);

  assert.match(summary, /feeling anxious/i);
  assert.doesNotMatch(summary, /sleep has been/i);
  assert.match(summary, /daily life/i);
});
