import assert from "node:assert/strict";
import test from "node:test";

import {
  buildGoogleCalendarEventPayload,
  getGoogleCalendarSyncActionForAppointmentChange,
} from "./googleCalendarSync.ts";

test("google calendar event payload keeps patient details privacy-safe", () => {
  const payload = buildGoogleCalendarEventPayload({
    appointmentId: "appointment-123",
    patientName: "Maya Sharma",
    startsAt: "2099-06-01T10:00:00.000Z",
    endsAt: "2099-06-01T10:30:00.000Z",
    consultationMode: "video",
    locationLabel: "Private room 4",
    doctorAppointmentUrl: "https://app.example.com/doctor/consultations/appointment-123",
  });

  assert.equal(payload.summary, "SheHealy: Maya - video");
  assert.equal(payload.visibility, "private");
  assert.equal(payload.transparency, "opaque");
  assert.equal(payload.location, undefined);
  assert.equal(payload.start.dateTime, "2099-06-01T10:00:00.000Z");
  assert.equal(payload.end.dateTime, "2099-06-01T10:30:00.000Z");
  assert.match(payload.description, /https:\/\/app\.example\.com\/doctor\/consultations\/appointment-123/);
  assert.doesNotMatch(JSON.stringify(payload), /Sharma/);
  assert.doesNotMatch(JSON.stringify(payload), /Private room 4/);
});

test("google calendar event payload includes location only for in-person consultations", () => {
  const payload = buildGoogleCalendarEventPayload({
    appointmentId: "appointment-123",
    patientName: "Asha",
    startsAt: "2099-06-01T10:00:00.000Z",
    endsAt: null,
    consultationMode: "in_person",
    locationLabel: "Clinic 2",
    doctorAppointmentUrl: "https://app.example.com/doctor/consultations/appointment-123",
  });

  assert.equal(payload.summary, "SheHealy: Asha - in_person");
  assert.equal(payload.location, "Clinic 2");
  assert.equal(payload.end.dateTime, "2099-06-01T10:30:00.000Z");
});

test("google calendar sync action maps appointment lifecycle changes", () => {
  assert.equal(
    getGoogleCalendarSyncActionForAppointmentChange({
      previousStatus: "requested",
      nextStatus: "confirmed",
      startsChanged: false,
    }),
    "upsert",
  );
  assert.equal(
    getGoogleCalendarSyncActionForAppointmentChange({
      previousStatus: "confirmed",
      nextStatus: "confirmed",
      startsChanged: true,
    }),
    "upsert",
  );
  assert.equal(
    getGoogleCalendarSyncActionForAppointmentChange({
      previousStatus: "confirmed",
      nextStatus: "cancelled",
      startsChanged: false,
    }),
    "delete",
  );
  assert.equal(
    getGoogleCalendarSyncActionForAppointmentChange({
      previousStatus: "confirmed",
      nextStatus: "completed",
      startsChanged: false,
    }),
    null,
  );
  assert.equal(
    getGoogleCalendarSyncActionForAppointmentChange({
      previousStatus: "payment_pending",
      nextStatus: "requested",
      startsChanged: false,
    }),
    null,
  );
});
