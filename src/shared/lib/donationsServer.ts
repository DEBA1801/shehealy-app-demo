import { supabaseServer } from '@/lib/supabase-server';
import { withTimeout } from '@/lib/withTimeout';
import { logAdminAction } from '@/src/features/admin/lib/adminPortal';
import { sendDonationReceipt } from '@/src/shared/lib/donationEmail';
import {
  DonationValidationError,
  assertDonationPaymentMatches,
  normalizeDonationInput,
  type DonationStatus,
} from '@/src/shared/lib/donations';
import {
  createRazorpayOrder,
  fetchRazorpayPayment,
  getRazorpayKeyId,
  verifyRazorpayCheckoutSignature,
} from '@/src/shared/lib/payments/razorpay';

export type DonationRecord = {
  id: string;
  created_at: string;
  name: string;
  email: string;
  amount: number | string;
  currency: string;
  frequency: string;
  is_anonymous: boolean;
  message: string | null;
  payment_method: string;
  status: DonationStatus;
  razorpay_order_id: string | null;
  razorpay_payment_id: string | null;
  completed_at: string | null;
  failed_at: string | null;
  verified_amount: number | null;
  verified_currency: string | null;
  confirmed_by: string | null;
  manual_reference: string | null;
  failure_reason: string | null;
};

export class DonationServiceError extends Error {
  statusCode: number;

  constructor(message: string, statusCode = 400) {
    super(message);
    this.name = 'DonationServiceError';
    this.statusCode = statusCode;
  }
}

function toServiceError(error: unknown, fallback: string): DonationServiceError {
  if (error instanceof DonationServiceError) {
    return error;
  }

  if (error instanceof DonationValidationError) {
    return new DonationServiceError(error.message, 400);
  }

  return new DonationServiceError(fallback, 500);
}

async function loadDonation(donationId: string): Promise<DonationRecord> {
  const { data, error } = await withTimeout(
    (async () =>
      supabaseServer
        .from('donations')
        .select(
          'id, created_at, name, email, amount, currency, frequency, is_anonymous, message, payment_method, status, razorpay_order_id, razorpay_payment_id, completed_at, failed_at, verified_amount, verified_currency, confirmed_by, manual_reference, failure_reason',
        )
        .eq('id', donationId)
        .single())(),
    8000,
  );

  if (error || !data) {
    throw new DonationServiceError('Donation was not found.', 404);
  }

  return data as DonationRecord;
}

export async function listPublicDonations(): Promise<
  Array<Pick<
    DonationRecord,
    'id' | 'name' | 'amount' | 'currency' | 'message' | 'created_at' | 'is_anonymous'
  >>
> {
  const { data, error } = await withTimeout(
    (async () =>
      supabaseServer
        .from('donations')
        .select('id, name, amount, currency, message, created_at, is_anonymous')
        .eq('status', 'completed')
        .order('created_at', { ascending: false })
        .limit(30))(),
    8000,
  );

  if (error) {
    throw new DonationServiceError('Failed to load donations.', 500);
  }

  return (data ?? []) as Awaited<ReturnType<typeof listPublicDonations>>;
}

export async function createDonation(input: Parameters<typeof normalizeDonationInput>[0]) {
  const normalized = normalizeDonationInput(input);
  const { data, error } = await withTimeout(
    (async () =>
      supabaseServer
        .from('donations')
        .insert({
          name: normalized.name,
          email: normalized.email,
          amount: normalized.amount,
          currency: normalized.currency,
          frequency: normalized.frequency,
          is_anonymous: normalized.isAnonymous,
          message: normalized.message,
          payment_method: normalized.paymentMethod,
          status: 'pending',
        })
        .select('id, status')
        .single())(),
    8000,
  );

  if (error || !data) {
    throw new DonationServiceError('Failed to create donation.', 500);
  }

  if (normalized.paymentMethod === 'bank') {
    return {
      success: true as const,
      requiresRazorpay: false as const,
      donationId: data.id as string,
      status: 'pending' as const,
    };
  }

  try {
    const order = await createRazorpayOrder({
      amount: normalized.amountSubunits,
      currency: normalized.currency,
      receipt: data.id as string,
      notes: {
        donation_id: data.id as string,
      },
    });
    const { error: updateError } = await withTimeout(
      (async () =>
        supabaseServer
          .from('donations')
          .update({ razorpay_order_id: order.id })
          .eq('id', data.id)
          .eq('status', 'pending'))(),
      8000,
    );

    if (updateError) {
      throw updateError;
    }

    return {
      success: true as const,
      requiresRazorpay: true as const,
      keyId: getRazorpayKeyId(),
      order,
      donationId: data.id as string,
      status: 'pending' as const,
    };
  } catch (error) {
    await supabaseServer
      .from('donations')
      .update({
        status: 'failed',
        failed_at: new Date().toISOString(),
        failure_reason: 'razorpay_order_creation_failed',
      })
      .eq('id', data.id)
      .eq('status', 'pending');
    throw toServiceError(error, 'Unable to start the Razorpay payment.');
  }
}

export async function verifyDonationPayment(params: {
  donationId: string;
  paymentId: string;
  orderId: string;
  signature: string;
}): Promise<{ duplicate: boolean }> {
  const donation = await loadDonation(params.donationId);

  if (donation.razorpay_order_id !== params.orderId) {
    throw new DonationServiceError('The Razorpay order does not match this donation.', 409);
  }

  if (
    !verifyRazorpayCheckoutSignature({
      orderId: params.orderId,
      paymentId: params.paymentId,
      signature: params.signature,
    })
  ) {
    throw new DonationServiceError('Razorpay payment signature verification failed.', 400);
  }

  const payment = await fetchRazorpayPayment(params.paymentId);
  assertDonationPaymentMatches({
    donation,
    submittedOrderId: params.orderId,
    payment,
  });

  if (donation.status === 'completed') {
    return { duplicate: true };
  }

  if (donation.status !== 'pending') {
    throw new DonationServiceError('This donation can no longer be completed.', 409);
  }

  const now = new Date().toISOString();
  const { data, error } = await withTimeout(
    (async () =>
      supabaseServer
        .from('donations')
        .update({
          status: 'completed',
          razorpay_payment_id: params.paymentId,
          razorpay_signature: params.signature,
          completed_at: now,
          verified_amount: payment.amount,
          verified_currency: payment.currency?.toUpperCase(),
          failed_at: null,
          failure_reason: null,
        })
        .eq('id', donation.id)
        .eq('status', 'pending')
        .select('id')
        .maybeSingle())(),
    8000,
  );

  if (error) {
    throw new DonationServiceError('Failed to complete donation.', 500);
  }

  if (!data) {
    const current = await loadDonation(donation.id);

    if (
      current.status === 'completed' &&
      current.razorpay_payment_id === params.paymentId
    ) {
      return { duplicate: true };
    }

    throw new DonationServiceError('Donation status changed before verification.', 409);
  }

  void sendDonationReceipt({
    amount: Number(donation.amount),
    currency: donation.currency,
    email: donation.email,
    frequency: donation.frequency,
    name: donation.name,
  }).catch((error) => console.error('Failed to send donation receipt:', error));

  return { duplicate: false };
}

export async function listPendingBankDonations(): Promise<DonationRecord[]> {
  const { data, error } = await withTimeout(
    (async () =>
      supabaseServer
        .from('donations')
        .select(
          'id, created_at, name, email, amount, currency, frequency, is_anonymous, message, payment_method, status, razorpay_order_id, razorpay_payment_id, completed_at, failed_at, verified_amount, verified_currency, confirmed_by, manual_reference, failure_reason',
        )
        .eq('payment_method', 'bank')
        .eq('status', 'pending')
        .order('created_at', { ascending: true }))(),
    8000,
  );

  if (error) {
    throw new DonationServiceError('Failed to load pending bank transfers.', 500);
  }

  return (data ?? []) as DonationRecord[];
}

export async function resolveBankDonation(params: {
  action: 'confirm' | 'reject';
  adminUserId: string;
  donationId: string;
  reference: string | null;
  reason: string | null;
}): Promise<DonationRecord> {
  const donation = await loadDonation(params.donationId);

  if (donation.payment_method !== 'bank') {
    throw new DonationServiceError('Only bank-transfer donations can be resolved here.', 400);
  }

  if (donation.status !== 'pending') {
    throw new DonationServiceError('This bank transfer has already been resolved.', 409);
  }

  if (params.action === 'confirm' && !params.reference) {
    throw new DonationServiceError('A bank transfer reference is required.', 400);
  }

  if (params.action === 'reject' && !params.reason) {
    throw new DonationServiceError('A rejection reason is required.', 400);
  }

  const now = new Date().toISOString();
  const patch =
    params.action === 'confirm'
      ? {
          status: 'completed',
          completed_at: now,
          confirmed_by: params.adminUserId,
          manual_reference: params.reference,
          verified_amount: Math.round(Number(donation.amount) * 100),
          verified_currency: donation.currency,
          failed_at: null,
          failure_reason: null,
        }
      : {
          status: 'failed',
          failed_at: now,
          confirmed_by: params.adminUserId,
          failure_reason: params.reason,
        };
  const { data, error } = await withTimeout(
    (async () =>
      supabaseServer
        .from('donations')
        .update(patch)
        .eq('id', donation.id)
        .eq('status', 'pending')
        .select(
          'id, created_at, name, email, amount, currency, frequency, is_anonymous, message, payment_method, status, razorpay_order_id, razorpay_payment_id, completed_at, failed_at, verified_amount, verified_currency, confirmed_by, manual_reference, failure_reason',
        )
        .single())(),
    8000,
  );

  if (error || !data) {
    throw new DonationServiceError('Failed to resolve bank transfer.', 500);
  }

  await logAdminAction({
    adminUserId: params.adminUserId,
    actionType:
      params.action === 'confirm'
        ? 'donation_bank_transfer_confirmed'
        : 'donation_bank_transfer_rejected',
    entityType: 'donation',
    entityId: donation.id,
    targetUserId: null,
    reason: params.reason,
    metadata: {
      reference: params.reference,
      amount: Number(donation.amount),
      currency: donation.currency,
    },
  });

  if (params.action === 'confirm') {
    void sendDonationReceipt({
      amount: Number(donation.amount),
      currency: donation.currency,
      email: donation.email,
      frequency: donation.frequency,
      name: donation.name,
    }).catch((receiptError) =>
      console.error('Failed to send bank donation receipt:', receiptError),
    );
  }

  return data as DonationRecord;
}
