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
    is_accepting_patients: true,
    consultation_modes: ["video"],
    fee_amount: null,
    specialization_names: [],
    readiness: {
      ready_for_directory: false,
      missing_fields: ["bio", "fee_amount"],
    },
  });

  assert.equal(audit.missingCount, 2);
  assert.equal(audit.statusLabel, "Needs attention");
  assert.equal(audit.missingFieldLabels[0], "Bio");
  assert.match(audit.checks[5]?.detail ?? "", /discover and book this healer/);
});
