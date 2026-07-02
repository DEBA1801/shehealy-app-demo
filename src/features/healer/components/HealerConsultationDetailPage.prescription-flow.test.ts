import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";

function readSource(relativePath: string): string {
  return readFileSync(join(process.cwd(), relativePath), "utf8");
}

test("healer consultation details keeps prescription creation out of the main page", () => {
  const source = readSource(
    "src/features/healer/components/HealerConsultationDetailPage.tsx",
  );

  assert.doesNotMatch(source, /Consultation Summary/);
  assert.doesNotMatch(source, /Write Notes &amp; Prescription/);
  assert.doesNotMatch(source, /Edit notes &amp; prescription/);
  assert.doesNotMatch(source, /window\.open\(`\/healer\/consultations\/\$\{appointmentId\}\/prescription`/);
});
