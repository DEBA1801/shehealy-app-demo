import assert from "node:assert/strict";
import test from "node:test";

import {
  formatHealerDisplayName,
  getHealerDisplayInitials,
} from "./healerName.ts";

test("formatHealerDisplayName applies the stored salutation", () => {
  assert.equal(formatHealerDisplayName("David Sharma", "Healer", "Mr"), "Mr David Sharma");
  assert.equal(formatHealerDisplayName("Anita Rao", "Healer", "Ms"), "Ms Anita Rao");
  assert.equal(formatHealerDisplayName("Mira Sen", "Healer", "Mrs"), "Mrs Mira Sen");
  assert.equal(formatHealerDisplayName("Nisha Kapoor", "Healer", "Dr"), "Dr. Nisha Kapoor");
});

test("formatHealerDisplayName strips typed salutations before applying the stored one", () => {
  assert.equal(formatHealerDisplayName("Dr. David Sharma", "Healer", "Mr"), "Mr David Sharma");
  assert.equal(formatHealerDisplayName("Healer Anita Rao", "Healer", "Ms"), "Ms Anita Rao");
});

test("getHealerDisplayInitials ignores common salutations", () => {
  assert.equal(getHealerDisplayInitials("Mr David Sharma"), "DS");
  assert.equal(getHealerDisplayInitials("Mrs Mira Sen"), "MS");
  assert.equal(getHealerDisplayInitials("Dr. Nisha Kapoor"), "NK");
});
