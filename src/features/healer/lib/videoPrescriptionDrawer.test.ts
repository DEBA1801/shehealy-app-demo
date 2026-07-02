import assert from "node:assert/strict";
import test from "node:test";

import {
  buildVideoPrescriptionDraftPayload,
  buildVideoPrescriptionFinalizePayload,
  buildVideoPrescriptionSavePayload,
  shouldShowVideoPrescriptionDrawer,
} from "./videoPrescriptionDrawer.ts";

test("shouldShowVideoPrescriptionDrawer only allows healers with available notes", () => {
  assert.equal(
    shouldShowVideoPrescriptionDrawer({
      role: "healer",
      notesAvailable: true,
      appointmentStatus: "confirmed",
    }),
    true,
  );
  assert.equal(
    shouldShowVideoPrescriptionDrawer({
      role: "healie",
      notesAvailable: true,
      appointmentStatus: "confirmed",
    }),
    false,
  );
  assert.equal(
    shouldShowVideoPrescriptionDrawer({
      role: "healer",
      notesAvailable: false,
      appointmentStatus: "confirmed",
    }),
    false,
  );
});

test("shouldShowVideoPrescriptionDrawer hides prescriptions for unattended appointments", () => {
  assert.equal(
    shouldShowVideoPrescriptionDrawer({
      role: "healer",
      notesAvailable: true,
      appointmentStatus: "no_show",
    }),
    false,
  );
});

test("buildVideoPrescriptionSavePayload keeps healie visibility behind an explicit save", () => {
  assert.deepEqual(
    buildVideoPrescriptionSavePayload({
      appointmentStatus: "confirmed",
      noteText: "Take with food.",
      prescriptionText: "Brahmi | 1 tab | nightly | 14 days",
      followUpPlan: "",
      presentingConcern: "Sleep difficulty",
      clinicalObservations: "Stress-related insomnia",
      carePlan: "Sleep hygiene plan",
      followUpAt: null,
      careStatus: "ongoing_care",
      careStatusNote: "Monitor sleep quality.",
      nextReviewDueAt: null,
    }),
    {
      status: "confirmed",
      note_text: "Take with food.",
      prescription_text: "Brahmi | 1 tab | nightly | 14 days",
      follow_up_plan: "",
      presenting_concern: "Sleep difficulty",
      clinical_observations: "Stress-related insomnia",
      care_plan: "Sleep hygiene plan",
      follow_up_at: null,
      appointment_outcome: null,
      care_status: "ongoing_care",
      care_status_note: "Monitor sleep quality.",
      next_review_due_at: null,
      prescription_status: "draft",
    },
  );
});

test("buildVideoPrescriptionDraftPayload saves a private draft without completing the appointment", () => {
  assert.deepEqual(
    buildVideoPrescriptionDraftPayload({
      appointmentStatus: "confirmed",
      noteText: "Take with food.",
      prescriptionText: "Brahmi | 1 tab | nightly | 14 days",
      followUpPlan: "Review sleep diary.",
      presentingConcern: "Sleep difficulty",
      clinicalObservations: "Stress-related insomnia",
      carePlan: "Sleep hygiene plan",
      followUpAt: null,
      careStatus: "ongoing_care",
      careStatusNote: "Monitor sleep quality.",
      nextReviewDueAt: null,
    }),
    {
      status: "confirmed",
      note_text: "Take with food.",
      prescription_text: "Brahmi | 1 tab | nightly | 14 days",
      follow_up_plan: "Review sleep diary.",
      presenting_concern: "Sleep difficulty",
      clinical_observations: "Stress-related insomnia",
      care_plan: "Sleep hygiene plan",
      follow_up_at: null,
      appointment_outcome: null,
      care_status: "ongoing_care",
      care_status_note: "Monitor sleep quality.",
      next_review_due_at: null,
      prescription_status: "draft",
    },
  );
});

test("buildVideoPrescriptionFinalizePayload sends medication rows through the finalization endpoint", () => {
  assert.deepEqual(
    buildVideoPrescriptionFinalizePayload({
      noteText: "Take with food.",
      presentingConcern: "Sleep difficulty",
      clinicalObservations: "Stress-related insomnia",
      carePlan: "Sleep hygiene plan",
      followUpAt: "2026-08-01T10:00:00.000Z",
      medicationRows: [
        {
          id: "row-1",
          medicine: "Brahmi",
          dosage: "1 tab",
          frequency: "nightly",
          duration: "14 days",
        },
        {
          id: "row-2",
          medicine: "",
          dosage: "",
          frequency: "",
          duration: "",
        },
      ],
    }),
    {
      note_text: "Take with food.",
      presenting_concern: "Sleep difficulty",
      clinical_observations: "Stress-related insomnia",
      care_plan: "Sleep hygiene plan",
      follow_up_at: "2026-08-01T10:00:00.000Z",
      medications: [
        {
          medicine: "Brahmi",
          dosage: "1 tab",
          frequency: "nightly",
          duration: "14 days",
        },
      ],
    },
  );
});
