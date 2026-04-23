export type AdminCouponStatus = 'active' | 'retired';
export type AdminCouponDiscountType = 'percentage' | 'flat';

export type AdminCouponListItem = {
  id: string;
  code: string;
  normalized_code: string;
  status: AdminCouponStatus;
  discount_type: AdminCouponDiscountType;
  discount_value: number;
  currency: string | null;
  expires_at: string | null;
  max_redemptions: number | null;
  redemption_count: number;
  created_at: string;
};

export type AdminCouponDetail = AdminCouponListItem & {
  notes: string | null;
  retired_at: string | null;
  updated_at: string;
};

export type AdminCouponFormValues = {
  code: string;
  discount_type: AdminCouponDiscountType;
  discount_value: string;
  currency: string;
  expires_at: string;
  max_redemptions: string;
  notes: string;
};

function formatIsoForDateTimeLocal(value: string | null): string {
  if (!value) {
    return '';
  }

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return '';
  }

  const offsetDate = new Date(date.getTime() - date.getTimezoneOffset() * 60_000);
  return offsetDate.toISOString().slice(0, 16);
}

export function normalizeAdminCouponCode(value: string): string {
  return value.trim().toUpperCase();
}

export function adminCouponFormValuesFromCoupon(
  coupon: Pick<
    AdminCouponDetail,
    | 'code'
    | 'discount_type'
    | 'discount_value'
    | 'currency'
    | 'expires_at'
    | 'max_redemptions'
    | 'notes'
  >
): AdminCouponFormValues {
  return {
    code: coupon.code,
    discount_type: coupon.discount_type,
    discount_value: String(coupon.discount_value),
    currency: coupon.currency ?? 'INR',
    expires_at: formatIsoForDateTimeLocal(coupon.expires_at),
    max_redemptions:
      typeof coupon.max_redemptions === 'number' ? String(coupon.max_redemptions) : '',
    notes: coupon.notes ?? '',
  };
}

export function getAdminCouponStatusActionLabel(status: AdminCouponStatus): string {
  return status === 'retired' ? 'Restore coupon' : 'Retire coupon';
}
