import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import test from "node:test";

const sourcePath = path.join(
  process.cwd(),
  "src/features/healer/lib/healerAuth.ts",
);
const psychotherapistSpecializationMigrationPath = path.join(
  process.cwd(),
  "supabase/migrations/20260701120000_add_psychotherapist_specialization.sql",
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

test("healer specialization seed activates singular Psychotherapist option", () => {
  const source = readFileSync(psychotherapistSpecializationMigrationPath, "utf8");

  assert.match(source, /name = 'Psychotherapist'/);
  assert.match(source, /code = 'psychotherapist'/);
  assert.match(source, /values \('Psychotherapist', 'psychotherapist'/);
  assert.match(source, /set is_active = false\s+where code = 'psychotherapists'/);
});
