import assert from "node:assert/strict";
import test from "node:test";

import {
  canHealieRequestAppointmentCancellation,
  getHealieCancellationNotificationMessage,
} from "./appointmentCancellation.ts";

test("healie cancellation requests are blocked once a request is already pending", () => {
  assert.equal(
    canHealieRequestAppointmentCancellation({
      status: "confirmed",
      starts_at: "2099-06-01T10:00:00.000Z",
      healie_cancellation_requested_at: "2099-05-30T09:00:00.000Z",
    }),
    false,
  );
});

test("healie cancellation requests are allowed only for future active consultations", () => {
  assert.equal(
    canHealieRequestAppointmentCancellation({
      status: "confirmed",
      starts_at: "2099-06-01T10:00:00.000Z",
      healie_cancellation_requested_at: null,
    }),
    true,
  );
  assert.equal(
    canHealieRequestAppointmentCancellation({
      status: "completed",
      starts_at: "2099-06-01T10:00:00.000Z",
      healie_cancellation_requested_at: null,
    }),
    false,
  );
});

test("healer-triggered cancellations now use healer-specific healie notification copy", () => {
  assert.equal(
    getHealieCancellationNotificationMessage({
      cancelledByRole: "healer",
      consultationLabel: "Dr. Sharma on 1 Jun 2099, 3:30 pm",
    }),
    "Dr. Sharma on 1 Jun 2099, 3:30 pm was cancelled by your healer.",
  );
});

test("non-healer cancellations use neutral healie notification copy", () => {
  assert.equal(
    getHealieCancellationNotificationMessage({
      cancelledByRole: "healie",
      consultationLabel: "Dr. Sharma on 1 Jun 2099, 3:30 pm",
    }),
    "Dr. Sharma on 1 Jun 2099, 3:30 pm has been cancelled.",
  );
  assert.equal(
    getHealieCancellationNotificationMessage({
      cancelledByRole: null,
      consultationLabel: "Dr. Sharma on 1 Jun 2099, 3:30 pm",
    }),
    "Dr. Sharma on 1 Jun 2099, 3:30 pm has been cancelled.",
  );
});
