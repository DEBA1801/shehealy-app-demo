import assert from "node:assert/strict";
import test from "node:test";

import { getConsultationPrimarySubmitLabel } from "./consultationSaveAction.ts";
import { getPrescriptionHistoryDisplayTimestamp } from "./prescriptionHistory.ts";

test("getPrescriptionHistoryDisplayTimestamp prefers the last updated timestamp", () => {
  assert.equal(
    getPrescriptionHistoryDisplayTimestamp({
      id: "prescription-1",
      appointment_id: "appointment-1",
      starts_at: "2026-04-30T12:00:00.000Z",
      prescription_text: "Ashwagandha | 1 tab | nightly | 14 days",
      presenting_concern: null,
      clinical_observations: null,
      care_plan: null,
      additional_notes: null,
      follow_up_at: null,
      updated_at: "2026-04-24T09:15:00.000Z",
    }),
    "2026-04-24T09:15:00.000Z",
  );
});

test("getPrescriptionHistoryDisplayTimestamp falls back to the appointment start time", () => {
  assert.equal(
    getPrescriptionHistoryDisplayTimestamp({
      id: "prescription-1",
      appointment_id: "appointment-1",
      starts_at: "2026-04-30T12:00:00.000Z",
      prescription_text: null,
      presenting_concern: null,
      clinical_observations: null,
      care_plan: null,
      additional_notes: null,
      follow_up_at: null,
      updated_at: "",
    }),
    "2026-04-30T12:00:00.000Z",
  );
});

test("getConsultationPrimarySubmitLabel uses a single mark-complete CTA for confirmed appointments", () => {
  assert.equal(
    getConsultationPrimarySubmitLabel({
      appointmentStatus: "confirmed",
      saveState: "idle",
      saving: false,
    }),
    "Save and mark complete",
  );
});

test("getConsultationPrimarySubmitLabel keeps note-saving copy for non-confirmed appointments", () => {
  assert.equal(
    getConsultationPrimarySubmitLabel({
      appointmentStatus: "completed",
      saveState: "idle",
      saving: false,
    }),
    "Save notes",
  );
});
