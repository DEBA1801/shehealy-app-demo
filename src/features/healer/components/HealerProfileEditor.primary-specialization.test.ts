import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import test from "node:test";

const sourcePath = path.join(
  process.cwd(),
  "src/features/healer/components/HealerProfileEditor.tsx",
);

test("healer profile editor keeps primary specialization only in the clinical focus section", () => {
  const source = readFileSync(sourcePath, "utf8");

  assert.match(source, /Clinical focus and availability/);
  assert.equal((source.match(/name=\"primary-specialization\"/g) ?? []).length, 1);
  assert.equal((source.match(/Primary specialization/g) ?? []).length, 0);
});
