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
  assert.doesNotMatch(
    cardSource,
    /Your subscription will not renew\. Standard access remains available until/,
  );
});

test("a cancelled renewal offers a future-dated Standard rejoin", () => {
  assert.match(cardSource, /Rejoin Standard/);
  assert.match(cardSource, /method: "PATCH"/);
  assert.match(cardSource, /renewalScheduled/);
  assert.match(cardSource, /Your current access continues/);
  assert.match(cardSource, /next ₹99 charge is scheduled for/);
  assert.match(
    cardSource,
    /subscription\.renewalScheduled \|\|[\s\S]*CANCELLABLE_STATUSES/,
  );
});

test("payment recovery shows grace details and opens Razorpay card change", () => {
  assert.match(cardSource, /Renewal payment pending/);
  assert.match(cardSource, /Paid access is paused/);
  assert.match(cardSource, /Update payment method/);
  assert.match(cardSource, /subscription_card_change: true/);
  assert.match(cardSource, /recoveryCancelAt/);
});
