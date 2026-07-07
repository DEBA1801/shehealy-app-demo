import assert from "node:assert/strict";
import test from "node:test";

import {
  buildHealerAvailabilityBoard,
  buildHealerReadinessAudit,
} from "./adminHealerReviewPage.ts";

test("buildHealerAvailabilityBoard marks selected weekdays with slot chips", () => {
  const board = buildHealerAvailabilityBoard({
    weekdays: [1, 3, 5],
    start_time: "09:00:00",
    end_time: "11:00:00",
    timezone: "Asia/Kolkata",
    mode: "video",
    location_label: null,
  });

  assert.equal(board[1]?.label, "Mon");
  assert.equal(board[1]?.slots[0], "9:00 am - 11:00 am");
  assert.equal(board[2]?.isActive, false);
});

test("buildHealerReadinessAudit summarizes missing fields and completion", () => {
  const audit = buildHealerReadinessAudit({
    terminated: false,
    verification_status: "pending",
    is_accepting_healies: true,
    consultation_modes: ["video"],
    fee_amount: null,
    specialization: null,
    specialization_names: [],
    readiness: {
      ready_for_directory: false,
      missing_fields: ["bio", "fee_amount", "Availability"],
    },
  });

  assert.equal(audit.missingCount, 3);
  assert.equal(audit.statusLabel, "Needs attention");
  assert.equal(audit.missingFieldLabels[0], "Bio (optional)");
  assert.equal(audit.missingFieldLabels[2], "Availability");
  const intakeCheck = audit.checks.find((check) => check.label === "Directory intake open");
  const availabilityCheck = audit.checks.find((check) => check.label === "Availability setup");

  assert.match(intakeCheck?.detail ?? "", /discover and book this healer/);
  assert.equal(availabilityCheck?.passed, false);
  assert.match(availabilityCheck?.detail ?? "", /Availability hours must be set up/);
});

test("buildHealerReadinessAudit handles missing photo as optional reminder", () => {
  const audit = buildHealerReadinessAudit({
    terminated: false,
    verification_status: "pending",
    is_accepting_healies: true,
    consultation_modes: ["video"],
    fee_amount: 100,
    specialization: "Psychologist",
    specialization_names: ["Anxiety"],
    readiness: {
      ready_for_directory: true, // photo is not in mandatory list
      missing_fields: ["Photo"],
    },
  });

  assert.equal(audit.missingCount, 1);
  assert.equal(audit.statusLabel, "Profile ready");
  assert.equal(audit.missingFieldLabels[0], "Photo (optional)");
});

test("buildHealerReadinessAudit treats a zero draft fee as incomplete", () => {
  const audit = buildHealerReadinessAudit({
    terminated: false,
    verification_status: "pending",
    is_accepting_healies: false,
    consultation_modes: ["video"],
    fee_amount: 0,
    specialization: null,
    specialization_names: [],
    readiness: {
      ready_for_directory: false,
      missing_fields: ["fee_amount"],
    },
  });

  assert.equal(audit.checks[2]?.passed, false);
  assert.match(audit.checks[2]?.detail ?? "", /Add a fee/);
});

test("buildHealerReadinessAudit reports missing role specialization", () => {
  const audit = buildHealerReadinessAudit({
    terminated: false,
    verification_status: "pending",
    is_accepting_healies: true,
    consultation_modes: ["video"],
    fee_amount: 100,
    specialization: null,
    specialization_names: ["Anxiety"],
    readiness: {
      ready_for_directory: false,
      missing_fields: ["Specialization"],
    },
  });

  assert.equal(audit.statusLabel, "Needs attention");
  assert.equal(audit.missingFieldLabels[0], "Specialization");
  assert.equal(audit.checks.some((check) => check.label === "Specialization"), true);
  assert.equal(
    audit.checks.find((check) => check.label === "Specialization")?.passed,
    false,
  );
});
