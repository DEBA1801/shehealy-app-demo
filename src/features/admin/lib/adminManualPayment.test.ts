import assert from 'node:assert/strict';
import test from 'node:test';

import {
  buildManualPaymentCapturePayload,
  getManualPaymentConfirmationAvailability,
  normalizeManualPaymentConfirmationInput,
} from './adminManualPayment.ts';

test('manual payment confirmation requires an admin reason', () => {
  assert.throws(
    () => normalizeManualPaymentConfirmationInput({ reason: '   ' }),
    /A reason is required to manually mark this payment as paid\./
  );
});

test('manual payment confirmation trims optional Razorpay payment ids', () => {
  assert.deepEqual(
    normalizeManualPaymentConfirmationInput({
      reason: 'Confirmed in Razorpay dashboard',
      razorpayPaymentId: '  pay_test123  ',
    }),
    {
      reason: 'Confirmed in Razorpay dashboard',
      razorpayPaymentId: 'pay_test123',
    }
  );
});

test('manual payment confirmation is available for recoverable paid appointment states', () => {
  assert.deepEqual(
    getManualPaymentConfirmationAvailability({
      appointmentStatus: 'payment_expired',
      paymentStatus: 'order_created',
      hasPayment: true,
    }),
    {
      available: true,
      message: null,
    }
  );
});

test('manual payment confirmation is unavailable for already captured payments', () => {
  assert.deepEqual(
    getManualPaymentConfirmationAvailability({
      appointmentStatus: 'requested',
      paymentStatus: 'captured',
      hasPayment: true,
    }),
    {
      available: false,
      message: 'This payment is already marked as captured.',
    }
  );
});

test('manual payment capture payload records the admin override context', () => {
  assert.deepEqual(
    buildManualPaymentCapturePayload({
      adminUserId: 'admin-user-id',
      reason: 'Confirmed in Razorpay dashboard',
      razorpayPaymentId: 'pay_test123',
      markedPaidAt: '2026-04-26T10:30:00.000Z',
    }),
    {
      source: 'admin_manual_payment_confirmation',
      admin_user_id: 'admin-user-id',
      reason: 'Confirmed in Razorpay dashboard',
      razorpay_payment_id: 'pay_test123',
      marked_paid_at: '2026-04-26T10:30:00.000Z',
    }
  );
});
