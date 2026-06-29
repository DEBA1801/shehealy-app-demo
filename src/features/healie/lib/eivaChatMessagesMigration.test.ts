import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";

function readMigration(): string {
  return readFileSync(
    join(
      process.cwd(),
      "supabase/migrations/20260629130000_fix_ai_chat_messages_sender_user_id_fk.sql",
    ),
    "utf8",
  ).toLowerCase();
}

test("EIVA chat message sender FK points to auth users", () => {
  const sql = readMigration();

  assert.match(sql, /drop constraint if exists ai_chat_messages_sender_user_id_fkey/);
  assert.match(sql, /foreign key \(sender_user_id\)/);
  assert.match(sql, /references auth\.users \(id\)/);
  assert.match(sql, /on delete set null/);
});

test("EIVA chat message sender FK repair clears legacy sender references", () => {
  const sql = readMigration();

  assert.match(sql, /update public\.ai_chat_messages/);
  assert.match(sql, /not exists \(/);
  assert.match(sql, /from auth\.users/);
  assert.match(sql, /sender_user_id = null/);
});
