const APPOINTMENT_PRICING_COLUMNS = [
  'consultation_charge_type',
  'price_amount',
  'base_price_amount',
  'discount_coupon_id',
  'discount_coupon_code',
  'discount_type',
  'discount_value',
  'discount_amount',
  'final_price_amount',
  'currency',
] as const;

export function isMissingAppointmentsPricingColumnError(error: {
  message?: string | null;
  details?: string | null;
} | null): boolean {
  const combinedMessage = `${error?.message ?? ''} ${error?.details ?? ''}`.toLowerCase();

  return APPOINTMENT_PRICING_COLUMNS.some(
    (columnName) =>
      combinedMessage.includes(`appointments.${columnName}`) ||
      combinedMessage.includes(`column ${columnName} does not exist`) ||
      combinedMessage.includes(`'${columnName}' column of 'appointments' in the schema cache`)
  );
}
