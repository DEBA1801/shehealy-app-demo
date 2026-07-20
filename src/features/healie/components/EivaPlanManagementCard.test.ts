import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";

const cardSource = readFileSync(
  join(
    process.cwd(),
    "src/features/healie/components/EivaPlanManagementCard.tsx",
  ),
  "utf8",
);
const profileSource = readFileSync(
  join(
    process.cwd(),
    "src/features/healie/components/HealieProfilePage.tsx",
  ),
  "utf8",
);

test("Healie profile includes EIVA plan management", () => {
  assert.match(profileSource, /<EivaPlanManagementCard returnPath=\{currentPath\} \/>/);
  assert.match(cardSource, /\/api\/eiva\/subscription/);
  assert.match(cardSource, /method: "DELETE"/);
});

test("subscription cancellation requires confirmation and preserves access copy", () => {
  assert.match(cardSource, /Cancel Standard renewal\?/);
  assert.match(cardSource, /Keep Standard/);
  assert.match(cardSource, /Cancel renewal/);
  assert.match(cardSource, /Standard access will continue until/);
  assert.match(cardSource, /role="alertdialog"/);
});
