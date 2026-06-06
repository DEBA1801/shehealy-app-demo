import test from "node:test";
import assert from "node:assert/strict";

import {
  hasInitialPatientCollectionData,
  hasInitialPatientConsultationsData,
  hasInitialPatientConsultationDetailData,
  hasInitialPatientDashboardData,
  hasInitialPatientMeData,
  hasInitialEivaSessionData,
} from "./patientPortalInitialState.ts";

test("dashboard guard requires a complete patient dashboard payload", () => {
  assert.equal(hasInitialPatientDashboardData(null), false);
  assert.equal(
    hasInitialPatientDashboardData({
      user: {
        id: "patient-1",
        email: "p@example.com",
        full_name: "Patient One",
      },
      profile_complete: true,
      counts: {
        assessments: 0,
        chats: 0,
        appointments: 0,
        upcoming_appointments: 0,
        past_appointments: 0,
      },
      recent_assessments: [],
      recent_chats: [],
      upcoming_appointments: [],
      upcoming_appointments_has_more: false,
      past_appointments_preview: [],
      past_appointments_has_more: false,
      recent_activity: [],
      recent_activity_has_more: false,
    }),
    true,
  );
});

test("consultations guard accepts an index response with both buckets", () => {
  assert.equal(hasInitialPatientConsultationsData(null), false);
  assert.equal(
    hasInitialPatientConsultationsData({
      upcoming_appointments: {
        items: [],
        total: 0,
        has_more: false,
        next_offset: null,
      },
      past_appointments: {
        items: [],
        total: 0,
        has_more: false,
        next_offset: null,
      },
      total_appointments: 0,
    }),
    true,
  );
});

test("patient me guard requires authenticated true", () => {
  assert.equal(hasInitialPatientMeData(null), false);
  assert.equal(
    hasInitialPatientMeData({
      authenticated: true,
      profile_complete: true,
      consultation_profile_complete: true,
    }),
    true,
  );
});

test("collection guard accepts paginated patient collections", () => {
  assert.equal(hasInitialPatientCollectionData(null), false);
  assert.equal(
    hasInitialPatientCollectionData({
      items: [],
      total: 0,
      has_more: false,
      next_offset: null,
    }),
    true,
  );
});

test("consultation detail guard requires appointment and doctor context", () => {
  assert.equal(hasInitialPatientConsultationDetailData(null), false);
  assert.equal(
    hasInitialPatientConsultationDetailData({
      appointment: { id: "appointment-1" },
      doctor: { user_id: "doctor-1" },
    }),
    true,
  );
});

test("Eiva session guard accepts completed or active session detail", () => {
  assert.equal(hasInitialEivaSessionData(null), false);
  assert.equal(
    hasInitialEivaSessionData({
      session: {
        id: "session-1",
        status: "in_progress",
        started_at: null,
        last_activity_at: null,
        completed_at: null,
      },
      done: false,
      question: {
        id: "q1",
        text: "How are you feeling?",
        type: "text",
      },
    }),
    true,
  );
});
