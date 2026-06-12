import assert from "node:assert/strict";
import test from "node:test";

import { applyEivaSafetyOverrides } from "./eiva.ts";

test("applyEivaSafetyOverrides escalates explicit self-harm language", () => {
  const result = applyEivaSafetyOverrides(
    {
      message: "I am here with you.",
      severity: "medium",
      recommend_healer: false,
      recommend_self_help: true,
    },
    "I want to kill myself",
  );

  assert.equal(result.severity, "high");
  assert.equal(result.recommend_healer, true);
  assert.match(result.message, /112|emergency room|trust/i);
});

test("applyEivaSafetyOverrides keeps lower-risk guidance unchanged", () => {
  const result = applyEivaSafetyOverrides(
    {
      message: "Try one small reset today.",
      severity: "low",
      recommend_healer: false,
      recommend_self_help: true,
    },
    "I lost my phone today and feel stressed",
  );

  assert.deepEqual(result, {
    message: "Try one small reset today.",
    severity: "low",
    recommend_healer: false,
    recommend_self_help: true,
  });
});
