import assert from 'node:assert/strict';
import test from 'node:test';

import { normalizeAppointmentPaymentCurrency } from './currency.ts';

test('appointment payments always use INR even when legacy profile currency differs', () => {
  assert.equal(normalizeAppointmentPaymentCurrency('GBP'), 'INR');
  assert.equal(normalizeAppointmentPaymentCurrency('usd'), 'INR');
  assert.equal(normalizeAppointmentPaymentCurrency(null), 'INR');
  assert.equal(normalizeAppointmentPaymentCurrency('INR'), 'INR');
});
