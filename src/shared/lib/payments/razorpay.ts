import { createHmac, timingSafeEqual } from "crypto";

export type RazorpayOrder = {
  id: string;
  entity: "order";
  amount: number;
  amount_paid: number;
  amount_due: number;
  currency: string;
  receipt: string;
  status: string;
  attempts: number;
  notes?: Record<string, string>;
  created_at: number;
};

export type RazorpayPayment = {
  id?: string;
  entity?: "payment";
  amount?: number;
  currency?: string;
  status?: string;
  order_id?: string;
  method?: string | null;
  bank?: string | null;
  wallet?: string | null;
  vpa?: string | null;
  card_id?: string | null;
  card?: {
    last4?: string | null;
    network?: string | null;
    type?: string | null;
    issuer?: string | null;
  } | null;
  error_code?: string | null;
  error_description?: string | null;
};

export type RazorpayRefund = {
  id: string;
  entity?: "refund";
  amount: number;
  currency?: string;
  payment_id?: string;
  status?: string;
  speed_requested?: string | null;
  speed_processed?: string | null;
  receipt?: string | null;
  notes?: Record<string, string> | null;
  created_at?: number;
};

export type RazorpaySubscription = {
  id: string;
  entity: "subscription";
  plan_id: string;
  customer_id?: string | null;
  status:
    | "created"
    | "authenticated"
    | "active"
    | "pending"
    | "halted"
    | "paused"
    | "cancelled"
    | "completed"
    | "expired";
  current_start?: number | null;
  current_end?: number | null;
  ended_at?: number | null;
  charge_at?: number | null;
  paid_count?: number;
  remaining_count?: number | null;
  total_count?: number;
  short_url?: string | null;
  notes?: Record<string, string>;
};

type RazorpayOrderRequest = {
  amount: number;
  currency: string;
  receipt: string;
  notes?: Record<string, string>;
};

type RazorpayRefundRequest = {
  paymentId: string;
  amount: number | null;
  idempotencyKey: string;
};

type RazorpaySubscriptionRequest = {
  planId: string;
  totalCount: number;
  startAt?: number;
  notes: Record<string, string>;
};

type RazorpayConfig = {
  keyId: string;
  keySecret: string;
};

export class RazorpayApiError extends Error {
  status: number;
  payload: unknown;

  constructor(message: string, status: number, payload: unknown) {
    super(message);
    this.name = "RazorpayApiError";
    this.status = status;
    this.payload = payload;
  }
}

function getRazorpayConfig(): RazorpayConfig {
  const keyId = process.env.RAZORPAY_KEY_ID;
  const keySecret = process.env.RAZORPAY_KEY_SECRET;

  if (!keyId || !keySecret) {
    throw new Error("Missing Razorpay API credentials.");
  }

  return { keyId, keySecret };
}

export function getRazorpayKeyId(): string {
  return getRazorpayConfig().keyId;
}

function buildBasicAuthHeader(config: RazorpayConfig): string {
  return `Basic ${Buffer.from(`${config.keyId}:${config.keySecret}`).toString("base64")}`;
}

function getRazorpayErrorMessage(payload: unknown, fallback: string): string {
  if (
    payload &&
    typeof payload === "object" &&
    "error" in payload &&
    payload.error &&
    typeof payload.error === "object" &&
    "description" in payload.error &&
    typeof payload.error.description === "string"
  ) {
    return payload.error.description;
  }

  return fallback;
}

function createHmacHex(message: string, secret: string): string {
  return createHmac("sha256", secret).update(message).digest("hex");
}

function safeCompareHex(left: string, right: string): boolean {
  const leftBuffer = Buffer.from(left, "hex");
  const rightBuffer = Buffer.from(right, "hex");

  return (
    leftBuffer.length === rightBuffer.length &&
    timingSafeEqual(leftBuffer, rightBuffer)
  );
}

export async function createRazorpayOrder(
  request: RazorpayOrderRequest,
): Promise<RazorpayOrder> {
  const config = getRazorpayConfig();
  const response = await fetch("https://api.razorpay.com/v1/orders", {
    method: "POST",
    headers: {
      Authorization: buildBasicAuthHeader(config),
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      amount: request.amount,
      currency: request.currency,
      receipt: request.receipt,
      notes: request.notes,
    }),
  });

  const payload = (await response.json().catch(() => null)) as
    | (RazorpayOrder & { error?: { description?: string } })
    | null;

  if (!response.ok || !payload) {
    throw new RazorpayApiError(
      getRazorpayErrorMessage(payload, "Failed to create Razorpay order."),
      response.status,
      payload,
    );
  }

  return payload;
}

export async function createRazorpaySubscription(
  request: RazorpaySubscriptionRequest,
): Promise<RazorpaySubscription> {
  const config = getRazorpayConfig();
  const response = await fetch("https://api.razorpay.com/v1/subscriptions", {
    method: "POST",
    headers: {
      Authorization: buildBasicAuthHeader(config),
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      plan_id: request.planId,
      total_count: request.totalCount,
      quantity: 1,
      ...(request.startAt ? { start_at: request.startAt } : {}),
      customer_notify: true,
      notes: request.notes,
    }),
  });
  const payload = (await response.json().catch(() => null)) as
    | (RazorpaySubscription & { error?: { description?: string } })
    | null;

  if (!response.ok || !payload) {
    throw new RazorpayApiError(
      getRazorpayErrorMessage(
        payload,
        "Failed to create Razorpay subscription.",
      ),
      response.status,
      payload,
    );
  }

  return payload;
}

export async function fetchRazorpaySubscription(
  subscriptionId: string,
): Promise<RazorpaySubscription> {
  const config = getRazorpayConfig();
  const response = await fetch(
    `https://api.razorpay.com/v1/subscriptions/${encodeURIComponent(subscriptionId)}`,
    {
      method: "GET",
      headers: { Authorization: buildBasicAuthHeader(config) },
    },
  );
  const payload = (await response.json().catch(() => null)) as
    | (RazorpaySubscription & { error?: { description?: string } })
    | null;

  if (!response.ok || !payload) {
    throw new RazorpayApiError(
      getRazorpayErrorMessage(payload, "Failed to fetch Razorpay subscription."),
      response.status,
      payload,
    );
  }

  return payload;
}

export async function cancelRazorpaySubscription(params: {
  subscriptionId: string;
  cancelAtCycleEnd: boolean;
}): Promise<RazorpaySubscription> {
  const config = getRazorpayConfig();
  const response = await fetch(
    `https://api.razorpay.com/v1/subscriptions/${encodeURIComponent(params.subscriptionId)}/cancel`,
    {
      method: "POST",
      headers: {
        Authorization: buildBasicAuthHeader(config),
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        cancel_at_cycle_end: params.cancelAtCycleEnd,
      }),
    },
  );
  const payload = (await response.json().catch(() => null)) as
    | (RazorpaySubscription & { error?: { description?: string } })
    | null;

  if (!response.ok || !payload) {
    throw new RazorpayApiError(
      getRazorpayErrorMessage(payload, "Failed to cancel Razorpay subscription."),
      response.status,
      payload,
    );
  }

  return payload;
}

export async function fetchRazorpayPayment(
  paymentId: string,
): Promise<RazorpayPayment> {
  const config = getRazorpayConfig();
  const response = await fetch(
    `https://api.razorpay.com/v1/payments/${encodeURIComponent(paymentId)}`,
    {
      method: "GET",
      headers: {
        Authorization: buildBasicAuthHeader(config),
      },
    },
  );

  const payload = (await response.json().catch(() => null)) as
    | (RazorpayPayment & { error?: { description?: string } })
    | null;

  if (!response.ok || !payload) {
    throw new RazorpayApiError(
      getRazorpayErrorMessage(payload, "Failed to fetch Razorpay payment."),
      response.status,
      payload,
    );
  }

  return payload;
}

export async function fetchRazorpayPaymentRefunds(
  paymentId: string,
): Promise<RazorpayRefund[]> {
  const config = getRazorpayConfig();
  const response = await fetch(
    `https://api.razorpay.com/v1/payments/${encodeURIComponent(paymentId)}/refunds`,
    {
      method: "GET",
      headers: {
        Authorization: buildBasicAuthHeader(config),
      },
    },
  );

  const payload = (await response.json().catch(() => null)) as
    | { items?: RazorpayRefund[]; error?: { description?: string } }
    | RazorpayRefund[]
    | null;

  if (!response.ok || !payload) {
    throw new RazorpayApiError(
      getRazorpayErrorMessage(payload, "Failed to fetch Razorpay refunds."),
      response.status,
      payload,
    );
  }

  return Array.isArray(payload) ? payload : (payload.items ?? []);
}

export async function createRazorpayRefund(
  request: RazorpayRefundRequest,
): Promise<RazorpayRefund> {
  const config = getRazorpayConfig();
  const body =
    request.amount === null
      ? {}
      : {
          amount: request.amount,
        };
  const response = await fetch(
    `https://api.razorpay.com/v1/payments/${encodeURIComponent(request.paymentId)}/refund`,
    {
      method: "POST",
      headers: {
        Authorization: buildBasicAuthHeader(config),
        "Content-Type": "application/json",
        "X-Razorpay-Idempotency-Key": request.idempotencyKey,
      },
      body: JSON.stringify(body),
    },
  );

  const payload = (await response.json().catch(() => null)) as
    | (RazorpayRefund & { error?: { description?: string } })
    | null;

  if (!response.ok || !payload) {
    throw new RazorpayApiError(
      getRazorpayErrorMessage(payload, "Failed to create Razorpay refund."),
      response.status,
      payload,
    );
  }

  return payload;
}

export function verifyRazorpayCheckoutSignature(params: {
  orderId: string;
  paymentId: string;
  signature: string;
}): boolean {
  const expectedSignature = createHmacHex(
    `${params.orderId}|${params.paymentId}`,
    getRazorpayConfig().keySecret,
  );

  return safeCompareHex(expectedSignature, params.signature);
}

export function verifyRazorpaySubscriptionSignature(params: {
  subscriptionId: string;
  paymentId: string;
  signature: string;
}): boolean {
  const expectedSignature = createHmacHex(
    `${params.paymentId}|${params.subscriptionId}`,
    getRazorpayConfig().keySecret,
  );

  return safeCompareHex(expectedSignature, params.signature);
}

export function verifyRazorpayWebhookSignature(params: {
  rawBody: string;
  signature: string | null;
}): boolean {
  const webhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET;

  if (!webhookSecret) {
    throw new Error("Missing Razorpay webhook secret.");
  }

  if (!params.signature) {
    return false;
  }

  const expectedSignature = createHmacHex(params.rawBody, webhookSecret);
  return safeCompareHex(expectedSignature, params.signature);
}
