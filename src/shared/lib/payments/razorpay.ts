import { createHmac, timingSafeEqual } from 'crypto';

export type RazorpayOrder = {
  id: string;
  entity: 'order';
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

type RazorpayOrderRequest = {
  amount: number;
  currency: string;
  receipt: string;
  notes?: Record<string, string>;
};

type RazorpayConfig = {
  keyId: string;
  keySecret: string;
};

function getRazorpayConfig(): RazorpayConfig {
  const keyId = process.env.RAZORPAY_KEY_ID;
  const keySecret = process.env.RAZORPAY_KEY_SECRET;

  if (!keyId || !keySecret) {
    throw new Error('Missing Razorpay API credentials.');
  }

  return { keyId, keySecret };
}

export function getRazorpayKeyId(): string {
  return getRazorpayConfig().keyId;
}

function buildBasicAuthHeader(config: RazorpayConfig): string {
  return `Basic ${Buffer.from(`${config.keyId}:${config.keySecret}`).toString('base64')}`;
}

function createHmacHex(message: string, secret: string): string {
  return createHmac('sha256', secret).update(message).digest('hex');
}

function safeCompareHex(left: string, right: string): boolean {
  const leftBuffer = Buffer.from(left, 'hex');
  const rightBuffer = Buffer.from(right, 'hex');

  return leftBuffer.length === rightBuffer.length && timingSafeEqual(leftBuffer, rightBuffer);
}

export async function createRazorpayOrder(
  request: RazorpayOrderRequest
): Promise<RazorpayOrder> {
  const config = getRazorpayConfig();
  const response = await fetch('https://api.razorpay.com/v1/orders', {
    method: 'POST',
    headers: {
      Authorization: buildBasicAuthHeader(config),
      'Content-Type': 'application/json',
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
    throw new Error(
      payload?.error?.description || 'Failed to create Razorpay order.'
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
    getRazorpayConfig().keySecret
  );

  return safeCompareHex(expectedSignature, params.signature);
}

export function verifyRazorpayWebhookSignature(params: {
  rawBody: string;
  signature: string | null;
}): boolean {
  const webhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET;

  if (!webhookSecret) {
    throw new Error('Missing Razorpay webhook secret.');
  }

  if (!params.signature) {
    return false;
  }

  const expectedSignature = createHmacHex(params.rawBody, webhookSecret);
  return safeCompareHex(expectedSignature, params.signature);
}
