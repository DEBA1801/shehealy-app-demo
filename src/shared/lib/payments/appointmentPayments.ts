import { supabaseServer } from '@/lib/supabase-server';
import { withTimeout } from '@/lib/withTimeout';
import { formatDoctorDisplayName } from '@/src/shared/lib/doctorName';
import {
  queueAppointmentStatusChangedNotification,
  queueDoctorAppointmentStatusChangedNotification,
} from '@/src/shared/lib/notifications';
import {
  createRazorpayOrder,
  getRazorpayKeyId,
  verifyRazorpayCheckoutSignature,
  verifyRazorpayWebhookSignature,
  type RazorpayOrder,
} from '@/src/shared/lib/payments/razorpay';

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

type PaymentRecord = {
  id: string;
  appointment_id: string;
  patient_user_id: string;
  doctor_user_id: string;
  status: AppointmentPaymentStatus;
  amount_subunits: number;
  currency: string;
  razorpay_order_id: string;
  razorpay_payment_id: string | null;
  expires_at: string;
};

type PaymentAppointmentRecord = {
  id: string;
  patient_user_id: string;
  doctor_user_id: string;
  slot_id: string | null;
  starts_at: string;
  mode: string;
  status: string;
};

type RazorpayPaymentEntity = {
  id?: string;
  order_id?: string;
  status?: string;
  amount?: number;
  currency?: string;
  error_code?: string | null;
  error_description?: string | null;
};

type RazorpayWebhookPayload = {
  event?: string;
  payload?: {
    payment?: {
      entity?: RazorpayPaymentEntity;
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

function normalizeCurrency(currency: string | null | undefined): string {
  return currency?.trim().toUpperCase() || 'INR';
}

export function amountToSubunits(amount: number): number {
  return Math.round(amount * 100);
}

export async function createAppointmentPayment(params: {
  appointmentId: string;
  patientUserId: string;
  doctorUserId: string;
  patientName: string;
  patientEmail: string | null;
  patientPhone: string | null;
  doctorName: string;
  amount: number;
  currency: string | null;
}): Promise<AppointmentPaymentCheckout> {
  const amountSubunits = amountToSubunits(params.amount);
  const currency = normalizeCurrency(params.currency);
  const receipt = buildReceipt(params.appointmentId);
  const expiresAt = getPaymentExpiry();
  const notes = {
    appointment_id: params.appointmentId,
    patient_user_id: params.patientUserId,
    doctor_user_id: params.doctorUserId,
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
        patient_user_id: params.patientUserId,
        doctor_user_id: params.doctorUserId,
        provider: 'razorpay',
        status: 'order_created',
        amount_subunits: amountSubunits,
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
      description: `Consultation with ${params.doctorName}`,
      prefill: {
        name: params.patientName,
        email: params.patientEmail ?? '',
        contact: params.patientPhone ?? '',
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
          'id, appointment_id, patient_user_id, doctor_user_id, status, amount_subunits, currency, razorpay_order_id, razorpay_payment_id, expires_at'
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

async function getPaymentByRazorpayOrderId(
  orderId: string
): Promise<PaymentRecord | null> {
  const { data, error } = await withTimeout(
    (async () =>
      supabaseServer
        .from('appointment_payments')
        .select(
          'id, appointment_id, patient_user_id, doctor_user_id, status, amount_subunits, currency, razorpay_order_id, razorpay_payment_id, expires_at'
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

export async function verifyAppointmentCheckoutPayment(params: {
  appointmentId: string;
  patientUserId: string;
  razorpayPaymentId: string;
  razorpayOrderId: string;
  razorpaySignature: string;
}): Promise<void> {
  const payment = await getLatestPaymentByAppointment(params.appointmentId);

  if (!payment || payment.patient_user_id !== params.patientUserId) {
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

  const nowIso = new Date().toISOString();
  const { error: paymentError } = await withTimeout(
    (async () =>
      supabaseServer
        .from('appointment_payments')
        .update({
          status: 'checkout_verified',
          razorpay_payment_id: params.razorpayPaymentId,
          razorpay_signature: params.razorpaySignature,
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
        .eq('patient_user_id', params.patientUserId)
        .eq('status', 'payment_pending'))(),
    8000
  );

  if (appointmentError) {
    throw new Error(appointmentError.message || 'Failed to update appointment after payment.');
  }
}

async function loadPaymentAppointment(
  appointmentId: string
): Promise<PaymentAppointmentRecord | null> {
  const { data, error } = await withTimeout(
    (async () =>
      supabaseServer
        .from('appointments')
        .select('id, patient_user_id, doctor_user_id, slot_id, starts_at, mode, status')
        .eq('id', appointmentId)
        .maybeSingle<PaymentAppointmentRecord>())(),
    8000
  );

  if (error) {
    throw new Error(error.message || 'Failed to load appointment for payment update.');
  }

  return data ?? null;
}

async function queueConfirmedNotifications(params: {
  appointment: PaymentAppointmentRecord;
  previousStatus: string;
}): Promise<void> {
  const [doctorProfileResult, patientProfileResult] = await Promise.all([
    withTimeout(
      (async () =>
        supabaseServer
          .from('profiles')
          .select('full_name')
          .eq('id', params.appointment.doctor_user_id)
          .maybeSingle<{ full_name: string | null }>())(),
      8000
    ),
    withTimeout(
      (async () =>
        supabaseServer
          .from('profiles')
          .select('full_name')
          .eq('id', params.appointment.patient_user_id)
          .maybeSingle<{ full_name: string | null }>())(),
      8000
    ),
  ]);

  if (doctorProfileResult.error) {
    throw new Error(doctorProfileResult.error.message || 'Failed to load doctor name.');
  }

  if (patientProfileResult.error) {
    throw new Error(patientProfileResult.error.message || 'Failed to load patient name.');
  }

  const doctorName = formatDoctorDisplayName(doctorProfileResult.data?.full_name);
  const patientName = patientProfileResult.data?.full_name?.trim() || null;

  await queueAppointmentStatusChangedNotification({
    appointmentId: params.appointment.id,
    patientUserId: params.appointment.patient_user_id,
    doctorName,
    startsAt: params.appointment.starts_at,
    consultationMode: params.appointment.mode,
    previousStatus: params.previousStatus,
    nextStatus: 'confirmed',
  });
  await queueDoctorAppointmentStatusChangedNotification({
    appointmentId: params.appointment.id,
    doctorUserId: params.appointment.doctor_user_id,
    patientUserId: params.appointment.patient_user_id,
    doctorName,
    patientName,
    startsAt: params.appointment.starts_at,
    consultationMode: params.appointment.mode,
    previousStatus: params.previousStatus,
    nextStatus: 'confirmed',
  });
}

async function markPaymentCaptured(params: {
  payment: PaymentRecord;
  paymentEntity: RazorpayPaymentEntity | null;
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
          updated_at: nowIso,
        })
        .eq('id', params.payment.id))(),
    8000
  );

  if (paymentUpdateError) {
    throw new Error(paymentUpdateError.message || 'Failed to update captured payment.');
  }

  if (['confirmed', 'completed', 'cancelled', 'no_show'].includes(appointment.status)) {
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

  await queueConfirmedNotifications({
    appointment,
    previousStatus: appointment.status,
  });
}

async function markPaymentFailed(params: {
  payment: PaymentRecord;
  paymentEntity: RazorpayPaymentEntity | null;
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
          .from('doctor_availability_slots')
          .update({ status: 'available' })
          .eq('id', appointment.slot_id)
          .eq('doctor_user_id', appointment.doctor_user_id))(),
      8000
    );

    if (slotUpdateError) {
      throw new Error(slotUpdateError.message || 'Failed to release failed payment slot.');
    }
  }
}

export async function expirePendingPaymentHolds(): Promise<void> {
  const nowIso = new Date().toISOString();
  const { data, error } = await withTimeout(
    (async () =>
      supabaseServer
        .from('appointment_payments')
        .select(
          'id, appointment_id, patient_user_id, doctor_user_id, status, amount_subunits, currency, razorpay_order_id, razorpay_payment_id, expires_at'
        )
        .eq('status', 'order_created')
        .lte('expires_at', nowIso)
        .limit(50))(),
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

    if (appointment.slot_id) {
      const { error: slotUpdateError } = await withTimeout(
        (async () =>
          supabaseServer
            .from('doctor_availability_slots')
            .update({ status: 'available' })
            .eq('id', appointment.slot_id)
            .eq('doctor_user_id', appointment.doctor_user_id))(),
        8000
      );

      if (slotUpdateError) {
        throw new Error(slotUpdateError.message || 'Failed to release expired payment slot.');
      }
    }
  }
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
