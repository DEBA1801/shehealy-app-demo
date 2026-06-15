import { supabaseServer } from '../../../lib/supabase-server.ts';
import { withTimeout } from '../../../lib/withTimeout.ts';

export type DiscountCouponRecord = {
  id: string;
  code: string;
  normalizedCode: string;
  status: 'active' | 'retired';
  discountType: 'percentage' | 'flat';
  discountValue: number;
  currency: string | null;
  expiresAt: string | null;
  maxRedemptions: number | null;
};

export type CouponValidationFailureCode =
  | 'not_found'
  | 'retired'
  | 'expired'
  | 'limit_reached'
  | 'already_redeemed'
  | 'free_appointment'
  | 'currency_mismatch';

export type CouponPreviewResult =
  | {
      valid: true;
      couponId: string;
      couponCode: string;
      discountType: 'percentage' | 'flat';
      discountValue: number;
      baseAmount: number;
      discountAmount: number;
      finalAmount: number;
      currency: string;
    }
  | {
      valid: false;
      errorCode: CouponValidationFailureCode;
      error: string;
    };

type DiscountCouponRow = {
  id: string;
  code: string;
  normalized_code: string;
  status: 'active' | 'retired';
  discount_type: 'percentage' | 'flat';
  discount_value: number | string;
  currency: string | null;
  expires_at: string | null;
  max_redemptions: number | null;
};

type SlotLookup = {
  id: string;
  healer_user_id: string;
  status: string | null;
};

type HealerFeeLookup = {
  fee_amount: number | null;
  fee_currency: string | null;
};

function normalizeCurrency(value: string | null | undefined): string {
  return value?.trim().toUpperCase() || 'INR';
}

function toPositiveNumber(value: number | string | null | undefined): number {
  const parsed = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

function mapDiscountCouponRow(row: DiscountCouponRow): DiscountCouponRecord {
  return {
    id: row.id,
    code: row.code,
    normalizedCode: row.normalized_code,
    status: row.status,
    discountType: row.discount_type,
    discountValue: toPositiveNumber(row.discount_value),
    currency: row.currency,
    expiresAt: row.expires_at,
    maxRedemptions: row.max_redemptions,
  };
}

export function normalizeCouponCode(value: string): string {
  return value.trim().toUpperCase();
}

export function calculateCouponPricing(params: {
  baseAmount: number;
  currency: string;
  coupon: DiscountCouponRecord;
}): {
  baseAmount: number;
  discountAmount: number;
  finalAmount: number;
  currency: string;
} {
  const baseAmount = Math.max(0, params.baseAmount);
  const currency = normalizeCurrency(params.currency);
  const rawDiscount =
    params.coupon.discountType === 'percentage'
      ? (baseAmount * params.coupon.discountValue) / 100
      : params.coupon.discountValue;
  const discountAmount = Math.min(baseAmount, Math.max(0, rawDiscount));
  const finalAmount = Math.max(0, baseAmount - discountAmount);

  return {
    baseAmount,
    discountAmount,
    finalAmount,
    currency,
  };
}

export function applyCouponToBaseAmount(params: {
  baseAmount: number;
  currency: string;
  coupon: DiscountCouponRecord;
}): {
  basePriceAmount: number;
  discountAmount: number;
  finalPriceAmount: number;
  priceAmount: number;
} {
  const pricing = calculateCouponPricing(params);

  return {
    basePriceAmount: pricing.baseAmount,
    discountAmount: pricing.discountAmount,
    finalPriceAmount: pricing.finalAmount,
    priceAmount: pricing.finalAmount,
  };
}

export function validateCouponRecord(params: {
  coupon: DiscountCouponRecord | null;
  nowIso: string;
  currency: string;
  baseAmount: number;
  redemptionCount: number;
  alreadyRedeemed: boolean;
}):
  | { ok: true }
  | { ok: false; code: CouponValidationFailureCode } {
  const { coupon } = params;

  if (!coupon) {
    return { ok: false, code: 'not_found' };
  }

  if (params.baseAmount <= 0) {
    return { ok: false, code: 'free_appointment' };
  }

  if (coupon.status !== 'active') {
    return { ok: false, code: 'retired' };
  }

  if (coupon.expiresAt && coupon.expiresAt <= params.nowIso) {
    return { ok: false, code: 'expired' };
  }

  if (
    typeof coupon.maxRedemptions === 'number' &&
    params.redemptionCount >= coupon.maxRedemptions
  ) {
    return { ok: false, code: 'limit_reached' };
  }

  if (params.alreadyRedeemed) {
    return { ok: false, code: 'already_redeemed' };
  }

  if (
    coupon.discountType === 'flat' &&
    coupon.currency &&
    normalizeCurrency(coupon.currency) !== normalizeCurrency(params.currency)
  ) {
    return { ok: false, code: 'currency_mismatch' };
  }

  return { ok: true };
}

export function couponFailureMessage(code: CouponValidationFailureCode): string {
  switch (code) {
    case 'not_found':
      return 'This coupon code is invalid.';
    case 'retired':
      return 'This coupon is no longer valid.';
    case 'expired':
      return 'This coupon has expired.';
    case 'limit_reached':
      return 'This coupon usage limit has been reached.';
    case 'already_redeemed':
      return 'You have already redeemed this coupon.';
    case 'free_appointment':
      return 'This consultation is free, so coupons do not apply.';
    case 'currency_mismatch':
      return 'This coupon is not valid for this currency or consultation.';
  }
}


async function loadCouponByCode(
  normalizedCode: string
): Promise<DiscountCouponRecord | null> {
  const { data, error } = await withTimeout(
    (async () =>
      supabaseServer
        .from('discount_coupons')
        .select(
          'id, code, normalized_code, status, discount_type, discount_value, currency, expires_at, max_redemptions'
        )
        .eq('normalized_code', normalizedCode)
        .maybeSingle<DiscountCouponRow>())(),
    8000
  );

  if (error) {
    throw new Error(error.message || 'Failed to load the coupon.');
  }

  return data ? mapDiscountCouponRow(data) : null;
}

async function countCouponRedemptions(couponId: string): Promise<number> {
  const { count, error } = await withTimeout(
    (async () =>
      supabaseServer
        .from('discount_coupon_redemptions')
        .select('id', { count: 'exact', head: true })
        .eq('coupon_id', couponId))(),
    8000
  );

  if (error) {
    throw new Error(error.message || 'Failed to count coupon redemptions.');
  }

  return count ?? 0;
}

async function hasHealieRedeemedCoupon(params: {
  couponId: string;
  healieUserId: string;
}): Promise<boolean> {
  const { data, error } = await withTimeout(
    (async () =>
      supabaseServer
        .from('discount_coupon_redemptions')
        .select('id')
        .eq('coupon_id', params.couponId)
        .eq('healie_user_id', params.healieUserId)
        .limit(1)
        .maybeSingle<{ id: string }>())(),
    8000
  );

  if (error) {
    throw new Error(error.message || 'Failed to load coupon redemption status.');
  }

  return Boolean(data?.id);
}

async function loadSlotPricing(params: {
  healerUserId: string;
  slotId: string;
}): Promise<{ baseAmount: number; currency: string }> {
  const { data: slot, error: slotError } = await withTimeout(
    (async () =>
      supabaseServer
        .from('healer_availability_slots')
        .select('id, healer_user_id:healer_user_id, status')
        .eq('id', params.slotId)
        .eq('healer_user_id', params.healerUserId)
        .maybeSingle<SlotLookup>())(),
    8000
  );

  if (slotError) {
    throw new Error(slotError.message || 'Failed to load the selected slot.');
  }

  if (!slot) {
    throw new Error('slot_id was not found for this healer.');
  }

  if (slot.status !== 'available') {
    throw new Error('That slot is no longer available.');
  }

  const { data: healerProfile, error: healerProfileError } = await withTimeout(
    (async () =>
      supabaseServer
        .from('healer_profiles')
        .select('fee_amount, fee_currency')
        .eq('user_id', params.healerUserId)
        .maybeSingle<HealerFeeLookup>())(),
    8000
  );

  if (healerProfileError) {
    throw new Error(healerProfileError.message || 'Failed to load healer pricing.');
  }

  return {
    baseAmount: healerProfile?.fee_amount ?? 0,
    currency: normalizeCurrency(healerProfile?.fee_currency),
  };
}

export async function previewAppointmentCoupon(params: {
  healieUserId: string;
  healerUserId: string;
  slotId: string;
  couponCode: string;
}): Promise<CouponPreviewResult> {
  const normalizedCode = normalizeCouponCode(params.couponCode);
  const { baseAmount, currency } = await loadSlotPricing({
    healerUserId: params.healerUserId,
    slotId: params.slotId,
  });
  const coupon = normalizedCode ? await loadCouponByCode(normalizedCode) : null;
  const redemptionCount = coupon ? await countCouponRedemptions(coupon.id) : 0;
  const alreadyRedeemed = coupon
    ? await hasHealieRedeemedCoupon({
        couponId: coupon.id,
        healieUserId: params.healieUserId,
      })
    : false;
  const validation = validateCouponRecord({
    coupon,
    nowIso: new Date().toISOString(),
    currency,
    baseAmount,
    redemptionCount,
    alreadyRedeemed,
  });

  if (!validation.ok || !coupon) {
    const errorCode = validation.ok ? 'not_found' : validation.code;

    return {
      valid: false,
      errorCode,
      error: couponFailureMessage(errorCode),
    };
  }

  const pricing = calculateCouponPricing({
    baseAmount,
    currency,
    coupon,
  });

  return {
    valid: true,
    couponId: coupon.id,
    couponCode: coupon.code,
    discountType: coupon.discountType,
    discountValue: coupon.discountValue,
    baseAmount: pricing.baseAmount,
    discountAmount: pricing.discountAmount,
    finalAmount: pricing.finalAmount,
    currency: pricing.currency,
  };
}
