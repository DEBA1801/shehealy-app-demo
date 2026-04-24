import assert from 'node:assert/strict';
import test from 'node:test';

const {
  adminCouponFormValuesFromCoupon,
  adminCouponExpiryStateFromFormValue,
  adminCouponExpiryValueFromState,
  buildAdminCouponCalendarCells,
  filterAdminCouponsByStatus,
  formatAdminCouponExpirySummary,
  getAdminCouponStatusActionLabel,
  getAdminCouponStatusLabel,
  getAdminCouponQuickExpirySelection,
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

test('getAdminCouponStatusActionLabel returns delete for active coupons', () => {
  assert.equal(getAdminCouponStatusActionLabel('active'), 'Delete coupon');
});

test('getAdminCouponStatusLabel maps retired coupons to deleted copy', () => {
  assert.equal(getAdminCouponStatusLabel('active'), 'Active');
  assert.equal(getAdminCouponStatusLabel('retired'), 'Deleted');
});

test('filterAdminCouponsByStatus filters active and deleted coupon views', () => {
  const coupons = [
    { id: 'one', status: 'active' },
    { id: 'two', status: 'retired' },
    { id: 'three', status: 'active' },
  ] as const;

  assert.deepEqual(
    filterAdminCouponsByStatus(coupons, 'active').map((coupon) => coupon.id),
    ['one', 'three']
  );
  assert.deepEqual(
    filterAdminCouponsByStatus(coupons, 'deleted').map((coupon) => coupon.id),
    ['two']
  );
  assert.equal(filterAdminCouponsByStatus(coupons, 'all'), coupons);
});

test('adminCouponExpiryStateFromFormValue hydrates date and time from a local form value', () => {
  assert.deepEqual(adminCouponExpiryStateFromFormValue('2026-05-01T16:00'), {
    expiryEnabled: true,
    selectedDate: '2026-05-01',
    selectedTime: '16:00',
    visibleMonth: '2026-05',
  });
});

test('adminCouponExpiryValueFromState clears expires_at when no expiry is enabled', () => {
  assert.equal(
    adminCouponExpiryValueFromState({
      expiryEnabled: false,
      selectedDate: '2026-05-01',
      selectedTime: '23:59',
    }),
    ''
  );
});

test('buildAdminCouponCalendarCells marks the selected day in the visible month grid', () => {
  const cells = buildAdminCouponCalendarCells({
    visibleMonth: '2026-04',
    selectedDate: '2026-04-23',
    todayDate: '2026-04-10',
  });

  const selectedCell = cells.find((cell) => cell.dateValue === '2026-04-23');

  assert.equal(cells.length, 35);
  assert.deepEqual(selectedCell, {
    key: '2026-04-23',
    dateValue: '2026-04-23',
    dayNumber: 23,
    isCurrentMonth: true,
    isSelected: true,
    isToday: false,
  });
});

test('getAdminCouponQuickExpirySelection returns end-of-month date and time', () => {
  assert.deepEqual(
    getAdminCouponQuickExpirySelection({
      preset: 'end_of_month',
      nowDate: '2026-04-23',
    }),
    {
      selectedDate: '2026-04-30',
      selectedTime: '23:59',
      visibleMonth: '2026-04',
    }
  );
});

test('formatAdminCouponExpirySummary returns a readable expiry sentence', () => {
  assert.equal(
    formatAdminCouponExpirySummary({
      expiryEnabled: true,
      selectedDate: '2026-04-23',
      selectedTime: '23:59',
    }),
    'Expires on 23 Apr 2026 at 11:59 PM'
  );
});
