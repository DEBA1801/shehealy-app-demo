import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";

function readSource(relativePath: string): string {
  return readFileSync(join(process.cwd(), relativePath), "utf8");
}

function readMigrationContaining(pattern: RegExp): string {
  const migrationDir = join(process.cwd(), "supabase/migrations");
  const migrationFile = readdirSync(migrationDir)
    .filter((file) => file.endsWith(".sql"))
    .find((file) => pattern.test(readFileSync(join(migrationDir, file), "utf8")));

  assert.ok(migrationFile, `Expected a migration matching ${pattern}`);

  return readFileSync(join(migrationDir, migrationFile), "utf8");
}

test("prescription lifecycle migration adds draft and finalized note fields", () => {
  const sql = readMigrationContaining(/prescription_status/i);

  assert.match(sql, /alter table public\.healer_consultation_notes/i);
  assert.match(sql, /prescription_status text not null default 'draft'/i);
  assert.match(sql, /check \(prescription_status in \('draft', 'finalized'\)\)/i);
  assert.match(sql, /finalized_at timestamptz/i);
  assert.match(sql, /prescription_sent_at timestamptz/i);
  assert.match(sql, /status = 'completed'/i);
});

test("draft endpoint saves private prescription drafts without finalizing or sending", () => {
  const routeSource = readSource(
    "app/api/healer/appointments/[appointmentId]/prescription-draft/route.ts",
  );

  assert.match(routeSource, /saveHealerPrescriptionDraft/);
  assert.match(routeSource, /prescription_status:\s*'draft'/);
  assert.doesNotMatch(routeSource, /sendHealerPrescriptionToHealie/);
  assert.doesNotMatch(routeSource, /queueHealiePrescriptionPdfNotification/);
});

test("send prescription endpoint finalizes the draft and completes the appointment", () => {
  const routeSource = readSource(
    "app/api/healer/appointments/[appointmentId]/send-prescription/route.ts",
  );
  const portalSource = readSource("src/features/healer/lib/healerPortal.ts");

  assert.match(routeSource, /sendHealerPrescriptionToHealie/);
  assert.match(portalSource, /prescription_status:\s*"finalized"/);
  assert.match(portalSource, /prescription_sent_at/);
  assert.match(portalSource, /status: "completed"/);
});

test("healie appointment detail only reads finalized consultation notes", () => {
  const appointmentsSource = readSource("src/shared/lib/appointments.ts");

  assert.match(appointmentsSource, /prescription_status/);
  assert.match(appointmentsSource, /\.eq\('prescription_status', 'finalized'\)/);
});
