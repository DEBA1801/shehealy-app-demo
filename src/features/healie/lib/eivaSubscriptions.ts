import { supabaseServer } from "@/lib/supabase-server";
import { withTimeout } from "@/lib/withTimeout";
import {
  EIVA_STANDARD_PLAN,
  getEivaEntitlement,
} from "@/src/features/healie/lib/eivaEntitlements";
import {
  cancelRazorpaySubscription,
  createRazorpaySubscription,
  fetchRazorpaySubscription,
  getRazorpayKeyId,
  verifyRazorpaySubscriptionSignature,
  verifyRazorpayWebhookSignature,
  type RazorpayPayment,
  type RazorpaySubscription,
} from "@/src/shared/lib/payments/razorpay";
import {
  dispatchEmailNotificationsByIds,
  queueEmailNotification,
} from "@/src/shared/lib/notifications";
import { buildAppUrl } from "@/src/shared/lib/notifications/config";
import { getUserDirectoryEntry } from "@/src/shared/lib/userDirectory";

const RAZORPAY_SUBSCRIPTION_TOTAL_COUNT = 120;
const PAYMENT_GRACE_PERIOD_MS = 3 * 24 * 60 * 60 * 1000;
const HALTED_RECOVERY_PERIOD_MS = 7 * 24 * 60 * 60 * 1000;
const OPEN_SUBSCRIPTION_STATUSES = [
  "created",
  "authenticated",
  "active",
  "pending",
  "halted",
  "paused",
] as const;
const AUTHORIZED_SUBSCRIPTION_STATUSES = [
  "authenticated",
  "active",
  "pending",
  "halted",
  "paused",
] as const;

type StandardPlanRow = {
  id: string;
  code: string;
  name: string;
  amount_subunits: number;
  currency: string;
  billing_interval: string;
  razorpay_plan_id: string | null;
};

type SubscriptionRow = {
  id: string;
  user_id: string;
  plan_id: string;
  razorpay_subscription_id: string;
  razorpay_customer_id: string | null;
  status: string;
  current_start: string | null;
  current_end: string | null;
  charge_at: string | null;
  ended_at: string | null;
  cancel_at_cycle_end: boolean;
  paid_count: number;
  remaining_count: number | null;
  payment_failed_at: string | null;
  grace_period_ends_at: string | null;
  halted_at: string | null;
  recovery_cancel_at: string | null;
  access_suspended_at: string | null;
  last_reconciled_at: string | null;
  created_at: string;
};

type RazorpaySubscriptionWebhook = {
  event?: string;
  created_at?: number;
  payload?: {
    subscription?: { entity?: RazorpaySubscription };
    payment?: { entity?: RazorpayPayment & { invoice_id?: string | null } };
  };
};

type SubscriptionRecoveryState = Pick<
  SubscriptionRow,
  | "payment_failed_at"
  | "grace_period_ends_at"
  | "halted_at"
  | "recovery_cancel_at"
  | "access_suspended_at"
>;

function fromUnixTimestamp(value: number | null | undefined): string | null {
  return typeof value === "number"
    ? new Date(value * 1000).toISOString()
    : null;
}

function addMilliseconds(value: string, milliseconds: number): string {
  return new Date(new Date(value).getTime() + milliseconds).toISOString();
}

function getRecoveryState(params: {
  row: SubscriptionRow;
  providerStatus: RazorpaySubscription["status"];
  observedAt: string;
}): SubscriptionRecoveryState {
  const { row, providerStatus, observedAt } = params;

  if (providerStatus === "pending") {
    const paymentFailedAt = row.payment_failed_at ?? observedAt;
    const gracePeriodEndsAt =
      row.grace_period_ends_at ??
      addMilliseconds(paymentFailedAt, PAYMENT_GRACE_PERIOD_MS);

    return {
      payment_failed_at: paymentFailedAt,
      grace_period_ends_at: gracePeriodEndsAt,
      halted_at: null,
      recovery_cancel_at: null,
      access_suspended_at:
        new Date(gracePeriodEndsAt).getTime() <= new Date(observedAt).getTime()
          ? (row.access_suspended_at ?? observedAt)
          : null,
    };
  }

  if (providerStatus === "halted") {
    const paymentFailedAt = row.payment_failed_at ?? observedAt;
    const haltedAt = row.halted_at ?? observedAt;

    return {
      payment_failed_at: paymentFailedAt,
      grace_period_ends_at: row.grace_period_ends_at,
      halted_at: haltedAt,
      recovery_cancel_at:
        row.recovery_cancel_at ??
        addMilliseconds(haltedAt, HALTED_RECOVERY_PERIOD_MS),
      access_suspended_at: row.access_suspended_at ?? observedAt,
    };
  }

  return {
    payment_failed_at: null,
    grace_period_ends_at: null,
    halted_at: null,
    recovery_cancel_at: null,
    access_suspended_at: null,
  };
}

function getConfiguredRazorpayPlanId(): string {
  const value = process.env.RAZORPAY_EIVA_STANDARD_PLAN_ID?.trim();

  if (!value) {
    throw new Error("Missing env var: RAZORPAY_EIVA_STANDARD_PLAN_ID");
  }

  return value;
}

async function getStandardPlan(): Promise<StandardPlanRow> {
  const { data, error } = await withTimeout(
    (async () =>
      supabaseServer
        .from("eiva_subscription_plans")
        .select(
          "id, code, name, amount_subunits, currency, billing_interval, razorpay_plan_id",
        )
        .eq("code", EIVA_STANDARD_PLAN.code)
        .eq("is_active", true)
        .single<StandardPlanRow>())(),
    8000,
  );

  if (error || !data) {
    throw new Error(error?.message || "The EIVA Standard plan is unavailable.");
  }

  const configuredPlanId = getConfiguredRazorpayPlanId();

  if (data.razorpay_plan_id !== configuredPlanId) {
    const { error: updateError } = await withTimeout(
      (async () =>
        supabaseServer
          .from("eiva_subscription_plans")
          .update({ razorpay_plan_id: configuredPlanId })
          .eq("id", data.id))(),
      8000,
    );

    if (updateError) {
      throw new Error(
        updateError.message || "Failed to configure the EIVA Standard plan.",
      );
    }
  }

  return { ...data, razorpay_plan_id: configuredPlanId };
}

async function getLatestSubscription(
  userId: string,
): Promise<SubscriptionRow | null> {
  const { data, error } = await withTimeout(
    (async () =>
      supabaseServer
        .from("eiva_subscriptions")
        .select(
          "id, user_id, plan_id, razorpay_subscription_id, razorpay_customer_id, status, current_start, current_end, charge_at, ended_at, cancel_at_cycle_end, paid_count, remaining_count, payment_failed_at, grace_period_ends_at, halted_at, recovery_cancel_at, access_suspended_at, last_reconciled_at, created_at",
        )
        .eq("user_id", userId)
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle<SubscriptionRow>())(),
    8000,
  );

  if (error) {
    throw new Error(error.message || "Failed to load the EIVA subscription.");
  }

  return data ?? null;
}

async function getUserSubscriptions(userId: string): Promise<SubscriptionRow[]> {
  const { data, error } = await withTimeout(
    (async () =>
      supabaseServer
        .from("eiva_subscriptions")
        .select(
          "id, user_id, plan_id, razorpay_subscription_id, razorpay_customer_id, status, current_start, current_end, charge_at, ended_at, cancel_at_cycle_end, paid_count, remaining_count, payment_failed_at, grace_period_ends_at, halted_at, recovery_cancel_at, access_suspended_at, last_reconciled_at, created_at",
        )
        .eq("user_id", userId)
        .order("created_at", { ascending: false })
        .limit(20)
        .returns<SubscriptionRow[]>())(),
    8000,
  );

  if (error) {
    throw new Error(error.message || "Failed to load the EIVA subscriptions.");
  }

  return data ?? [];
}

async function getSubscriptionByProviderId(
  providerSubscriptionId: string,
): Promise<SubscriptionRow | null> {
  const { data, error } = await withTimeout(
    (async () =>
      supabaseServer
        .from("eiva_subscriptions")
        .select(
          "id, user_id, plan_id, razorpay_subscription_id, razorpay_customer_id, status, current_start, current_end, charge_at, ended_at, cancel_at_cycle_end, paid_count, remaining_count, payment_failed_at, grace_period_ends_at, halted_at, recovery_cancel_at, access_suspended_at, last_reconciled_at, created_at",
        )
        .eq("razorpay_subscription_id", providerSubscriptionId)
        .maybeSingle<SubscriptionRow>())(),
    8000,
  );

  if (error) {
    throw new Error(error.message || "Failed to load the EIVA subscription.");
  }

  return data ?? null;
}

async function persistProviderSubscription(params: {
  row: SubscriptionRow;
  provider: RazorpaySubscription;
  cancelAtCycleEnd?: boolean;
  observedAt?: string;
  reconciled?: boolean;
}): Promise<SubscriptionRecoveryState> {
  const observedAt = params.observedAt ?? new Date().toISOString();
  const recoveryState = getRecoveryState({
    row: params.row,
    providerStatus: params.provider.status,
    observedAt,
  });
  const { error } = await withTimeout(
    (async () =>
      supabaseServer
        .from("eiva_subscriptions")
        .update({
          razorpay_customer_id: params.provider.customer_id ?? null,
          status: params.provider.status,
          current_start: fromUnixTimestamp(params.provider.current_start),
          current_end: fromUnixTimestamp(params.provider.current_end),
          charge_at: fromUnixTimestamp(params.provider.charge_at),
          ended_at: fromUnixTimestamp(params.provider.ended_at),
          cancel_at_cycle_end:
            params.cancelAtCycleEnd ?? params.row.cancel_at_cycle_end,
          paid_count: params.provider.paid_count ?? params.row.paid_count,
          remaining_count:
            params.provider.remaining_count ?? params.row.remaining_count,
          provider_payload: params.provider,
          ...recoveryState,
          last_reconciled_at: params.reconciled
            ? observedAt
            : params.row.last_reconciled_at,
        })
        .eq("id", params.row.id))(),
    8000,
  );

  if (error) {
    throw new Error(error.message || "Failed to update the EIVA subscription.");
  }

  return recoveryState;
}

async function queueSubscriptionStartedEmail(params: {
  row: SubscriptionRow;
  provider: RazorpaySubscription;
}): Promise<void> {
  if (
    params.provider.status !== "active" &&
    !(
      params.provider.status === "authenticated" &&
      params.provider.current_start
    )
  ) {
    return;
  }

  const contact = await getUserDirectoryEntry(params.row.user_id);

  if (!contact?.email) {
    return;
  }

  await queueEmailNotification({
    templateKey: "eiva_subscription_started",
    recipientRole: "healie",
    recipientUserId: params.row.user_id,
    toEmail: contact.email,
    payload: {
      healie_name: contact.full_name?.trim() || "there",
      plan_name: EIVA_STANDARD_PLAN.name,
      amount_subunits: EIVA_STANDARD_PLAN.amountSubunits,
      currency: EIVA_STANDARD_PLAN.currency,
      billing_interval: EIVA_STANDARD_PLAN.interval,
      subscription_id: params.provider.id,
      started_at:
        fromUnixTimestamp(params.provider.current_start) ??
        new Date().toISOString(),
      next_billing_at:
        fromUnixTimestamp(params.provider.charge_at) ??
        fromUnixTimestamp(params.provider.current_end),
      manage_url: buildAppUrl("/healie/profile"),
    },
    idempotencyKey: `eiva-subscription-started:${params.provider.id}`,
  });
}

function isScheduledRejoin(params: {
  row: SubscriptionRow;
  provider: RazorpaySubscription;
}): boolean {
  if (params.provider.notes?.rejoin === "true") {
    return true;
  }

  const chargeAt =
    fromUnixTimestamp(params.provider.charge_at) ?? params.row.charge_at;

  return (
    !params.row.current_start &&
    Boolean(chargeAt && new Date(chargeAt).getTime() > Date.now())
  );
}

async function dispatchSubscriptionEmail(
  recordId: string | null,
  event: "cancelled" | "rejoined",
): Promise<void> {
  if (!recordId) {
    return;
  }

  try {
    const result = await dispatchEmailNotificationsByIds([recordId]);

    if (result.failed > 0 || result.suppressed > 0) {
      console.warn(`The EIVA subscription ${event} email was not sent.`, {
        recordId,
        result,
      });
    }
  } catch (error) {
    // The subscription event has already succeeded. Keep the queued record for
    // the scheduled dispatcher instead of returning a misleading payment error.
    console.error(`Failed to dispatch the EIVA subscription ${event} email.`, {
      recordId,
      error,
    });
  }
}

async function queueSubscriptionRejoinedEmail(params: {
  row: SubscriptionRow;
  provider: RazorpaySubscription;
}): Promise<void> {
  if (
    !isScheduledRejoin(params) ||
    !AUTHORIZED_SUBSCRIPTION_STATUSES.includes(
      params.provider.status as (typeof AUTHORIZED_SUBSCRIPTION_STATUSES)[number],
    )
  ) {
    return;
  }

  const contact = await getUserDirectoryEntry(params.row.user_id);

  if (!contact?.email) {
    return;
  }

  const queued = await queueEmailNotification({
    templateKey: "eiva_subscription_rejoined",
    recipientRole: "healie",
    recipientUserId: params.row.user_id,
    toEmail: contact.email,
    payload: {
      healie_name: contact.full_name?.trim() || "there",
      plan_name: EIVA_STANDARD_PLAN.name,
      amount_subunits: EIVA_STANDARD_PLAN.amountSubunits,
      currency: EIVA_STANDARD_PLAN.currency,
      billing_interval: EIVA_STANDARD_PLAN.interval,
      subscription_id: params.provider.id,
      next_billing_at:
        fromUnixTimestamp(params.provider.charge_at) ?? params.row.charge_at,
      manage_url: buildAppUrl("/healie/profile"),
    },
    idempotencyKey: `eiva-subscription-rejoined:${params.provider.id}`,
  });
  await dispatchSubscriptionEmail(queued.recordId, "rejoined");
}

async function queueSubscriptionCancelledEmail(params: {
  row: SubscriptionRow;
  provider: RazorpaySubscription;
  cancelAtCycleEnd: boolean;
}): Promise<void> {
  const [contact, subscriptions] = await Promise.all([
    getUserDirectoryEntry(params.row.user_id),
    getUserSubscriptions(params.row.user_id),
  ]);

  if (!contact?.email) {
    return;
  }

  const now = Date.now();
  const providerCurrentEnd = fromUnixTimestamp(params.provider.current_end);
  const paidThroughDates = subscriptions
    .filter(
      (candidate) =>
        (candidate.id === params.row.id
          ? params.cancelAtCycleEnd
          : candidate.cancel_at_cycle_end) &&
        Boolean(candidate.current_end),
    )
    .map((candidate) => candidate.current_end!)
    .concat(
      params.cancelAtCycleEnd && providerCurrentEnd ? [providerCurrentEnd] : [],
    )
    .filter((value) => new Date(value).getTime() > now)
    .sort((left, right) => new Date(right).getTime() - new Date(left).getTime());

  const queued = await queueEmailNotification({
    templateKey: "eiva_subscription_cancelled",
    recipientRole: "healie",
    recipientUserId: params.row.user_id,
    toEmail: contact.email,
    payload: {
      healie_name: contact.full_name?.trim() || "there",
      plan_name: EIVA_STANDARD_PLAN.name,
      subscription_id: params.provider.id,
      access_ends_at: paidThroughDates[0] ?? null,
      manage_url: buildAppUrl("/healie/profile"),
    },
    idempotencyKey: `eiva-subscription-cancelled:${params.provider.id}`,
  });
  await dispatchSubscriptionEmail(queued.recordId, "cancelled");
}

async function queueSubscriptionRecoveryEmail(params: {
  row: SubscriptionRow;
  provider: RazorpaySubscription;
  recovery: SubscriptionRecoveryState;
}): Promise<void> {
  const previousStatus = params.row.status;
  const nextStatus = params.provider.status;
  const enteredPending = nextStatus === "pending" && previousStatus !== "pending";
  const enteredHalted = nextStatus === "halted" && previousStatus !== "halted";
  const recovered =
    ["pending", "halted"].includes(previousStatus) &&
    ["authenticated", "active"].includes(nextStatus);

  if (!enteredPending && !enteredHalted && !recovered) {
    return;
  }

  const contact = await getUserDirectoryEntry(params.row.user_id);

  if (!contact?.email) {
    return;
  }

  const common = {
    healie_name: contact.full_name?.trim() || "there",
    plan_name: EIVA_STANDARD_PLAN.name,
    manage_url: buildAppUrl("/healie/profile"),
  };

  if (enteredPending && params.recovery.grace_period_ends_at) {
    await queueEmailNotification({
      templateKey: "eiva_payment_pending",
      recipientRole: "healie",
      recipientUserId: params.row.user_id,
      toEmail: contact.email,
      payload: {
        ...common,
        grace_ends_at: params.recovery.grace_period_ends_at,
      },
      idempotencyKey: `eiva-payment-pending:${params.provider.id}:${params.recovery.payment_failed_at}`,
    });
    return;
  }

  if (enteredHalted && params.recovery.recovery_cancel_at) {
    await queueEmailNotification({
      templateKey: "eiva_payment_halted",
      recipientRole: "healie",
      recipientUserId: params.row.user_id,
      toEmail: contact.email,
      payload: {
        ...common,
        recovery_cancel_at: params.recovery.recovery_cancel_at,
      },
      idempotencyKey: `eiva-payment-halted:${params.provider.id}:${params.recovery.halted_at}`,
    });
    return;
  }

  if (recovered) {
    await queueEmailNotification({
      templateKey: "eiva_payment_recovered",
      recipientRole: "healie",
      recipientUserId: params.row.user_id,
      toEmail: contact.email,
      payload: common,
      idempotencyKey: `eiva-payment-recovered:${params.provider.id}:${params.row.payment_failed_at ?? params.row.halted_at ?? "unknown"}`,
    });
  }
}

async function recordSubscriptionPayment(params: {
  row: SubscriptionRow;
  provider: RazorpaySubscription;
  payment: RazorpayPayment & { invoice_id?: string | null };
}): Promise<void> {
  if (!params.payment.id) {
    return;
  }

  const { error } = await withTimeout(
    (async () =>
      supabaseServer.from("eiva_subscription_payments").upsert(
        {
          subscription_id: params.row.id,
          razorpay_payment_id: params.payment.id,
          razorpay_invoice_id: params.payment.invoice_id ?? null,
          status: params.payment.status ?? "captured",
          amount_subunits: params.payment.amount ?? null,
          currency: params.payment.currency ?? null,
          billing_period_start: fromUnixTimestamp(
            params.provider.current_start,
          ),
          billing_period_end: fromUnixTimestamp(params.provider.current_end),
          provider_payload: params.payment,
          paid_at: new Date().toISOString(),
        },
        { onConflict: "razorpay_payment_id" },
      ))(),
    8000,
  );

  if (error) {
    throw new Error(
      error.message || "Failed to record the EIVA subscription payment.",
    );
  }
}

async function createAndPersistStandardSubscription(params: {
  userId: string;
  startAt?: number;
}) {
  const plan = await getStandardPlan();
  const provider = await createRazorpaySubscription({
    planId: plan.razorpay_plan_id!,
    totalCount: RAZORPAY_SUBSCRIPTION_TOTAL_COUNT,
    startAt: params.startAt,
    notes: {
      shehealy_user_id: params.userId,
      plan_code: plan.code,
      plan_name: plan.name,
      ...(params.startAt ? { rejoin: "true" } : {}),
    },
  });
  const { error } = await withTimeout(
    (async () =>
      supabaseServer.from("eiva_subscriptions").insert({
        user_id: params.userId,
        plan_id: plan.id,
        razorpay_subscription_id: provider.id,
        razorpay_customer_id: provider.customer_id ?? null,
        status: provider.status,
        current_start: fromUnixTimestamp(provider.current_start),
        current_end: fromUnixTimestamp(provider.current_end),
        charge_at: fromUnixTimestamp(provider.charge_at),
        ended_at: fromUnixTimestamp(provider.ended_at),
        paid_count: provider.paid_count ?? 0,
        remaining_count: provider.remaining_count ?? null,
        provider_payload: provider,
      }))(),
    8000,
  );

  if (error) {
    throw new Error(error.message || "Failed to save the EIVA subscription.");
  }

  return {
    subscriptionId: provider.id,
    keyId: getRazorpayKeyId(),
    plan: EIVA_STANDARD_PLAN,
    status: provider.status,
    startsAt: fromUnixTimestamp(provider.charge_at) ?? null,
  };
}

export async function createEivaStandardSubscription(userId: string) {
  const existing = await getLatestSubscription(userId);

  if (
    existing &&
    OPEN_SUBSCRIPTION_STATUSES.includes(
      existing.status as (typeof OPEN_SUBSCRIPTION_STATUSES)[number],
    )
  ) {
    return {
      subscriptionId: existing.razorpay_subscription_id,
      keyId: getRazorpayKeyId(),
      plan: EIVA_STANDARD_PLAN,
      status: existing.status,
    };
  }

  return createAndPersistStandardSubscription({ userId });
}

export async function rejoinEivaStandardSubscription(userId: string) {
  const subscriptions = await getUserSubscriptions(userId);
  const now = Date.now();
  const paidThroughCancellation = subscriptions.find((subscription) => {
    const currentEnd = subscription.current_end
      ? new Date(subscription.current_end).getTime()
      : Number.NaN;

    return (
      subscription.cancel_at_cycle_end &&
      Number.isFinite(currentEnd) &&
      currentEnd > now &&
      [...OPEN_SUBSCRIPTION_STATUSES, "cancelled"].includes(
        subscription.status as
          | (typeof OPEN_SUBSCRIPTION_STATUSES)[number]
          | "cancelled",
      )
    );
  });

  if (!paidThroughCancellation?.current_end) {
    return createEivaStandardSubscription(userId);
  }

  const existingReplacement = subscriptions.find(
    (subscription) =>
      subscription.id !== paidThroughCancellation.id &&
      !subscription.cancel_at_cycle_end &&
      OPEN_SUBSCRIPTION_STATUSES.includes(
        subscription.status as (typeof OPEN_SUBSCRIPTION_STATUSES)[number],
      ),
  );

  if (existingReplacement) {
    return {
      subscriptionId: existingReplacement.razorpay_subscription_id,
      keyId: getRazorpayKeyId(),
      plan: EIVA_STANDARD_PLAN,
      status: existingReplacement.status,
      startsAt:
        existingReplacement.charge_at ?? paidThroughCancellation.current_end,
    };
  }

  return createAndPersistStandardSubscription({
    userId,
    startAt: Math.floor(new Date(paidThroughCancellation.current_end).getTime() / 1000),
  });
}

export async function verifyEivaSubscriptionCheckout(params: {
  userId: string;
  subscriptionId: string;
  paymentId: string;
  signature: string;
}) {
  const row = await getSubscriptionByProviderId(params.subscriptionId);

  if (!row || row.user_id !== params.userId) {
    throw new Error("The Razorpay subscription does not belong to this account.");
  }

  if (
    !verifyRazorpaySubscriptionSignature({
      subscriptionId: row.razorpay_subscription_id,
      paymentId: params.paymentId,
      signature: params.signature,
    })
  ) {
    throw new Error("Razorpay subscription signature verification failed.");
  }

  const provider = await fetchRazorpaySubscription(
    row.razorpay_subscription_id,
  );
  const verifiedProvider: RazorpaySubscription =
    provider.status === "created"
      ? { ...provider, status: "authenticated" }
      : provider;
  const recovery = await persistProviderSubscription({
    row,
    provider: verifiedProvider,
  });
  await queueSubscriptionRecoveryEmail({
    row,
    provider: verifiedProvider,
    recovery,
  });
  await queueSubscriptionStartedEmail({ row, provider: verifiedProvider });
  await queueSubscriptionRejoinedEmail({
    row,
    provider: verifiedProvider,
  });

  return getEivaEntitlement({ userId: params.userId });
}

export async function getEivaSubscriptionSummary(userId: string) {
  const [subscriptions, entitlement] = await Promise.all([
    getUserSubscriptions(userId),
    getEivaEntitlement({ userId }),
  ]);
  const now = Date.now();
  const paidThroughCancellation = subscriptions.find((candidate) => {
    const currentEnd = candidate.current_end
      ? new Date(candidate.current_end).getTime()
      : Number.NaN;

    return (
      candidate.cancel_at_cycle_end &&
      Number.isFinite(currentEnd) &&
      currentEnd > now
    );
  });
  const subscription = paidThroughCancellation ?? subscriptions[0] ?? null;
  const replacement = paidThroughCancellation
    ? subscriptions.find(
        (candidate) =>
          candidate.id !== paidThroughCancellation.id &&
          !candidate.cancel_at_cycle_end &&
          OPEN_SUBSCRIPTION_STATUSES.includes(
            candidate.status as (typeof OPEN_SUBSCRIPTION_STATUSES)[number],
          ),
      )
    : null;
  const renewalScheduled = Boolean(
    replacement &&
      AUTHORIZED_SUBSCRIPTION_STATUSES.includes(
        replacement.status as (typeof AUTHORIZED_SUBSCRIPTION_STATUSES)[number],
      ),
  );

  return {
    plan: EIVA_STANDARD_PLAN,
    subscription: subscription
      ? {
          status: subscription.status,
          currentPeriodEnd: subscription.current_end,
          cancelAtCycleEnd: subscription.cancel_at_cycle_end,
          renewalScheduled,
          renewalStartsAt:
            replacement?.charge_at ?? paidThroughCancellation?.current_end ?? null,
          paymentFailedAt: subscription.payment_failed_at,
          gracePeriodEndsAt: subscription.grace_period_ends_at,
          haltedAt: subscription.halted_at,
          recoveryCancelAt: subscription.recovery_cancel_at,
          accessSuspendedAt: subscription.access_suspended_at,
        }
      : null,
    recoveryCheckout:
      subscription && ["pending", "halted"].includes(subscription.status)
        ? {
            keyId: getRazorpayKeyId(),
            subscriptionId: subscription.razorpay_subscription_id,
          }
        : null,
    entitlement,
  };
}

export async function cancelEivaSubscription(userId: string) {
  const row = await getLatestSubscription(userId);

  if (
    !row ||
    !OPEN_SUBSCRIPTION_STATUSES.includes(
      row.status as (typeof OPEN_SUBSCRIPTION_STATUSES)[number],
    )
  ) {
    throw new Error("There is no active EIVA subscription to cancel.");
  }

  // Razorpay only permits cycle-end cancellation after a billing cycle has
  // started. Pre-active, paused, and halted subscriptions must be cancelled
  // immediately so that a future charge cannot be created.
  const cancelAtCycleEnd =
    ["active", "pending"].includes(row.status) &&
    Boolean(row.current_start && row.current_end);
  const provider = await cancelRazorpaySubscription({
    subscriptionId: row.razorpay_subscription_id,
    cancelAtCycleEnd,
  });
  await persistProviderSubscription({
    row,
    provider,
    cancelAtCycleEnd,
  });
  await queueSubscriptionCancelledEmail({
    row,
    provider,
    cancelAtCycleEnd,
  });

  return getEivaSubscriptionSummary(userId);
}

export async function handleEivaSubscriptionWebhook(params: {
  rawBody: string;
  signature: string | null;
  eventId: string | null;
}): Promise<{ processed: boolean; duplicate: boolean }> {
  if (
    !verifyRazorpayWebhookSignature({
      rawBody: params.rawBody,
      signature: params.signature,
    })
  ) {
    throw new Error("Invalid Razorpay webhook signature.");
  }

  const payload = JSON.parse(params.rawBody) as RazorpaySubscriptionWebhook;
  const eventType = payload.event;

  if (!eventType?.startsWith("subscription.")) {
    return { processed: false, duplicate: false };
  }

  const provider = payload.payload?.subscription?.entity;

  if (!provider?.id) {
    throw new Error("Razorpay subscription webhook payload is incomplete.");
  }

  const eventId = params.eventId ?? `${eventType}:${provider.id}`;
  const { error: eventInsertError } = await withTimeout(
    (async () =>
      supabaseServer.from("razorpay_webhook_events").insert({
        event_id: eventId,
        event_type: eventType,
        payload,
      }))(),
    8000,
  );

  if (eventInsertError?.code === "23505") {
    const { data: existingEvent, error: existingEventError } = await withTimeout(
      (async () =>
        supabaseServer
          .from("razorpay_webhook_events")
          .select("processed_at, processing_error")
          .eq("event_id", eventId)
          .maybeSingle<{
            processed_at: string | null;
            processing_error: string | null;
          }>())(),
      8000,
    );

    if (existingEventError) {
      throw new Error(
        existingEventError.message ||
          "Failed to load the existing Razorpay webhook.",
      );
    }

    if (
      !existingEvent ||
      existingEvent.processed_at ||
      !existingEvent.processing_error
    ) {
      return { processed: false, duplicate: true };
    }
  }

  if (eventInsertError && eventInsertError.code !== "23505") {
    throw new Error(
      eventInsertError.message || "Failed to record the Razorpay webhook.",
    );
  }

  try {
    const row = await getSubscriptionByProviderId(provider.id);

    if (row) {
      const recovery = await persistProviderSubscription({
        row,
        provider,
        observedAt: fromUnixTimestamp(payload.created_at) ?? undefined,
      });
      await queueSubscriptionRecoveryEmail({ row, provider, recovery });

      if (eventType === "subscription.charged") {
        const payment = payload.payload?.payment?.entity;
        if (payment) {
          await recordSubscriptionPayment({ row, provider, payment });
        }
      }

      if (
        eventType === "subscription.authenticated" ||
        eventType === "subscription.activated" ||
        eventType === "subscription.charged"
      ) {
        await queueSubscriptionStartedEmail({ row, provider });
        await queueSubscriptionRejoinedEmail({ row, provider });
      }

      if (eventType === "subscription.cancelled") {
        await queueSubscriptionCancelledEmail({
          row,
          provider,
          cancelAtCycleEnd: row.cancel_at_cycle_end,
        });
      }
    }

    const { error: processedError } = await withTimeout(
      (async () =>
        supabaseServer
          .from("razorpay_webhook_events")
          .update({
            processed_at: new Date().toISOString(),
            processing_error: null,
          })
          .eq("event_id", eventId))(),
      8000,
    );

    if (processedError) {
      throw new Error(
        processedError.message || "Failed to finish the Razorpay webhook.",
      );
    }

    return { processed: true, duplicate: false };
  } catch (error) {
    await supabaseServer
      .from("razorpay_webhook_events")
      .update({
        processing_error:
          error instanceof Error ? error.message : "Unknown webhook error.",
      })
      .eq("event_id", eventId);
    throw error;
  }
}

export async function reconcileEivaSubscriptions(params?: {
  batchSize?: number;
}): Promise<{
  checked: number;
  updated: number;
  cancelled: number;
  failed: number;
}> {
  const batchSize = Math.min(Math.max(params?.batchSize ?? 100, 1), 250);
  const { data, error } = await withTimeout(
    (async () =>
      supabaseServer
        .from("eiva_subscriptions")
        .select(
          "id, user_id, plan_id, razorpay_subscription_id, razorpay_customer_id, status, current_start, current_end, charge_at, ended_at, cancel_at_cycle_end, paid_count, remaining_count, payment_failed_at, grace_period_ends_at, halted_at, recovery_cancel_at, access_suspended_at, last_reconciled_at, created_at",
        )
        .in("status", [...OPEN_SUBSCRIPTION_STATUSES])
        .order("last_reconciled_at", { ascending: true, nullsFirst: true })
        .limit(batchSize))(),
    8000,
  );

  if (error) {
    throw new Error(
      error.message || "Failed to load EIVA subscriptions for reconciliation.",
    );
  }

  const rows = (data ?? []) as SubscriptionRow[];
  const result = { checked: rows.length, updated: 0, cancelled: 0, failed: 0 };

  for (const row of rows) {
    try {
      const observedAt = new Date().toISOString();
      let provider = await fetchRazorpaySubscription(
        row.razorpay_subscription_id,
      );
      let cancelledDuringReconciliation = false;
      const recovery = getRecoveryState({
        row,
        providerStatus: provider.status,
        observedAt,
      });

      if (
        provider.status === "halted" &&
        recovery.recovery_cancel_at &&
        new Date(recovery.recovery_cancel_at).getTime() <= Date.now()
      ) {
        provider = await cancelRazorpaySubscription({
          subscriptionId: row.razorpay_subscription_id,
          cancelAtCycleEnd: false,
        });
        cancelledDuringReconciliation = true;
        result.cancelled += 1;
      }

      const persistedRecovery = await persistProviderSubscription({
        row,
        provider,
        observedAt,
        reconciled: true,
      });
      await queueSubscriptionRecoveryEmail({
        row,
        provider,
        recovery: persistedRecovery,
      });
      if (cancelledDuringReconciliation) {
        await queueSubscriptionCancelledEmail({
          row,
          provider,
          cancelAtCycleEnd: false,
        });
      }
      result.updated += 1;
    } catch (error) {
      result.failed += 1;
      console.error("Failed to reconcile an EIVA subscription.", {
        subscriptionId: row.razorpay_subscription_id,
        error,
      });
    }
  }

  return result;
}
