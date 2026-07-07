import assert from "node:assert/strict";
import test from "node:test";

import {
  HEALER_SPECIALIZATION_OPTIONS,
  formatHealerSpecialization,
  normalizeHealerSpecialization,
} from "./healerSpecialization.ts";

test("healer specialization options are the approved public role labels", () => {
  assert.deepEqual(HEALER_SPECIALIZATION_OPTIONS, [
    "Psychiatrist",
    "Psychologist",
    "Emotional Support Listener",
  ]);
});

test("normalizeHealerSpecialization accepts only approved specialization labels", () => {
  assert.equal(normalizeHealerSpecialization("Psychiatrist"), "Psychiatrist");
  assert.equal(normalizeHealerSpecialization(" psychologist "), "Psychologist");
  assert.equal(
    normalizeHealerSpecialization("emotional support listener"),
    "Emotional Support Listener",
  );
  assert.equal(normalizeHealerSpecialization("Therapist"), null);
  assert.equal(normalizeHealerSpecialization(null), null);
});

test("formatHealerSpecialization hides missing values for existing healers", () => {
  assert.equal(formatHealerSpecialization("Psychiatrist"), "Psychiatrist");
  assert.equal(formatHealerSpecialization(null), null);
});
