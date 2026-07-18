import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const source = readFileSync(
  new URL("./adminAddHealer.ts", import.meta.url),
  "utf8",
);

test("admin-created healer availability is materialized for the public directory", () => {
  assert.match(
    source,
    /await ensureRecurringAvailabilitySlots\(\[userId\]\)/,
  );
});

test("admin-created healers invalidate public directory data", () => {
  assert.match(source, /invalidateHealerDirectoryCache\(\)/);
});
