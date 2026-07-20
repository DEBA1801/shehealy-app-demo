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
import { queueEmailNotification } from "@/src/shared/lib/notifications";
import { buildAppUrl } from "@/src/shared/lib/notifications/config";
import { getUserDirectoryEntry } from "@/src/shared/lib/userDirectory";

const RAZORPAY_SUBSCRIPTION_TOTAL_COUNT = 120;
const OPEN_SUBSCRIPTION_STATUSES = [
  "created",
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
  created_at: string;
};

type RazorpaySubscriptionWebhook = {
  event?: string;
  payload?: {
    subscription?: { entity?: RazorpaySubscription };
    payment?: { entity?: RazorpayPayment & { invoice_id?: string | null } };
  };
};

function fromUnixTimestamp(value: number | null | undefined): string | null {
  return typeof value === "number"
    ? new Date(value * 1000).toISOString()
    : null;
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
          "id, user_id, plan_id, razorpay_subscription_id, razorpay_customer_id, status, current_start, current_end, charge_at, ended_at, cancel_at_cycle_end, paid_count, remaining_count, created_at",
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

async function getSubscriptionByProviderId(
  providerSubscriptionId: string,
): Promise<SubscriptionRow | null> {
  const { data, error } = await withTimeout(
    (async () =>
      supabaseServer
        .from("eiva_subscriptions")
        .select(
          "id, user_id, plan_id, razorpay_subscription_id, razorpay_customer_id, status, current_start, current_end, charge_at, ended_at, cancel_at_cycle_end, paid_count, remaining_count, created_at",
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
}): Promise<void> {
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
        })
        .eq("id", params.row.id))(),
    8000,
  );

  if (error) {
    throw new Error(error.message || "Failed to update the EIVA subscription.");
  }
}

async function queueSubscriptionStartedEmail(params: {
  row: SubscriptionRow;
  provider: RazorpaySubscription;
}): Promise<void> {
  if (!["authenticated", "active"].includes(params.provider.status)) {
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

  const plan = await getStandardPlan();
  const provider = await createRazorpaySubscription({
    planId: plan.razorpay_plan_id!,
    totalCount: RAZORPAY_SUBSCRIPTION_TOTAL_COUNT,
    notes: {
      shehealy_user_id: userId,
      plan_code: plan.code,
      plan_name: plan.name,
    },
  });
  const { error } = await withTimeout(
    (async () =>
      supabaseServer.from("eiva_subscriptions").insert({
        user_id: userId,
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
  };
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
  await persistProviderSubscription({ row, provider: verifiedProvider });
  await recordSubscriptionPayment({
    row,
    provider: verifiedProvider,
    payment: {
      id: params.paymentId,
      status: "captured",
      amount: EIVA_STANDARD_PLAN.amountSubunits,
      currency: EIVA_STANDARD_PLAN.currency,
    },
  });
  await queueSubscriptionStartedEmail({ row, provider: verifiedProvider });

  return getEivaEntitlement({ userId: params.userId });
}

export async function getEivaSubscriptionSummary(userId: string) {
  const [subscription, entitlement] = await Promise.all([
    getLatestSubscription(userId),
    getEivaEntitlement({ userId }),
  ]);

  return {
    plan: EIVA_STANDARD_PLAN,
    subscription: subscription
      ? {
          status: subscription.status,
          currentPeriodEnd: subscription.current_end,
          cancelAtCycleEnd: subscription.cancel_at_cycle_end,
        }
      : null,
    entitlement,
  };
}

export async function cancelEivaSubscription(userId: string) {
  const row = await getLatestSubscription(userId);

  if (!row || !["authenticated", "active", "pending"].includes(row.status)) {
    throw new Error("There is no active EIVA subscription to cancel.");
  }

  const provider = await cancelRazorpaySubscription({
    subscriptionId: row.razorpay_subscription_id,
    cancelAtCycleEnd: true,
  });
  await persistProviderSubscription({
    row,
    provider,
    cancelAtCycleEnd: true,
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

  if (eventInsertError) {
    throw new Error(
      eventInsertError.message || "Failed to record the Razorpay webhook.",
    );
  }

  try {
    const row = await getSubscriptionByProviderId(provider.id);

    if (row) {
      await persistProviderSubscription({ row, provider });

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
