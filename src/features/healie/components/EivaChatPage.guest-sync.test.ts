import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";

const chatPageSource = readFileSync(
  join(process.cwd(), "app/chat/page.tsx"),
  "utf8",
);
const chatComponentSource = readFileSync(
  join(process.cwd(), "src/features/healie/components/EivaChatPage.tsx"),
  "utf8",
);
const guestSyncRouteSource = readFileSync(
  join(process.cwd(), "app/api/chat/sync-guest/route.ts"),
  "utf8",
);

test("chat route preserves the guest-sync handoff query", () => {
  assert.match(chatPageSource, /sync_guest\?: string/);
  assert.match(
    chatPageSource,
    /resolvedSearchParams\?\.sync_guest === "true"/,
  );
  assert.match(chatPageSource, /search\.set\("sync_guest", "true"\)/);
});

test("guest sync can start from the return query and clears data only on success", () => {
  assert.match(
    chatComponentSource,
    /searchParams\.get\("sync_guest"\) === "true"/,
  );
  assert.match(
    chatComponentSource,
    /clientAuthedFetchJson<\{\s*chat_session_id\?: string;/,
  );
  assert.match(chatComponentSource, /if \(!syncData\.chat_session_id\)/);

  const successCleanupIndex = chatComponentSource.indexOf(
    'localStorage.removeItem("guest_chat_messages")',
  );
  const failedResponseIndex = chatComponentSource.indexOf(
    "if (!syncData.chat_session_id)",
  );

  assert.ok(successCleanupIndex > failedResponseIndex);
  assert.doesNotMatch(
    chatComponentSource,
    /finally \{\s*localStorage\.removeItem\("guest_sync_pending"\)/,
  );
});

test("stale guest sync state does not block a signed-in assessment or chat", () => {
  assert.match(chatComponentSource, /guestSyncAttemptedRef\.current = true/);
  assert.match(
    chatComponentSource,
    /if \(!guestMessagesRaw \|\| !guestAnswersRaw\) \{[\s\S]*localStorage\.removeItem\("guest_sync_pending"\)/,
  );
  assert.doesNotMatch(
    chatComponentSource,
    /We could not find the guest conversation to save/,
  );
  assert.match(
    chatComponentSource,
    /if \(!chatSessionId && !assessmentSessionId\) \{[\s\S]*router\.replace\("\/healie"\)/,
  );
});

test("guest sync saves assessment answers through canonical question mapping", () => {
  assert.match(
    guestSyncRouteSource,
    /import \{ saveAnswer \} from "@\/src\/features\/healie\/lib\/saveAnswer"/,
  );
  assert.match(guestSyncRouteSource, /saveAnswer\(\{/);
  assert.match(guestSyncRouteSource, /flow_version_id: flowVersionId/);
  assert.doesNotMatch(
    guestSyncRouteSource,
    /\.from\("assessment_answers"\)\s*\.insert/,
  );
});

test("guest sync normalizes nullable message metadata for database import", () => {
  assert.match(
    guestSyncRouteSource,
    /content_json: msg\.content_json \?\? \{\}/,
  );
  assert.match(
    guestSyncRouteSource,
    /escalation_recommended: msg\.escalation_recommended \?\? false/,
  );
});
