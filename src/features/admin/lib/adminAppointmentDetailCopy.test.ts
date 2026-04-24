import test from 'node:test';
import assert from 'node:assert/strict';

import {
  formatAdminPaymentStatus,
  getRazorpayPaymentIdFallback,
} from './adminAppointmentDetailCopy.ts';

test('formatAdminPaymentStatus formats payment status for admin readability', () => {
  assert.equal(formatAdminPaymentStatus('checkout_verified'), 'Checkout verified');
  assert.equal(formatAdminPaymentStatus('order_created'), 'Order created');
  assert.equal(formatAdminPaymentStatus(null), 'No payment has been created yet');
});

test('getRazorpayPaymentIdFallback explains when Razorpay payment ID is not available yet', () => {
  assert.equal(
    getRazorpayPaymentIdFallback('order_created'),
    'No Razorpay payment ID yet. It appears after checkout is verified or captured.'
  );
  assert.equal(getRazorpayPaymentIdFallback(null), 'No payment record available');
});
