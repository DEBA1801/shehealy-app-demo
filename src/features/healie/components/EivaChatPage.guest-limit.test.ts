import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";

const source = readFileSync(
  join(process.cwd(), "src/features/healie/components/EivaChatPage.tsx"),
  "utf8",
);

test("guest EIVA preview allows 50 free user messages", () => {
  assert.match(source, /const GUEST_MESSAGE_LIMIT = 50;/);
  assert.doesNotMatch(source, /const GUEST_MESSAGE_LIMIT = 25;/);
});
