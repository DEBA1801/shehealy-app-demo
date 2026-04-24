import type { AppointmentPaymentStatus } from '@/src/shared/lib/payments/appointmentPayments';

export function formatAdminPaymentStatus(
  status: AppointmentPaymentStatus | string | null | undefined
): string {
  if (!status) {
    return 'No payment has been created yet';
  }

  return status
    .replace(/_/g, ' ')
    .replace(/^./, (character) => character.toUpperCase());
}

export function getRazorpayPaymentIdFallback(
  status: AppointmentPaymentStatus | string | null | undefined
): string {
  if (!status) {
    return 'No payment record available';
  }

  return 'No Razorpay payment ID yet. It appears after checkout is verified or captured.';
}
