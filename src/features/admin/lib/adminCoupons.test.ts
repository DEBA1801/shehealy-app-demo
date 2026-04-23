import assert from 'node:assert/strict';
import test from 'node:test';

const {
  adminCouponFormValuesFromCoupon,
  getAdminCouponStatusActionLabel,
  normalizeAdminCouponCode,
} = await import('./adminCoupons.ts');
const { adminPrimaryNavItems, adminCouponsNavItems } = await import('./adminNav.ts');

test('normalizeAdminCouponCode uppercases and trims admin coupon input', () => {
  assert.equal(normalizeAdminCouponCode(' spring50 '), 'SPRING50');
});

test('adminPrimaryNavItems includes coupons navigation', () => {
  assert.equal(
    adminPrimaryNavItems.some((item) => item.href === '/admin/coupons'),
    true
  );
});

test('adminCouponsNavItems includes all coupons and add new routes', () => {
  assert.deepEqual(
    adminCouponsNavItems.map((item) => item.href),
    ['/admin/coupons', '/admin/coupons/add-new']
  );
});

test('adminCouponFormValuesFromCoupon maps an existing coupon into edit form state', () => {
  assert.deepEqual(
    adminCouponFormValuesFromCoupon({
      code: 'SAVE20',
      discount_type: 'flat',
      discount_value: 250,
      currency: 'INR',
      expires_at: '2026-05-01T10:30:00.000Z',
      max_redemptions: 20,
      notes: 'Backfill campaign',
    }),
    {
      code: 'SAVE20',
      discount_type: 'flat',
      discount_value: '250',
      currency: 'INR',
      expires_at: '2026-05-01T16:00',
      max_redemptions: '20',
      notes: 'Backfill campaign',
    }
  );
});

test('getAdminCouponStatusActionLabel returns restore for retired coupons', () => {
  assert.equal(getAdminCouponStatusActionLabel('retired'), 'Restore coupon');
});
