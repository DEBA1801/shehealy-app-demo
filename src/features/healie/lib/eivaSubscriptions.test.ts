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
const rejoinMigration = readFileSync(
  join(
    process.cwd(),
    "supabase/migrations/20260724140000_allow_scheduled_eiva_rejoin.sql",
  ),
  "utf8",
);
const subscriptionRoute = readFileSync(
  join(process.cwd(), "app/api/eiva/subscription/route.ts"),
  "utf8",
);
const recoveryMigration = readFileSync(
  join(
    process.cwd(),
    "supabase/migrations/20260724135000_add_eiva_payment_recovery.sql",
  ),
  "utf8",
);
const dailyMaintenanceRoute = readFileSync(
  join(process.cwd(), "app/api/internal/maintenance/daily/route.ts"),
  "utf8",
);
const vercelConfig = readFileSync(
  join(process.cwd(), "vercel.json"),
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
  assert.match(
    subscriptionService,
    /eventInsertError && eventInsertError\.code !== "23505"/,
  );
});

test("Razorpay cancellation sends a boolean and handles subscriptions without an active cycle", () => {
  assert.match(
    razorpay,
    /cancel_at_cycle_end:\s*params\.cancelAtCycleEnd[,\s]/,
  );
  assert.doesNotMatch(
    razorpay,
    /cancel_at_cycle_end:\s*params\.cancelAtCycleEnd\s*\?\s*1\s*:\s*0/,
  );
  assert.match(
    subscriptionService,
    /\["active", "pending"\]\.includes\(row\.status\)[\s\S]*Boolean\(row\.current_start && row\.current_end\)/,
  );
  assert.match(
    subscriptionService,
    /cancelRazorpaySubscription\(\{[\s\S]*cancelAtCycleEnd,[\s\S]*\}\)/,
  );
});

test("guest allowance is merged into the signed-in account", () => {
  assert.match(migration, /create or replace function public\.merge_eiva_guest_usage/);
  assert.match(migration, /greatest\(/);
  assert.match(migration, /merged_into_user_id/);
});

test("subscription email links to Healie plan management", () => {
  assert.match(subscriptionService, /manage_url: buildAppUrl\("\/healie\/profile"\)/);
});

test("cancellation and rejoin events queue idempotent lifecycle emails", () => {
  assert.match(subscriptionService, /queueSubscriptionCancelledEmail/);
  assert.match(subscriptionService, /queueSubscriptionRejoinedEmail/);
  assert.match(
    subscriptionService,
    /eiva-subscription-cancelled:\$\{params\.provider\.id\}/,
  );
  assert.match(
    subscriptionService,
    /eiva-subscription-rejoined:\$\{params\.provider\.id\}/,
  );
  assert.match(subscriptionService, /eventType === "subscription\.cancelled"/);
  assert.match(subscriptionService, /params\.provider\.notes\?\.rejoin === "true"/);
});

test("cancelled renewal can be replaced without charging the paid period twice", () => {
  assert.match(razorpay, /\.\.\.\(request\.startAt \? \{ start_at: request\.startAt \} : \{\}\)/);
  assert.match(subscriptionService, /rejoinEivaStandardSubscription/);
  assert.match(subscriptionService, /startAt: Math\.floor/);
  assert.match(subscriptionService, /paidThroughCancellation\.current_end/);
  assert.doesNotMatch(
    subscriptionService,
    /payment:\s*\{[\s\S]*?amount: EIVA_STANDARD_PLAN\.amountSubunits/,
  );
  assert.match(subscriptionRoute, /export async function PATCH/);
});

test("a scheduled-to-cancel subscription can coexist with one replacement mandate", () => {
  assert.match(
    rejoinMigration,
    /and cancel_at_cycle_end = false/,
  );
  assert.match(
    rejoinMigration,
    /drop index if exists public\.eiva_subscriptions_one_open_per_user/,
  );
});

test("failed renewals receive a bounded grace and recovery lifecycle", () => {
  assert.match(recoveryMigration, /payment_failed_at timestamptz/);
  assert.match(recoveryMigration, /grace_period_ends_at timestamptz/);
  assert.match(recoveryMigration, /recovery_cancel_at timestamptz/);
  assert.match(
    recoveryMigration,
    /status = 'pending'[\s\S]*grace_period_ends_at > timezone\('utc', now\(\)\)/,
  );
  assert.match(subscriptionService, /PAYMENT_GRACE_PERIOD_MS = 3/);
  assert.match(subscriptionService, /HALTED_RECOVERY_PERIOD_MS = 7/);
  assert.match(subscriptionService, /queueSubscriptionRecoveryEmail/);
  assert.match(subscriptionService, /reconcileEivaSubscriptions/);
});

test("payment recovery entitlement queries qualify output-column names", () => {
  assert.match(
    recoveryMigration,
    /select counter\.free_questions_used[\s\S]*from public\.eiva_usage_counters as counter/,
  );
  assert.doesNotMatch(
    recoveryMigration,
    /select free_questions_used\s+into v_used/,
  );
});

test("daily maintenance reconciles Razorpay before dispatching recovery email", () => {
  assert.match(dailyMaintenanceRoute, /reconcileEivaSubscriptions/);
  assert.match(dailyMaintenanceRoute, /dispatchPendingEmailNotifications/);
  assert.match(dailyMaintenanceRoute, /Bearer \$\{cronSecret\}/);
  assert.match(vercelConfig, /\/api\/internal\/maintenance\/daily/);
});
