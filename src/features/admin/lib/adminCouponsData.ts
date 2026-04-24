import { supabaseServer } from '../../../../lib/supabase-server.ts';
import { withTimeout } from '../../../../lib/withTimeout.ts';

import {
  normalizeAdminCouponCode,
  type AdminCouponDetail,
  type AdminCouponDiscountType,
  type AdminCouponListItem,
} from './adminCoupons.ts';

type RawAdminCoupon = Omit<AdminCouponListItem, 'discount_value' | 'redemption_count'> & {
  discount_value: number | string;
};

type RawAdminCouponDetail = Omit<AdminCouponDetail, 'discount_value' | 'redemption_count'> & {
  discount_value: number | string;
};

type RawRedemption = {
  coupon_id: string;
};

function toNumber(value: number | string | null | undefined): number {
  const parsed = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

function normalizeCurrency(value: string | null | undefined): string | null {
  const trimmed = value?.trim().toUpperCase();
  return trimmed ? trimmed : null;
}

function normalizeAdminCouponRow(row: RawAdminCoupon, redemptionCount: number): AdminCouponListItem {
  return {
    ...row,
    discount_value: toNumber(row.discount_value),
    redemption_count: redemptionCount,
  };
}

function normalizeAdminCouponDetailRow(
  row: RawAdminCouponDetail,
  redemptionCount: number
): AdminCouponDetail {
  return {
    ...row,
    discount_value: toNumber(row.discount_value),
    redemption_count: redemptionCount,
  };
}

function normalizeOptionalIso(value: string | null | undefined): string | null {
  const trimmed = value?.trim();

  if (!trimmed) {
    return null;
  }

  if (Number.isNaN(Date.parse(trimmed))) {
    throw new Error('expires_at must be a valid ISO date.');
  }

  return trimmed;
}

function normalizeMaxRedemptions(value: number | null | undefined): number | null {
  if (value === null || value === undefined) {
    return null;
  }

  if (!Number.isInteger(value) || !(value > 0)) {
    throw new Error('max_redemptions must be greater than zero when provided.');
  }

  return value;
}

function buildCouponMutationValues(params: {
  discountType: AdminCouponDiscountType;
  discountValue: number;
  currency?: string | null;
  expiresAt?: string | null;
  maxRedemptions?: number | null;
  notes?: string | null;
}) {
  if (!['percentage', 'flat'].includes(params.discountType)) {
    throw new Error('A valid discount type is required.');
  }

  const discountValue = toNumber(params.discountValue);

  if (!(discountValue > 0)) {
    throw new Error('Discount value must be greater than zero.');
  }

  if (params.discountType === 'percentage' && discountValue > 100) {
    throw new Error('Percentage discounts cannot exceed 100.');
  }

  const currency = params.discountType === 'flat' ? normalizeCurrency(params.currency) : null;

  if (params.discountType === 'flat' && !currency) {
    throw new Error('Flat discount coupons require a currency.');
  }

  return {
    discount_type: params.discountType,
    discount_value: discountValue,
    currency,
    expires_at: normalizeOptionalIso(params.expiresAt),
    max_redemptions: normalizeMaxRedemptions(params.maxRedemptions),
    notes: params.notes?.trim() || null,
  };
}

export async function listAdminCoupons(): Promise<{ items: AdminCouponListItem[] }> {
  const [couponsResult, redemptionsResult] = await Promise.all([
    withTimeout(
      (async () =>
        supabaseServer
          .from('discount_coupons')
          .select(
            'id, code, normalized_code, status, discount_type, discount_value, currency, expires_at, max_redemptions, created_at'
          )
          .order('created_at', { ascending: false }))(),
      8000
    ),
    withTimeout(
      (async () =>
        supabaseServer
          .from('discount_coupon_redemptions')
          .select('coupon_id'))(),
      8000
    ),
  ]);

  if (couponsResult.error) {
    throw new Error(couponsResult.error.message || 'Failed to load discount coupons.');
  }

  if (redemptionsResult.error) {
    throw new Error(
      redemptionsResult.error.message || 'Failed to load coupon redemption counts.'
    );
  }

  const redemptionCountMap = new Map<string, number>();

  for (const redemption of (redemptionsResult.data ?? []) as RawRedemption[]) {
    redemptionCountMap.set(
      redemption.coupon_id,
      (redemptionCountMap.get(redemption.coupon_id) ?? 0) + 1
    );
  }

  return {
    items: ((couponsResult.data ?? []) as RawAdminCoupon[]).map((coupon) =>
      normalizeAdminCouponRow(coupon, redemptionCountMap.get(coupon.id) ?? 0)
    ),
  };
}

export async function createAdminCoupon(params: {
  adminUserId: string;
  code: string;
  discountType: AdminCouponDiscountType;
  discountValue: number;
  currency?: string | null;
  expiresAt?: string | null;
  maxRedemptions?: number | null;
  notes?: string | null;
}): Promise<AdminCouponListItem> {
  const normalizedCode = normalizeAdminCouponCode(params.code);

  if (!normalizedCode) {
    throw new Error('Coupon code is required.');
  }

  const couponValues = buildCouponMutationValues({
    discountType: params.discountType,
    discountValue: params.discountValue,
    currency: params.currency,
    expiresAt: params.expiresAt,
    maxRedemptions: params.maxRedemptions,
    notes: params.notes,
  });

  const { data, error } = await withTimeout(
    (async () =>
      supabaseServer
        .from('discount_coupons')
        .insert({
          code: normalizedCode,
          normalized_code: normalizedCode,
          status: 'active',
          ...couponValues,
          created_by_admin_user_id: params.adminUserId,
        })
        .select(
          'id, code, normalized_code, status, discount_type, discount_value, currency, expires_at, max_redemptions, created_at'
        )
        .single<RawAdminCoupon>())(),
    8000
  );

  if (error) {
    if (error.code === '23505') {
      throw new Error('A coupon with this code already exists.');
    }

    throw new Error(error.message || 'Failed to create the discount coupon.');
  }

  return normalizeAdminCouponRow(data, 0);
}

export async function getAdminCouponById(params: {
  couponId: string;
}): Promise<AdminCouponDetail> {
  if (!params.couponId.trim()) {
    throw new Error('coupon_id is required.');
  }

  const [couponResult, redemptionsResult] = await Promise.all([
    withTimeout(
      (async () =>
        supabaseServer
          .from('discount_coupons')
          .select(
            'id, code, normalized_code, status, discount_type, discount_value, currency, expires_at, max_redemptions, created_at, notes, retired_at, updated_at'
          )
          .eq('id', params.couponId)
          .maybeSingle<RawAdminCouponDetail>())(),
      8000
    ),
    withTimeout(
      (async () =>
        supabaseServer
          .from('discount_coupon_redemptions')
          .select('coupon_id')
          .eq('coupon_id', params.couponId))(),
      8000
    ),
  ]);

  if (couponResult.error) {
    throw new Error(couponResult.error.message || 'Failed to load the coupon.');
  }

  if (redemptionsResult.error) {
    throw new Error(
      redemptionsResult.error.message || 'Failed to load coupon redemption counts.'
    );
  }

  if (!couponResult.data) {
    throw new Error('coupon_id was not found.');
  }

  return normalizeAdminCouponDetailRow(
    couponResult.data,
    (redemptionsResult.data ?? []).length
  );
}

export async function retireAdminCoupon(params: {
  adminUserId: string;
  couponId: string;
}): Promise<void> {
  if (!params.couponId.trim()) {
    throw new Error('coupon_id is required.');
  }

  const { error } = await withTimeout(
    (async () =>
      supabaseServer
        .from('discount_coupons')
        .update({
          status: 'retired',
          retired_by_admin_user_id: params.adminUserId,
          retired_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        })
        .eq('id', params.couponId)
        .eq('status', 'active'))(),
    8000
  );

  if (error) {
    throw new Error(error.message || 'Failed to retire the discount coupon.');
  }
}

export async function restoreAdminCoupon(params: {
  couponId: string;
}): Promise<void> {
  if (!params.couponId.trim()) {
    throw new Error('coupon_id is required.');
  }

  const { error } = await withTimeout(
    (async () =>
      supabaseServer
        .from('discount_coupons')
        .update({
          status: 'active',
          retired_by_admin_user_id: null,
          retired_at: null,
          updated_at: new Date().toISOString(),
        })
        .eq('id', params.couponId)
        .eq('status', 'retired'))(),
    8000
  );

  if (error) {
    throw new Error(error.message || 'Failed to restore the discount coupon.');
  }
}

export async function updateAdminCoupon(params: {
  couponId: string;
  discountType: AdminCouponDiscountType;
  discountValue: number;
  currency?: string | null;
  expiresAt?: string | null;
  maxRedemptions?: number | null;
  notes?: string | null;
}): Promise<AdminCouponDetail> {
  if (!params.couponId.trim()) {
    throw new Error('coupon_id is required.');
  }

  const couponValues = buildCouponMutationValues({
    discountType: params.discountType,
    discountValue: params.discountValue,
    currency: params.currency,
    expiresAt: params.expiresAt,
    maxRedemptions: params.maxRedemptions,
    notes: params.notes,
  });

  const { error } = await withTimeout(
    (async () =>
      supabaseServer
        .from('discount_coupons')
        .update({
          ...couponValues,
          updated_at: new Date().toISOString(),
        })
        .eq('id', params.couponId))(),
    8000
  );

  if (error) {
    throw new Error(error.message || 'Failed to update the discount coupon.');
  }

  return getAdminCouponById({ couponId: params.couponId });
}
