export const APPOINTMENT_PAYMENT_CURRENCY = 'INR';

export function normalizeAppointmentPaymentCurrency(
  _currency: string | null | undefined
): string {
  return APPOINTMENT_PAYMENT_CURRENCY;
}
