import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";

const migration = readFileSync(
  join(
    process.cwd(),
    "supabase/migrations/20260720120000_add_eiva_standard_subscriptions.sql",
  ),
  "utf8",
);
const authenticatedRoute = readFileSync(
  join(process.cwd(), "app/api/chat/message/route.ts"),
  "utf8",
);
const guestRoute = readFileSync(
  join(process.cwd(), "app/api/guest/chat/route.ts"),
  "utf8",
);
const razorpay = readFileSync(
  join(process.cwd(), "src/shared/lib/payments/razorpay.ts"),
  "utf8",
);
const webhook = readFileSync(
  join(
    process.cwd(),
    "app/api/internal/payments/razorpay/webhook/route.ts",
  ),
  "utf8",
);
const provisioningScript = readFileSync(
  join(process.cwd(), "scripts/provision-eiva-standard-plan.mjs"),
  "utf8",
);
const subscriptionService = readFileSync(
  join(
    process.cwd(),
    "src/features/healie/lib/eivaSubscriptions.ts",
  ),
  "utf8",
);

test("Standard is stored as a ₹99 monthly EIVA plan", () => {
  assert.match(
    migration,
    /values \('standard', 'Standard', 9900, 'INR', 'monthly'\)/,
  );
  assert.match(migration, /create table if not exists public\.eiva_subscriptions/);
  assert.match(
    migration,
    /create table if not exists public\.eiva_subscription_payments/,
  );
  assert.match(provisioningScript, /period: "monthly"/);
  assert.match(provisioningScript, /name: "Standard"/);
  assert.match(provisioningScript, /amount: 9900/);
});

test("the free-question allowance is enforced transactionally", () => {
  assert.match(migration, /create or replace function public\.consume_eiva_question/);
  assert.match(migration, /pg_advisory_xact_lock/);
  assert.match(migration, /v_entitlement\.can_send_message/);
  assert.match(authenticatedRoute, /consumeEivaQuestion\(\{ userId: user\.id \}\)/);
  assert.match(guestRoute, /consumeEivaQuestion\(\{ guestToken: guest\.token \}\)/);
  assert.match(authenticatedRoute, /EIVA_SUBSCRIPTION_REQUIRED/);
  assert.match(guestRoute, /EIVA_SUBSCRIPTION_REQUIRED/);
});

test("Razorpay subscriptions use their required signature order", () => {
  assert.match(
    razorpay,
    /`\$\{params\.paymentId\}\|\$\{params\.subscriptionId\}`/,
  );
  assert.match(razorpay, /\/v1\/subscriptions/);
  assert.match(webhook, /event\.event\.startsWith\('subscription\.'\)/);
  assert.match(webhook, /handleEivaSubscriptionWebhook/);
});

test("guest allowance is merged into the signed-in account", () => {
  assert.match(migration, /create or replace function public\.merge_eiva_guest_usage/);
  assert.match(migration, /greatest\(/);
  assert.match(migration, /merged_into_user_id/);
});

test("subscription email links to Healie plan management", () => {
  assert.match(subscriptionService, /manage_url: buildAppUrl\("\/healie\/profile"\)/);
});
