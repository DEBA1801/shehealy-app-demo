import assert from 'node:assert/strict';
import test from 'node:test';

import {
  DonationValidationError,
  assertDonationPaymentMatches,
  normalizeDonationInput,
} from './donations.ts';

test('normalizeDonationInput keeps bank transfers pending and trims public fields', () => {
  const result = normalizeDonationInput({
    name: '  Asha  ',
    email: '  asha@example.com ',
    amount: 1500,
    currency: 'inr',
    frequency: 'once',
    is_anonymous: false,
    message: '  With gratitude  ',
    payment_method: 'bank',
  });

  assert.deepEqual(result, {
    name: 'Asha',
    email: 'asha@example.com',
    amount: 1500,
    amountSubunits: 150000,
    currency: 'INR',
    frequency: 'once',
    isAnonymous: false,
    message: 'With gratitude',
    paymentMethod: 'bank',
  });
});

test('normalizeDonationInput rejects invalid email and out-of-range amounts', () => {
  assert.throws(
    () =>
      normalizeDonationInput({
        email: 'not-an-email',
        amount: 1,
        payment_method: 'upi',
      }),
    DonationValidationError,
  );

  assert.throws(
    () =>
      normalizeDonationInput({
        email: 'asha@example.com',
        amount: 10_000_001,
        payment_method: 'upi',
      }),
    /amount must be between/i,
  );
});

test('assertDonationPaymentMatches rejects a payment for another order', () => {
  assert.throws(
    () =>
      assertDonationPaymentMatches({
        donation: {
          amount: 500,
          currency: 'INR',
          razorpay_order_id: 'order_expected',
          status: 'pending',
        },
        submittedOrderId: 'order_other',
        payment: {
          id: 'pay_123',
          order_id: 'order_other',
          amount: 50000,
          currency: 'INR',
          status: 'captured',
        },
      }),
    /order does not match/i,
  );
});

test('assertDonationPaymentMatches rejects amount, currency, and capture mismatches', () => {
  const donation = {
    amount: 500,
    currency: 'INR',
    razorpay_order_id: 'order_123',
    status: 'pending' as const,
  };

  assert.throws(
    () =>
      assertDonationPaymentMatches({
        donation,
        submittedOrderId: 'order_123',
        payment: {
          id: 'pay_123',
          order_id: 'order_123',
          amount: 49999,
          currency: 'INR',
          status: 'captured',
        },
      }),
    /amount does not match/i,
  );

  assert.throws(
    () =>
      assertDonationPaymentMatches({
        donation,
        submittedOrderId: 'order_123',
        payment: {
          id: 'pay_123',
          order_id: 'order_123',
          amount: 50000,
          currency: 'USD',
          status: 'captured',
        },
      }),
    /currency does not match/i,
  );

  assert.throws(
    () =>
      assertDonationPaymentMatches({
        donation,
        submittedOrderId: 'order_123',
        payment: {
          id: 'pay_123',
          order_id: 'order_123',
          amount: 50000,
          currency: 'INR',
          status: 'authorized',
        },
      }),
    /not captured/i,
  );
});

test('assertDonationPaymentMatches treats an already completed matching payment as idempotent', () => {
  assert.doesNotThrow(() =>
    assertDonationPaymentMatches({
      donation: {
        amount: 500,
        currency: 'INR',
        razorpay_order_id: 'order_123',
        razorpay_payment_id: 'pay_123',
        status: 'completed',
      },
      submittedOrderId: 'order_123',
      payment: {
        id: 'pay_123',
        order_id: 'order_123',
        amount: 50000,
        currency: 'INR',
        status: 'captured',
      },
    }),
  );
});
