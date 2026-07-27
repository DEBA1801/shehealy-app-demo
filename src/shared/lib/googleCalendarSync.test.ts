import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

import {
  buildGoogleCalendarEventPayload,
  buildGoogleCalendarHealerAppointmentUrl,
  getGoogleCalendarSyncActionForAppointmentChange,
} from "./googleCalendarSync.ts";

const googleCalendarSyncSource = readFileSync(
  new URL("./googleCalendarSync.ts", import.meta.url),
  "utf8",
);

test("google calendar event payload keeps healie details privacy-safe", () => {
  const payload = buildGoogleCalendarEventPayload({
    appointmentId: "appointment-123",
    healieName: "Maya Sharma",
    startsAt: "2099-06-01T10:00:00.000Z",
    endsAt: "2099-06-01T10:30:00.000Z",
    consultationMode: "video",
    locationLabel: "Private room 4",
    healerAppointmentUrl: "https://app.example.com/healer/consultations/appointment-123",
  });

  assert.equal(payload.summary, "SheHealy: Maya - video");
  assert.equal(payload.visibility, "private");
  assert.equal(payload.transparency, "opaque");
  assert.equal(payload.location, undefined);
  assert.equal(payload.start.dateTime, "2099-06-01T10:00:00.000Z");
  assert.equal(payload.end.dateTime, "2099-06-01T10:30:00.000Z");
  assert.match(payload.description, /https:\/\/app\.example\.com\/healer\/consultations\/appointment-123/);
  assert.doesNotMatch(JSON.stringify(payload), /Sharma/);
  assert.doesNotMatch(JSON.stringify(payload), /Private room 4/);
});

test("google calendar event payload includes location only for in-person consultations", () => {
  const payload = buildGoogleCalendarEventPayload({
    appointmentId: "appointment-123",
    healieName: "Asha",
    startsAt: "2099-06-01T10:00:00.000Z",
    endsAt: null,
    consultationMode: "in_person",
    locationLabel: "Clinic 2",
    healerAppointmentUrl: "https://app.example.com/healer/consultations/appointment-123",
  });

  assert.equal(payload.summary, "SheHealy: Asha - in_person");
  assert.equal(payload.location, "Clinic 2");
  assert.equal(payload.end.dateTime, "2099-06-01T10:30:00.000Z");
});

test("google calendar appointment links always use the production site", () => {
  assert.equal(
    buildGoogleCalendarHealerAppointmentUrl("appointment-123"),
    "https://shehealy.com/healer/consultations/appointment-123",
  );
  assert.doesNotMatch(
    buildGoogleCalendarHealerAppointmentUrl("appointment-123"),
    /ngrok|localhost/,
  );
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

test("queued calendar lifecycle jobs dispatch immediately", () => {
  assert.match(
    googleCalendarSyncSource,
    /if \(params\.dispatchImmediately !== false\) \{[\s\S]*dispatchPendingGoogleCalendarSyncJobs\(\{[\s\S]*jobId: data\.id/,
  );
});

test("bulk resync queues all appointments before dispatching the batch", () => {
  assert.match(
    googleCalendarSyncSource,
    /queueAppointmentGoogleCalendarSyncJob\(\{[\s\S]*action: "upsert",[\s\S]*dispatchImmediately: false,[\s\S]*dispatchPendingGoogleCalendarSyncJobs\(\{/,
  );
});
