import assert from "node:assert/strict";
import test from "node:test";

import {
  EIVA_PROGRESS_HIGHER_TOTAL,
  EIVA_PROGRESS_LOWER_TOTAL,
  getEivaSessionStepForQuestion,
  parseMentalFlowMultiSelectAnswer,
  shouldUseHigherNeedBranch,
} from "./mentalFlow.ts";

test("parseMentalFlowMultiSelectAnswer parses valid card selections", () => {
  assert.deepEqual(
    parseMentalFlowMultiSelectAnswer('["overwhelmed","unsupported"]'),
    ["overwhelmed", "unsupported"],
  );
});

test("parseMentalFlowMultiSelectAnswer rejects invalid payloads", () => {
  assert.equal(parseMentalFlowMultiSelectAnswer("not-json"), null);
  assert.equal(parseMentalFlowMultiSelectAnswer('{"value":"anxious"}'), null);
});

test("shouldUseHigherNeedBranch returns false for lower-need path", () => {
  assert.equal(
    shouldUseHigherNeedBranch({
      selectedFeelings: ["anxious"],
      impactLevel: 3,
      supportStateValue: "somewhat_supported_uneasy",
    }),
    false,
  );
});

test("shouldUseHigherNeedBranch triggers on high-need selections", () => {
  assert.equal(
    shouldUseHigherNeedBranch({
      selectedFeelings: ["overwhelmed"],
      impactLevel: 2,
      supportStateValue: "supported_safe",
    }),
    true,
  );
  assert.equal(
    shouldUseHigherNeedBranch({
      selectedFeelings: ["anxious"],
      impactLevel: 4,
      supportStateValue: "supported_safe",
    }),
    true,
  );
  assert.equal(
    shouldUseHigherNeedBranch({
      selectedFeelings: ["anxious"],
      impactLevel: 2,
      supportStateValue: "not_supported",
    }),
    true,
  );
});

test("question step mapping reflects the 5 or 6 step flow", () => {
  assert.equal(getEivaSessionStepForQuestion("q1"), 1);
  assert.equal(getEivaSessionStepForQuestion("q4"), 4);
  assert.equal(getEivaSessionStepForQuestion("q10"), EIVA_PROGRESS_LOWER_TOTAL);
  assert.equal(getEivaSessionStepForQuestion("q9"), EIVA_PROGRESS_HIGHER_TOTAL);
});
