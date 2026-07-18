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

test("guest limit prompts sign-in through the chat-saving flow", () => {
  assert.match(
    source,
    /You&apos;ve reached the end of your free preview!/,
  );
  assert.match(source, /Please sign in to continue chatting with EIVA\./);
  assert.match(source, /Sign in and save chat/);
  assert.match(source, /localStorage\.setItem\("guest_sync_pending", "true"\)/);
  assert.match(source, /\/chat\?sync_guest=true/);
  assert.doesNotMatch(source, /Sign in to save/);
});
