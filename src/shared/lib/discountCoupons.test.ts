import assert from 'node:assert/strict';
import test from 'node:test';

process.env.NEXT_PUBLIC_SUPABASE_URL ??= 'https://example.supabase.co';
process.env.SUPABASE_SECRET_KEY ??= 'test-secret-key';

const {
  applyCouponToBaseAmount,
  calculateCouponPricing,
  couponFailureMessage,
  normalizeCouponCode,
} = await import('./discountCoupons.ts');

test('normalizeCouponCode trims and uppercases coupon input', () => {
  assert.equal(normalizeCouponCode('  save50 '), 'SAVE50');
});

test('calculateCouponPricing applies a percentage coupon', () => {
  assert.deepEqual(
    calculateCouponPricing({
      baseAmount: 1200,
      currency: 'INR',
      coupon: {
        id: 'coupon-1',
        code: 'SAVE10',
        normalizedCode: 'SAVE10',
        status: 'active',
        discountType: 'percentage',
        discountValue: 10,
        currency: null,
        expiresAt: null,
        maxRedemptions: null,
      },
    }),
    {
      baseAmount: 1200,
      discountAmount: 120,
      finalAmount: 1080,
      currency: 'INR',
    }
  );
});

test('calculateCouponPricing normalizes legacy non-INR currencies to INR', () => {
  assert.deepEqual(
    calculateCouponPricing({
      baseAmount: 1200,
      currency: 'GBP',
      coupon: {
        id: 'coupon-legacy',
        code: 'SAVE10',
        normalizedCode: 'SAVE10',
        status: 'active',
        discountType: 'percentage',
        discountValue: 10,
        currency: null,
        expiresAt: null,
        maxRedemptions: null,
      },
    }),
    {
      baseAmount: 1200,
      discountAmount: 120,
      finalAmount: 1080,
      currency: 'INR',
    }
  );
});

test('calculateCouponPricing clamps flat coupons at zero', () => {
  assert.deepEqual(
    calculateCouponPricing({
      baseAmount: 500,
      currency: 'INR',
      coupon: {
        id: 'coupon-2',
        code: 'FLAT700',
        normalizedCode: 'FLAT700',
        status: 'active',
        discountType: 'flat',
        discountValue: 700,
        currency: 'INR',
        expiresAt: null,
        maxRedemptions: null,
      },
    }),
    {
      baseAmount: 500,
      discountAmount: 500,
      finalAmount: 0,
      currency: 'INR',
    }
  );
});

test('couponFailureMessage maps already redeemed errors to healie copy', () => {
  assert.equal(
    couponFailureMessage('already_redeemed'),
    'You have already redeemed this coupon.'
  );
});


test('applyCouponToBaseAmount returns final booking snapshot values', () => {
  assert.deepEqual(
    applyCouponToBaseAmount({
      baseAmount: 1000,
      currency: 'INR',
      coupon: {
        id: 'coupon-1',
        code: 'SAVE250',
        normalizedCode: 'SAVE250',
        status: 'active',
        discountType: 'flat',
        discountValue: 250,
        currency: 'INR',
        expiresAt: null,
        maxRedemptions: null,
      },
    }),
    {
      basePriceAmount: 1000,
      discountAmount: 250,
      finalPriceAmount: 750,
      priceAmount: 750,
    }
  );
});

test('couponFailureMessage returns the free appointment message', () => {
  assert.equal(
    couponFailureMessage('free_appointment'),
    'This consultation is free, so coupons do not apply.'
  );
});
