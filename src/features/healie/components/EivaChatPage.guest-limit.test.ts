import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";

const source = readFileSync(
  join(process.cwd(), "src/features/healie/components/EivaChatPage.tsx"),
  "utf8",
);

test("guest EIVA preview allows 15 free user messages", () => {
  assert.match(source, /const GUEST_MESSAGE_LIMIT = 15;/);
  assert.doesNotMatch(source, /const GUEST_MESSAGE_LIMIT = 50;/);
  assert.doesNotMatch(source, /const GUEST_MESSAGE_LIMIT = 25;/);
});

test("guest limit offers the Standard subscription through account handoff", () => {
  assert.match(source, /Continue with EIVA Standard/);
  assert.match(source, /₹99\/month/);
  assert.match(source, /Sign up to subscribe/);
  assert.match(source, /localStorage\.setItem\("guest_sync_pending", "true"\)/);
  assert.match(source, /\/chat\?sync_guest=true/);
  assert.match(source, /handleStartSubscription/);
  assert.match(source, /\/api\/eiva\/subscription\/verify/);
});

test("signed-in sessions use the same subscription paywall", () => {
  assert.match(source, /Subscribe for ₹99\/month/);
  assert.match(source, /!entitlement\.canSendMessage/);
  assert.match(source, /freeQuestionsRemaining/);
});
