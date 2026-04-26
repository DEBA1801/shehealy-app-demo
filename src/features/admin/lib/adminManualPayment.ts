const MANUAL_PAYMENT_CONFIRMATION_STATUSES = new Set([
  'payment_pending',
  'requested',
  'confirmed',
  'payment_failed',
  'payment_expired',
]);

export type ManualPaymentCapturePayload = {
  source: 'admin_manual_payment_confirmation';
  admin_user_id: string;
  reason: string;
  razorpay_payment_id: string | null;
  marked_paid_at: string;
};

export function normalizeManualPaymentConfirmationInput(input: {
  reason?: unknown;
  razorpayPaymentId?: unknown;
}): {
  reason: string;
  razorpayPaymentId: string | null;
} {
  if (input.reason !== undefined && typeof input.reason !== 'string') {
    throw new Error('reason must be a string.');
  }

  if (
    input.razorpayPaymentId !== undefined &&
    input.razorpayPaymentId !== null &&
    typeof input.razorpayPaymentId !== 'string'
  ) {
    throw new Error('razorpay_payment_id must be a string.');
  }

  const reason = input.reason?.trim() ?? '';

  if (!reason) {
    throw new Error('A reason is required to manually mark this payment as paid.');
  }

  const razorpayPaymentId =
    typeof input.razorpayPaymentId === 'string' && input.razorpayPaymentId.trim()
      ? input.razorpayPaymentId.trim()
      : null;

  return {
    reason,
    razorpayPaymentId,
  };
}

export function getManualPaymentConfirmationAvailability(params: {
  appointmentStatus: string;
  paymentStatus: string | null;
  hasPayment: boolean;
}): {
  available: boolean;
  message: string | null;
} {
  if (!params.hasPayment) {
    return {
      available: false,
      message: 'Manual payment confirmation requires an existing payment record.',
    };
  }

  if (params.paymentStatus === 'captured') {
    return {
      available: false,
      message: 'This payment is already marked as captured.',
    };
  }

  if (!MANUAL_PAYMENT_CONFIRMATION_STATUSES.has(params.appointmentStatus)) {
    return {
      available: false,
      message:
        'Manual payment confirmation is available only for active or recoverable paid appointments.',
    };
  }

  return {
    available: true,
    message: null,
  };
}

export function buildManualPaymentCapturePayload(params: {
  adminUserId: string;
  reason: string;
  razorpayPaymentId: string | null;
  markedPaidAt: string;
}): ManualPaymentCapturePayload {
  return {
    source: 'admin_manual_payment_confirmation',
    admin_user_id: params.adminUserId,
    reason: params.reason,
    razorpay_payment_id: params.razorpayPaymentId,
    marked_paid_at: params.markedPaidAt,
  };
}
