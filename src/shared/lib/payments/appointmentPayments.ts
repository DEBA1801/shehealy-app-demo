import { supabaseServer } from '@/lib/supabase-server';
import { withTimeout } from '@/lib/withTimeout';
import { invalidateHealerWorkspaceCache } from '@/src/features/healer/lib/healerWorkspaceCache';
import {
  formatHealerDisplayName,
  type HealerSalutation,
} from '@/src/shared/lib/healerName';
import {
  queueAppointmentRequestedNotification,
  queueAppointmentStatusChangedNotification,
  queueHealerAppointmentRequestedNotification,
  queueHealerAppointmentStatusChangedNotification,
  sendAdminWebhookNotification,
} from '@/src/shared/lib/notifications';
import { enqueueAppointmentGoogleCalendarSyncFromStatusChange } from '@/src/shared/lib/googleCalendarSync';
import {
  ensureAppointmentVideoRoom,
  getConsultationUrlPathForAppointment,
  shouldAttemptVideoRoomCreationForAppointment,
  type VideoConsultationAppointment,
} from '@/src/shared/lib/videoConsultations';
import {
  createRazorpayOrder,
  fetchRazorpayPayment,
  getRazorpayKeyId,
  verifyRazorpayCheckoutSignature,
  verifyRazorpayWebhookSignature,
  type RazorpayOrder,
  type RazorpayPayment,
} from '@/src/shared/lib/payments/razorpay';
import { calculateHealerEarningsSplit } from '@/src/shared/lib/payments/earningsSplit';
import { normalizeAppointmentPaymentCurrency } from '@/src/shared/lib/payments/currency';

export const PAYMENT_HOLD_MINUTES = 15;

export type AppointmentPaymentStatus =
  | 'order_created'
  | 'checkout_verified'
  | 'captured'
  | 'failed'
  | 'expired';

export type RazorpayCheckoutConfig = {
  provider: 'razorpay';
  key_id: string;
  order_id: string;
  amount: number;
  currency: string;
  name: string;
  description: string;
  prefill: {
    name: string;
    email: string;
    contact: string;
  };
  notes: Record<string, string>;
  timeout: number;
};

export type AppointmentPaymentCheckout = {
  checkout: RazorpayCheckoutConfig;
  expires_at: string;
};

export type AppointmentPaymentSummary = {
  provider: 'razorpay';
  status: AppointmentPaymentStatus;
  amount_subunits: number;
  base_amount_subunits: number | null;
  discount_amount_subunits: number | null;
  discount_coupon_code: string | null;
  currency: string;
  payment_source_label: string | null;
  razorpay_order_id: string;
  razorpay_payment_id: string | null;
  expires_at: string;
  captured_at: string | null;
  failed_at: string | null;
  created_at: string;
  updated_at: string;
};

type PaymentRecord = {
  id: string;
  appointment_id: string;
  healie_user_id: string;
  healer_user_id: string;
  status: AppointmentPaymentStatus;
  amount_subunits: number;
  currency: string;
  razorpay_order_id: string;
  razorpay_payment_id: string | null;
  payment_payload?: Record<string, unknown> | null;
  expires_at: string;
};

function buildEarningsSplitSnapshot(amountSubunits: number, calculatedAt: string) {
  return {
    ...calculateHealerEarningsSplit(amountSubunits),
    earnings_split_calculated_at: calculatedAt,
  };
}

type PaymentAppointmentRecord = {
  id: string;
  healie_user_id: string;
  healer_user_id: string;
  slot_id: string | null;
  starts_at: string;
  ends_at: string | null;
  mode: string;
  status: string;
  price_amount: number | null;
  base_price_amount: number | null;
  discount_coupon_id: string | null;
  discount_coupon_code: string | null;
  discount_type: string | null;
  discount_value: number | null;
  discount_amount: number | null;
  final_price_amount: number | null;
};

export type ExpirePendingPaymentHoldsResult = {
  expiredCount: number;
  releasedHealerUserIds: string[];
};

export type ManualAppointmentPaymentCaptureResult = {
  appointmentId: string;
  healieUserId: string;
  healerUserId: string;
  paymentId: string;
  razorpayOrderId: string;
  razorpayPaymentId: string | null;
  amountSubunits: number;
  currency: string;
  previousAppointmentStatus: string;
  nextAppointmentStatus: string;
};

type AppointmentPaymentSummaryRow = Omit<
  AppointmentPaymentSummary,
  'payment_source_label'
> & {
  payment_payload: RazorpayPayment | Record<string, unknown> | null;
};

type AppointmentPaymentSummaryByAppointmentRow = AppointmentPaymentSummaryRow & {
  appointment_id: string;
};

type RazorpayWebhookPayload = {
  event?: string;
  payload?: {
    payment?: {
      entity?: RazorpayPayment;
    };
    order?: {
      entity?: {
        id?: string;
        status?: string;
      };
    };
  };
};

function getPaymentExpiry(): string {
  return new Date(Date.now() + PAYMENT_HOLD_MINUTES * 60_000).toISOString();
}

function buildReceipt(appointmentId: string): string {
  return `appt_${appointmentId.replace(/-/g, '').slice(0, 35)}`;
}

function paymentAppointmentToVideoConsultationAppointment(
  appointment: PaymentAppointmentRecord
): VideoConsultationAppointment {
  return {
    id: appointment.id,
    healie_user_id: appointment.healie_user_id,
    healer_user_id: appointment.healer_user_id,
    mode: appointment.mode as VideoConsultationAppointment['mode'],
    status: appointment.status as VideoConsultationAppointment['status'],
    starts_at: appointment.starts_at,
    ends_at: appointment.ends_at,
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value && typeof value === 'object' && !Array.isArray(value));
}

function getStringField(source: Record<string, unknown>, key: string): string | null {
  const value = source[key];
  return typeof value === 'string' && value.trim() ? value.trim() : null;
}

function toDisplayText(value: string): string {
  return value
    .replace(/_/g, ' ')
    .split(' ')
    .filter(Boolean)
    .map((part) => `${part.charAt(0).toUpperCase()}${part.slice(1).toLowerCase()}`)
    .join(' ');
}

function formatCardPaymentSource(payload: Record<string, unknown>): string {
  const card = isRecord(payload.card) ? payload.card : null;
  const network = card ? getStringField(card, 'network') : null;
  const type = card ? getStringField(card, 'type') : null;
  const rawLast4 = card ? getStringField(card, 'last4') : null;
  const last4 = rawLast4?.replace(/\D/g, '').slice(-4) ?? null;
  const descriptor = [network, type ? `${toDisplayText(type)} card` : 'card']
    .filter(Boolean)
    .join(' ');

  return last4 && last4.length === 4
    ? `${descriptor} ending ${last4}`
    : toDisplayText(descriptor || 'card');
}

function maskVpa(value: string): string {
  const [name, handle] = value.split('@');

  if (!name || !handle) {
    return 'masked VPA';
  }

  const visiblePrefix = name.slice(0, Math.min(2, name.length));
  return `${visiblePrefix}${'*'.repeat(Math.max(3, Math.min(6, name.length - visiblePrefix.length)))}@${handle}`;
}

function formatRazorpayPaymentSource(payload: unknown): string | null {
  if (!isRecord(payload)) {
    return null;
  }

  const method = getStringField(payload, 'method');

  if (!method) {
    return null;
  }

  switch (method) {
    case 'card':
      return formatCardPaymentSource(payload);
    case 'upi': {
      const vpa = getStringField(payload, 'vpa');
      return vpa ? `UPI - ${maskVpa(vpa)}` : 'UPI';
    }
    case 'netbanking': {
      const bank = getStringField(payload, 'bank');
      return bank ? `Netbanking - ${bank}` : 'Netbanking';
    }
    case 'wallet': {
      const wallet = getStringField(payload, 'wallet');
      return wallet ? `Wallet - ${toDisplayText(wallet)}` : 'Wallet';
    }
    case 'emi':
      return `EMI - ${formatCardPaymentSource(payload)}`;
    case 'cardless_emi':
      return 'Cardless EMI';
    case 'paylater':
      return 'Pay later';
    case 'bank_transfer':
      return 'Bank transfer';
    case 'nach':
      return 'NACH';
    default:
      return toDisplayText(method);
  }
}

function isMissingAppointmentPaymentsTableError(error: {
  code?: string | null;
  message?: string | null;
  details?: string | null;
} | null): boolean {
  const combinedMessage = `${error?.message ?? ''} ${error?.details ?? ''}`.toLowerCase();

  return (
    error?.code === '42P01' ||
    (combinedMessage.includes('appointment_payments') &&
      (combinedMessage.includes('does not exist') ||
        combinedMessage.includes('schema cache') ||
        combinedMessage.includes('could not find')))
  );
}

export function amountToSubunits(amount: number): number {
  return Math.round(amount * 100);
}

export async function createAppointmentPayment(params: {
  appointmentId: string;
  healieUserId: string;
  healerUserId: string;
  healieName: string;
  healieEmail: string | null;
  healiePhone: string | null;
  healerName: string;
  amount: number;
  baseAmount?: number | null;
  discountAmount?: number | null;
  discountCouponId?: string | null;
  discountCouponCode?: string | null;
  currency: string | null;
}): Promise<AppointmentPaymentCheckout> {
  const amountSubunits = amountToSubunits(params.amount);
  const baseAmountSubunits =
    typeof params.baseAmount === 'number' ? amountToSubunits(params.baseAmount) : null;
  const discountAmountSubunits =
    typeof params.discountAmount === 'number'
      ? amountToSubunits(params.discountAmount)
      : null;
  const currency = normalizeAppointmentPaymentCurrency(params.currency);
  const receipt = buildReceipt(params.appointmentId);
  const expiresAt = getPaymentExpiry();
  const notes = {
    appointment_id: params.appointmentId,
    healie_user_id: params.healieUserId,
    healer_user_id: params.healerUserId,
  };
  const order = await createRazorpayOrder({
    amount: amountSubunits,
    currency,
    receipt,
    notes,
  });

  const { error } = await withTimeout(
    (async () =>
      supabaseServer.from('appointment_payments').insert({
        appointment_id: params.appointmentId,
        healie_user_id: params.healieUserId,
        healer_user_id: params.healerUserId,
        provider: 'razorpay',
        status: 'order_created',
        amount_subunits: amountSubunits,
        base_amount_subunits: baseAmountSubunits,
        discount_amount_subunits: discountAmountSubunits,
        discount_coupon_id: params.discountCouponId ?? null,
        discount_coupon_code: params.discountCouponCode ?? null,
        currency,
        razorpay_order_id: order.id,
        receipt,
        order_payload: order,
        expires_at: expiresAt,
      }))(),
    8000
  );

  if (error) {
    throw new Error(error.message || 'Failed to store the Razorpay order.');
  }

  return {
    expires_at: expiresAt,
    checkout: {
      provider: 'razorpay',
      key_id: getRazorpayKeyId(),
      order_id: order.id,
      amount: amountSubunits,
      currency,
      name: 'SheHealy',
      description: `Consultation with ${params.healerName}`,
      prefill: {
        name: params.healieName,
        email: params.healieEmail ?? '',
        contact: params.healiePhone ?? '',
      },
      notes,
      timeout: PAYMENT_HOLD_MINUTES * 60,
    },
  };
}

async function getLatestPaymentByAppointment(
  appointmentId: string
): Promise<PaymentRecord | null> {
  const { data, error } = await withTimeout(
    (async () =>
      supabaseServer
        .from('appointment_payments')
        .select(
          'id, appointment_id, healie_user_id, healer_user_id, status, amount_subunits, currency, razorpay_order_id, razorpay_payment_id, payment_payload, expires_at'
        )
        .eq('appointment_id', appointmentId)
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle<PaymentRecord>())(),
    8000
  );

  if (error) {
    throw new Error(error.message || 'Failed to load appointment payment.');
  }

  return data ?? null;
}

async function ensureManualCaptureSlotAvailable(
  appointment: PaymentAppointmentRecord
): Promise<void> {
  if (!appointment.slot_id) {
    return;
  }

  const { data: conflictingAppointment, error: conflictError } = await withTimeout(
    (async () =>
      supabaseServer
        .from('appointments')
        .select('id')
        .eq('slot_id', appointment.slot_id)
        .neq('id', appointment.id)
        .in('status', ['payment_pending', 'requested', 'confirmed', 'completed'])
        .limit(1)
        .maybeSingle<{ id: string }>())(),
    8000
  );

  if (conflictError) {
    throw new Error(conflictError.message || 'Failed to check appointment slot conflicts.');
  }

  if (conflictingAppointment) {
    throw new Error('This appointment slot has already been booked by another appointment.');
  }

  const { data: slot, error: slotError } = await withTimeout(
    (async () =>
      supabaseServer
        .from('healer_availability_slots')
        .select('id, status')
        .eq('id', appointment.slot_id)
        .eq('healer_user_id', appointment.healer_user_id)
        .maybeSingle<{ id: string; status: string | null }>())(),
    8000
  );

  if (slotError) {
    throw new Error(slotError.message || 'Failed to load appointment slot.');
  }

  if (!slot) {
    throw new Error('The appointment slot could not be found.');
  }

  if (slot.status !== 'available' && slot.status !== 'booked') {
    throw new Error('The appointment slot is not available for manual payment recovery.');
  }

  if (slot.status === 'booked') {
    return;
  }

  const { error: slotUpdateError } = await withTimeout(
    (async () =>
      supabaseServer
        .from('healer_availability_slots')
        .update({ status: 'booked' })
        .eq('id', appointment.slot_id)
        .eq('healer_user_id', appointment.healer_user_id)
        .eq('status', 'available'))(),
    8000
  );

  if (slotUpdateError) {
    throw new Error(slotUpdateError.message || 'Failed to reserve recovered payment slot.');
  }
}

export async function captureAppointmentPaymentManually(params: {
  appointmentId: string;
  razorpayPaymentId?: string | null;
  paymentPayload: Record<string, unknown>;
}): Promise<ManualAppointmentPaymentCaptureResult> {
  const appointmentId = params.appointmentId.trim();

  if (!appointmentId) {
    throw new Error('appointment_id is required.');
  }

  const payment = await getLatestPaymentByAppointment(appointmentId);

  if (!payment) {
    throw new Error('No payment record was found for this appointment.');
  }

  if (payment.status === 'captured') {
    throw new Error('This payment is already marked as captured.');
  }

  const appointment = await loadPaymentAppointment(payment.appointment_id);

  if (!appointment) {
    throw new Error('appointment_id was not found.');
  }

  if (
    ![
      'payment_pending',
      'requested',
      'confirmed',
      'payment_failed',
      'payment_expired',
    ].includes(appointment.status)
  ) {
    throw new Error(
      'Manual payment confirmation is available only for active or recoverable paid appointments.'
    );
  }

  const normalizedPaymentId = params.razorpayPaymentId?.trim() || null;

  if (
    normalizedPaymentId &&
    payment.razorpay_payment_id &&
    payment.razorpay_payment_id !== normalizedPaymentId
  ) {
    throw new Error('The provided Razorpay payment ID does not match the existing payment.');
  }

  if (appointment.status === 'payment_failed' || appointment.status === 'payment_expired') {
    await ensureManualCaptureSlotAvailable(appointment);
  }

  const nowIso = new Date().toISOString();
  const capturedPaymentId = normalizedPaymentId ?? payment.razorpay_payment_id;
  const paymentPayload = isRecord(payment.payment_payload)
    ? {
        ...payment.payment_payload,
        manual_capture: params.paymentPayload,
      }
    : {
        manual_capture: params.paymentPayload,
      };
  const { error: paymentUpdateError } = await withTimeout(
    (async () =>
      supabaseServer
        .from('appointment_payments')
        .update({
          status: 'captured',
          razorpay_payment_id: capturedPaymentId,
          payment_payload: paymentPayload,
          captured_at: nowIso,
          ...buildEarningsSplitSnapshot(payment.amount_subunits, nowIso),
          updated_at: nowIso,
        })
        .eq('id', payment.id))(),
    8000
  );

  if (paymentUpdateError) {
    throw new Error(paymentUpdateError.message || 'Failed to mark payment as captured.');
  }

  let nextAppointmentStatus = appointment.status;

  if (
    ['payment_pending', 'requested', 'payment_failed', 'payment_expired'].includes(
      appointment.status
    )
  ) {
    const { error: appointmentUpdateError } = await withTimeout(
      (async () =>
        supabaseServer
          .from('appointments')
          .update({
            status: 'confirmed',
            updated_at: nowIso,
          })
          .eq('id', appointment.id)
          .in('status', ['payment_pending', 'requested', 'payment_failed', 'payment_expired']))(),
      8000
    );

    if (appointmentUpdateError) {
      throw new Error(
        appointmentUpdateError.message || 'Failed to confirm manually paid appointment.'
      );
    }

    nextAppointmentStatus = 'confirmed';
  }

  invalidateHealerWorkspaceCache(appointment.healer_user_id);

  if (nextAppointmentStatus === 'confirmed' && appointment.status !== 'confirmed') {
    await queueConfirmedNotifications({
      appointment,
      previousStatus: appointment.status,
    });

    try {
      await enqueueAppointmentGoogleCalendarSyncFromStatusChange({
        appointmentId: appointment.id,
        healerUserId: appointment.healer_user_id,
        previousStatus: appointment.status,
        nextStatus: nextAppointmentStatus,
      });
    } catch (calendarSyncError) {
      console.error('Failed to queue Google Calendar manual payment sync.', {
        appointmentId: appointment.id,
        error:
          calendarSyncError instanceof Error
            ? calendarSyncError.message
            : 'Unknown Google Calendar sync error.',
      });
    }
  }

  return {
    appointmentId: appointment.id,
    healieUserId: appointment.healie_user_id,
    healerUserId: appointment.healer_user_id,
    paymentId: payment.id,
    razorpayOrderId: payment.razorpay_order_id,
    razorpayPaymentId: capturedPaymentId,
    amountSubunits: payment.amount_subunits,
    currency: payment.currency,
    previousAppointmentStatus: appointment.status,
    nextAppointmentStatus,
  };
}

async function getPaymentByRazorpayOrderId(
  orderId: string
): Promise<PaymentRecord | null> {
  const { data, error } = await withTimeout(
    (async () =>
      supabaseServer
        .from('appointment_payments')
        .select(
          'id, appointment_id, healie_user_id, healer_user_id, status, amount_subunits, currency, razorpay_order_id, razorpay_payment_id, expires_at'
        )
        .eq('razorpay_order_id', orderId)
        .maybeSingle<PaymentRecord>())(),
    8000
  );

  if (error) {
    throw new Error(error.message || 'Failed to load Razorpay payment record.');
  }

  return data ?? null;
}

export async function hasCapturedAppointmentPayment(
  appointmentId: string
): Promise<boolean> {
  const payment = await getLatestPaymentByAppointment(appointmentId);
  return payment?.status === 'captured';
}

export async function isAppointmentPaymentCapturedOrNotRequired(
  appointmentId: string
): Promise<boolean> {
  const payment = await getLatestPaymentByAppointment(appointmentId);
  return !payment || payment.status === 'captured';
}

export async function getLatestAppointmentPaymentSummary(params: {
  appointmentId: string;
  healieUserId: string;
}): Promise<AppointmentPaymentSummary | null> {
  const { data, error } = await withTimeout(
    (async () =>
      supabaseServer
        .from('appointment_payments')
        .select(
          'provider, status, amount_subunits, base_amount_subunits, discount_amount_subunits, discount_coupon_code, currency, razorpay_order_id, razorpay_payment_id, payment_payload, expires_at, captured_at, failed_at, created_at, updated_at'
        )
        .eq('appointment_id', params.appointmentId)
        .eq('healie_user_id', params.healieUserId)
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle<AppointmentPaymentSummaryRow>())(),
    8000
  );

  if (error) {
    if (isMissingAppointmentPaymentsTableError(error)) {
      return null;
    }

    throw new Error(error.message || 'Failed to load appointment payment.');
  }

  if (!data) {
    return null;
  }

  const { payment_payload: paymentPayload, ...summary } = data;

  return {
    ...summary,
    payment_source_label: formatRazorpayPaymentSource(paymentPayload),
  };
}

export async function getLatestAppointmentPaymentSummaryMap(params: {
  appointmentIds: string[];
  healerUserId?: string;
  healieUserId?: string;
}): Promise<Map<string, AppointmentPaymentSummary>> {
  const appointmentIds = [...new Set(params.appointmentIds)].filter(Boolean);

  if (appointmentIds.length === 0) {
    return new Map();
  }

  let query = supabaseServer
    .from('appointment_payments')
    .select(
      'appointment_id, provider, status, amount_subunits, base_amount_subunits, discount_amount_subunits, discount_coupon_code, currency, razorpay_order_id, razorpay_payment_id, payment_payload, expires_at, captured_at, failed_at, created_at, updated_at'
    )
    .in('appointment_id', appointmentIds)
    .order('created_at', { ascending: false });

  const providerUserId = params.healerUserId;

  if (providerUserId) {
    query = query.eq('healer_user_id', providerUserId);
  }

  if (params.healieUserId) {
    query = query.eq('healie_user_id', params.healieUserId);
  }

  const { data, error } = await withTimeout((async () => query)(), 8000);

  if (error) {
    if (isMissingAppointmentPaymentsTableError(error)) {
      return new Map();
    }

    throw new Error(error.message || 'Failed to load appointment payments.');
  }

  const result = new Map<string, AppointmentPaymentSummary>();

  for (const row of (data ?? []) as AppointmentPaymentSummaryByAppointmentRow[]) {
    if (result.has(row.appointment_id)) {
      continue;
    }

    const { appointment_id: _appointmentId, payment_payload: paymentPayload, ...summary } = row;
    result.set(row.appointment_id, {
      ...summary,
      payment_source_label: formatRazorpayPaymentSource(paymentPayload),
    });
  }

  return result;
}

export async function verifyAppointmentCheckoutPayment(params: {
  appointmentId: string;
  healieUserId: string;
  razorpayPaymentId: string;
  razorpayOrderId: string;
  razorpaySignature: string;
}): Promise<void> {
  const payment = await getLatestPaymentByAppointment(params.appointmentId);

  if (!payment || payment.healie_user_id !== params.healieUserId) {
    throw new Error('payment was not found for this appointment.');
  }

  if (payment.razorpay_order_id !== params.razorpayOrderId) {
    throw new Error('Razorpay order does not match this appointment.');
  }

  if (new Date(payment.expires_at).getTime() <= Date.now()) {
    throw new Error('This payment hold has expired. Please choose the slot again.');
  }

  const isValidSignature = verifyRazorpayCheckoutSignature({
    orderId: payment.razorpay_order_id,
    paymentId: params.razorpayPaymentId,
    signature: params.razorpaySignature,
  });

  if (!isValidSignature) {
    throw new Error('Razorpay payment signature verification failed.');
  }

  let paymentPayload: RazorpayPayment | Record<string, unknown> = {
    id: params.razorpayPaymentId,
    order_id: params.razorpayOrderId,
  };

  try {
    paymentPayload = await fetchRazorpayPayment(params.razorpayPaymentId);
  } catch (error) {
    console.warn('Unable to fetch Razorpay payment source details.', error);
  }

  const nowIso = new Date().toISOString();
  const { error: paymentError } = await withTimeout(
    (async () =>
      supabaseServer
        .from('appointment_payments')
        .update({
          status: 'checkout_verified',
          razorpay_payment_id: params.razorpayPaymentId,
          razorpay_signature: params.razorpaySignature,
          payment_payload: paymentPayload,
          signature_verified_at: nowIso,
          updated_at: nowIso,
        })
        .eq('id', payment.id)
        .in('status', ['order_created', 'checkout_verified']))(),
    8000
  );

  if (paymentError) {
    throw new Error(paymentError.message || 'Failed to verify appointment payment.');
  }

  const { error: appointmentError } = await withTimeout(
    (async () =>
      supabaseServer
        .from('appointments')
        .update({
          status: 'requested',
          updated_at: nowIso,
        })
        .eq('id', params.appointmentId)
        .eq('healie_user_id', params.healieUserId)
        .eq('status', 'payment_pending'))(),
    8000
  );

  if (appointmentError) {
    throw new Error(appointmentError.message || 'Failed to update appointment after payment.');
  }

  const appointment = await loadPaymentAppointment(params.appointmentId);

  if (appointment?.discount_coupon_id && appointment.discount_coupon_code) {
    const redemptionInsert = await withTimeout(
      (async () =>
        supabaseServer.from('discount_coupon_redemptions').insert({
          coupon_id: appointment.discount_coupon_id,
          healie_user_id: appointment.healie_user_id,
          appointment_id: appointment.id,
          coupon_code: appointment.discount_coupon_code,
          discount_type: appointment.discount_type,
          discount_value: appointment.discount_value,
          base_amount: appointment.base_price_amount ?? appointment.final_price_amount ?? 0,
          discount_amount: appointment.discount_amount ?? 0,
          final_amount: appointment.final_price_amount ?? appointment.price_amount ?? 0,
          currency: payment.currency,
        }))(),
      8000
    );

    if (redemptionInsert.error && redemptionInsert.error.code !== '23505') {
      throw new Error(
        redemptionInsert.error.message || 'Failed to record coupon redemption.'
      );
    }
  }

  if (appointment) {
    const videoAppointment =
      paymentAppointmentToVideoConsultationAppointment(appointment);

    if (shouldAttemptVideoRoomCreationForAppointment(videoAppointment)) {
      try {
        await ensureAppointmentVideoRoom(appointment.id);
      } catch (videoRoomError) {
        console.error('Failed to prepare paid appointment video room.', {
          appointmentId: appointment.id,
          error:
            videoRoomError instanceof Error
              ? videoRoomError.message
              : 'Unknown video room error.',
        });
      }
    }

    try {
      await queueAppointmentRequestedNotification({
        appointmentId: appointment.id,
        healieUserId: appointment.healie_user_id,
        healerUserId: appointment.healer_user_id,
        healerName: null,
        startsAt: appointment.starts_at,
        consultationMode: appointment.mode,
        appointmentStatus: appointment.status,
        consultationUrlPath: getConsultationUrlPathForAppointment({
          appointment: videoAppointment,
          role: 'healie',
        }),
        idempotencyKey: `appointment_requested:${appointment.id}:payment_verified`,
      });
      await queueHealerAppointmentRequestedNotification({
        appointmentId: appointment.id,
        healerUserId: appointment.healer_user_id,
        healieUserId: appointment.healie_user_id,
        healerName: null,
        healieName: null,
        startsAt: appointment.starts_at,
        consultationMode: appointment.mode,
        appointmentStatus: appointment.status,
        consultationUrlPath: getConsultationUrlPathForAppointment({
          appointment: videoAppointment,
          role: 'healer',
        }),
        idempotencyKey: `healer_appointment_requested:${appointment.id}:payment_verified`,
      });
    } catch (notificationError) {
      console.error('Failed to queue paid appointment requested notification.', {
        appointmentId: appointment.id,
        error:
          notificationError instanceof Error
            ? notificationError.message
            : 'Unknown notification error.',
      });
    }
  }

  invalidateHealerWorkspaceCache(payment.healer_user_id);
}

async function loadPaymentAppointment(
  appointmentId: string
): Promise<PaymentAppointmentRecord | null> {
  const { data, error } = await withTimeout(
    (async () =>
      supabaseServer
        .from('appointments')
        .select(
          'id, healie_user_id, healer_user_id:healer_user_id, slot_id, starts_at, ends_at, mode, status, price_amount, base_price_amount, discount_coupon_id, discount_coupon_code, discount_type, discount_value, discount_amount, final_price_amount'
        )
        .eq('id', appointmentId)
        .maybeSingle<PaymentAppointmentRecord>())(),
    8000
  );

  if (error) {
    throw new Error(error.message || 'Failed to load appointment for payment update.');
  }

  return data ?? null;
}

async function queueConfirmedNotifications(
  params: {
    appointment: PaymentAppointmentRecord;
    previousStatus: string;
  },
  options?: {
    skipSlackNotification?: boolean;
  }
): Promise<void> {
  const [healerProfileResult, healerSalutationResult, healieProfileResult] = await Promise.all([
    withTimeout(
      (async () =>
        supabaseServer
          .from('profiles')
          .select('full_name')
          .eq('id', params.appointment.healer_user_id)
          .maybeSingle<{ full_name: string | null }>())(),
      8000
    ),
    withTimeout(
      (async () =>
        supabaseServer
          .from('healer_profiles')
          .select('salutation')
          .eq('user_id', params.appointment.healer_user_id)
          .maybeSingle<{ salutation: HealerSalutation | null }>())(),
      8000
    ),
    withTimeout(
      (async () =>
        supabaseServer
          .from('profiles')
          .select('full_name')
          .eq('id', params.appointment.healie_user_id)
          .maybeSingle<{ full_name: string | null }>())(),
      8000
    ),
  ]);

  if (healerProfileResult.error) {
    throw new Error(healerProfileResult.error.message || 'Failed to load healer name.');
  }

  if (healerSalutationResult.error) {
    throw new Error(
      healerSalutationResult.error.message || 'Failed to load healer salutation.'
    );
  }

  if (healieProfileResult.error) {
    throw new Error(healieProfileResult.error.message || 'Failed to load healie name.');
  }

  const healerName = formatHealerDisplayName(
    healerProfileResult.data?.full_name,
    undefined,
    healerSalutationResult.data?.salutation,
  );
  const healieName = healieProfileResult.data?.full_name?.trim() || null;

  await queueAppointmentStatusChangedNotification({
    appointmentId: params.appointment.id,
    healieUserId: params.appointment.healie_user_id,
    healerName,
    startsAt: params.appointment.starts_at,
    consultationMode: params.appointment.mode,
    previousStatus: params.previousStatus,
    nextStatus: 'confirmed',
  });
  await queueHealerAppointmentStatusChangedNotification({
    appointmentId: params.appointment.id,
    healerUserId: params.appointment.healer_user_id,
    healieUserId: params.appointment.healie_user_id,
    healerName,
    healieName,
    startsAt: params.appointment.starts_at,
    consultationMode: params.appointment.mode,
    previousStatus: params.previousStatus,
    nextStatus: 'confirmed',
  });
  if (!options?.skipSlackNotification) {
    await sendAdminWebhookNotification({
      appointmentId: params.appointment.id,
      healieUserId: params.appointment.healie_user_id,
      healerUserId: params.appointment.healer_user_id,
      healerName,
      startsAt: params.appointment.starts_at,
      consultationMode: params.appointment.mode,
    });
  }
}

async function markPaymentCaptured(params: {
  payment: PaymentRecord;
  paymentEntity: RazorpayPayment | null;
  orderEntity: RazorpayOrder | Record<string, unknown> | null;
}): Promise<void> {
  const appointment = await loadPaymentAppointment(params.payment.appointment_id);

  if (!appointment) {
    return;
  }

  const nowIso = new Date().toISOString();
  const { error: paymentUpdateError } = await withTimeout(
    (async () =>
      supabaseServer
        .from('appointment_payments')
        .update({
          status: 'captured',
          razorpay_payment_id:
            params.paymentEntity?.id ?? params.payment.razorpay_payment_id,
          payment_payload: params.paymentEntity ?? {},
          order_payload: params.orderEntity ?? {},
          captured_at: nowIso,
          ...buildEarningsSplitSnapshot(params.payment.amount_subunits, nowIso),
          updated_at: nowIso,
        })
        .eq('id', params.payment.id))(),
    8000
  );

  if (paymentUpdateError) {
    throw new Error(paymentUpdateError.message || 'Failed to update captured payment.');
  }

  if (['confirmed', 'completed', 'cancelled', 'no_show'].includes(appointment.status)) {
    invalidateHealerWorkspaceCache(appointment.healer_user_id);
    return;
  }

  const { error: appointmentError } = await withTimeout(
    (async () =>
      supabaseServer
        .from('appointments')
        .update({
          status: 'confirmed',
          updated_at: nowIso,
        })
        .eq('id', appointment.id)
        .in('status', ['payment_pending', 'requested']))(),
    8000
  );

  if (appointmentError) {
    throw new Error(appointmentError.message || 'Failed to confirm paid appointment.');
  }

  invalidateHealerWorkspaceCache(appointment.healer_user_id);

  await queueConfirmedNotifications(
    {
      appointment,
      previousStatus: appointment.status,
    },
    { skipSlackNotification: true }
  );

  try {
    await enqueueAppointmentGoogleCalendarSyncFromStatusChange({
      appointmentId: appointment.id,
      healerUserId: appointment.healer_user_id,
      previousStatus: appointment.status,
      nextStatus: 'confirmed',
    });
  } catch (calendarSyncError) {
    console.error('Failed to queue Google Calendar payment capture sync.', {
      appointmentId: appointment.id,
      error:
        calendarSyncError instanceof Error
          ? calendarSyncError.message
          : 'Unknown Google Calendar sync error.',
    });
  }
}

async function markPaymentFailed(params: {
  payment: PaymentRecord;
  paymentEntity: RazorpayPayment | null;
}): Promise<void> {
  const appointment = await loadPaymentAppointment(params.payment.appointment_id);

  if (!appointment || ['confirmed', 'completed', 'cancelled', 'no_show'].includes(appointment.status)) {
    return;
  }

  const nowIso = new Date().toISOString();
  const { error: paymentUpdateError } = await withTimeout(
    (async () =>
      supabaseServer
        .from('appointment_payments')
        .update({
          status: 'failed',
          razorpay_payment_id:
            params.paymentEntity?.id ?? params.payment.razorpay_payment_id,
          payment_payload: params.paymentEntity ?? {},
          failure_code: params.paymentEntity?.error_code ?? null,
          failure_description: params.paymentEntity?.error_description ?? null,
          failed_at: nowIso,
          updated_at: nowIso,
        })
        .eq('id', params.payment.id))(),
    8000
  );

  if (paymentUpdateError) {
    throw new Error(paymentUpdateError.message || 'Failed to update failed payment.');
  }

  const { error: appointmentUpdateError } = await withTimeout(
    (async () =>
      supabaseServer
        .from('appointments')
        .update({
          status: 'payment_failed',
          updated_at: nowIso,
        })
        .eq('id', appointment.id)
        .in('status', ['payment_pending', 'requested']))(),
    8000
  );

  if (appointmentUpdateError) {
    throw new Error(appointmentUpdateError.message || 'Failed to mark appointment payment failed.');
  }

  if (appointment.slot_id) {
    const { error: slotUpdateError } = await withTimeout(
      (async () =>
        supabaseServer
          .from('healer_availability_slots')
          .update({ status: 'available' })
          .eq('id', appointment.slot_id)
          .eq('healer_user_id', appointment.healer_user_id))(),
      8000
    );

    if (slotUpdateError) {
      throw new Error(slotUpdateError.message || 'Failed to release failed payment slot.');
    }
  }

  invalidateHealerWorkspaceCache(appointment.healer_user_id);
}

export async function expirePendingPaymentHolds(params?: {
  appointmentId?: string;
}): Promise<ExpirePendingPaymentHoldsResult> {
  const nowIso = new Date().toISOString();
  const releasedHealerUserIds = new Set<string>();
  let expiredCount = 0;
  let query = supabaseServer
    .from('appointment_payments')
    .select(
      'id, appointment_id, healie_user_id, healer_user_id, status, amount_subunits, currency, razorpay_order_id, razorpay_payment_id, expires_at'
    )
    .eq('status', 'order_created')
    .lte('expires_at', nowIso);

  if (params?.appointmentId) {
    query = query.eq('appointment_id', params.appointmentId);
  } else {
    query = query.limit(50);
  }

  const { data, error } = await withTimeout(
    (async () => query)(),
    8000
  );

  if (error) {
    throw new Error(error.message || 'Failed to load expired payment holds.');
  }

  for (const payment of (data ?? []) as PaymentRecord[]) {
    const appointment = await loadPaymentAppointment(payment.appointment_id);

    if (!appointment || appointment.status !== 'payment_pending') {
      continue;
    }

    const { error: paymentUpdateError } = await withTimeout(
      (async () =>
        supabaseServer
          .from('appointment_payments')
          .update({
            status: 'expired',
            updated_at: nowIso,
          })
          .eq('id', payment.id)
          .eq('status', 'order_created'))(),
      8000
    );

    if (paymentUpdateError) {
      throw new Error(paymentUpdateError.message || 'Failed to expire appointment payment.');
    }

    const { error: appointmentUpdateError } = await withTimeout(
      (async () =>
        supabaseServer
          .from('appointments')
          .update({
            status: 'payment_expired',
            updated_at: nowIso,
          })
          .eq('id', appointment.id)
          .eq('status', 'payment_pending'))(),
      8000
    );

    if (appointmentUpdateError) {
      throw new Error(appointmentUpdateError.message || 'Failed to expire appointment hold.');
    }

    expiredCount += 1;

    if (appointment.slot_id) {
      const { error: slotUpdateError } = await withTimeout(
        (async () =>
          supabaseServer
            .from('healer_availability_slots')
            .update({ status: 'available' })
            .eq('id', appointment.slot_id)
            .eq('healer_user_id', appointment.healer_user_id))(),
        8000
      );

      if (slotUpdateError) {
        throw new Error(slotUpdateError.message || 'Failed to release expired payment slot.');
      }

      releasedHealerUserIds.add(appointment.healer_user_id);
    }
  }

  return {
    expiredCount,
    releasedHealerUserIds: [...releasedHealerUserIds],
  };
}

function getRazorpayOrderId(payload: RazorpayWebhookPayload): string | null {
  return (
    payload.payload?.payment?.entity?.order_id ??
    payload.payload?.order?.entity?.id ??
    null
  );
}

export async function handleRazorpayWebhook(params: {
  rawBody: string;
  signature: string | null;
  eventId: string | null;
}): Promise<{ processed: boolean; duplicate: boolean }> {
  const isValid = verifyRazorpayWebhookSignature({
    rawBody: params.rawBody,
    signature: params.signature,
  });

  if (!isValid) {
    throw new Error('Invalid Razorpay webhook signature.');
  }

  const payload = JSON.parse(params.rawBody) as RazorpayWebhookPayload;
  const eventType = payload.event;

  if (!eventType) {
    throw new Error('Razorpay webhook event type is missing.');
  }

  const eventId = params.eventId ?? `${eventType}:${Date.now()}`;
  const { error: insertEventError } = await withTimeout(
    (async () =>
      supabaseServer.from('razorpay_webhook_events').insert({
        event_id: eventId,
        event_type: eventType,
        payload,
      }))(),
    8000
  );

  if (insertEventError) {
    if (insertEventError.code === '23505') {
      const { data: existingEvent, error: existingEventError } = await withTimeout(
        (async () =>
          supabaseServer
            .from('razorpay_webhook_events')
            .select('processed_at, processing_error')
            .eq('event_id', eventId)
            .maybeSingle<{ processed_at: string | null; processing_error: string | null }>())(),
        8000
      );

      if (existingEventError) {
        throw new Error(
          existingEventError.message || 'Failed to load existing Razorpay webhook event.'
        );
      }

      if (!existingEvent || existingEvent.processed_at || !existingEvent.processing_error) {
        return { processed: false, duplicate: true };
      }
    } else {
      throw new Error(insertEventError.message || 'Failed to record Razorpay webhook event.');
    }
  }

  try {
    const orderId = getRazorpayOrderId(payload);

    if (!orderId) {
      return { processed: true, duplicate: false };
    }

    const payment = await getPaymentByRazorpayOrderId(orderId);

    if (!payment) {
      return { processed: true, duplicate: false };
    }

    const paymentEntity = payload.payload?.payment?.entity ?? null;
    const orderEntity = payload.payload?.order?.entity ?? null;

    if (eventType === 'order.paid' || eventType === 'payment.captured') {
      await markPaymentCaptured({
        payment,
        paymentEntity,
        orderEntity,
      });
    } else if (eventType === 'payment.failed') {
      await markPaymentFailed({
        payment,
        paymentEntity,
      });
    }

    const { error: eventUpdateError } = await withTimeout(
      (async () =>
        supabaseServer
          .from('razorpay_webhook_events')
          .update({
            processed_at: new Date().toISOString(),
            processing_error: null,
          })
          .eq('event_id', eventId))(),
      8000
    );

    if (eventUpdateError) {
      throw new Error(eventUpdateError.message || 'Failed to mark Razorpay webhook processed.');
    }

    return { processed: true, duplicate: false };
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unknown webhook processing error.';
    const { error: eventUpdateError } = await withTimeout(
      (async () =>
        supabaseServer
          .from('razorpay_webhook_events')
          .update({
            processing_error: message,
          })
          .eq('event_id', eventId))(),
      8000
    );
    if (eventUpdateError) {
      console.error('Failed to record Razorpay webhook processing error.', eventUpdateError);
    }
    throw error;
  }
}
