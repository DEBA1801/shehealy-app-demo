import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import test from "node:test";

const sourcePath = path.join(
  process.cwd(),
  "src/features/healer/lib/healerAuth.ts",
);

test("healer specialization allowlist includes the new mental health categories", () => {
  const source = readFileSync(sourcePath, "utf8");

  for (const keyword of [
    "stress",
    "mindfulness",
    "grief",
    "career",
    "coach",
    "cbt",
    "relationship",
    "marriage",
    "women",
  ]) {
    assert.match(source, new RegExp(`['\"]${keyword}['\"]`));
  }
});
