import assert from 'node:assert/strict';
import test from 'node:test';

import { isMissingAppointmentsPricingColumnError } from './appointmentPricingSchema.ts';

test('isMissingAppointmentsPricingColumnError matches schema cache drift errors', () => {
  assert.equal(
    isMissingAppointmentsPricingColumnError({
      message:
        "Could not find the 'consultation_charge_type' column of 'appointments' in the schema cache",
    }),
    true
  );
});

test('isMissingAppointmentsPricingColumnError matches missing column errors', () => {
  assert.equal(
    isMissingAppointmentsPricingColumnError({
      message: 'column base_price_amount does not exist',
    }),
    true
  );
});

test('isMissingAppointmentsPricingColumnError ignores unrelated errors', () => {
  assert.equal(
    isMissingAppointmentsPricingColumnError({
      message: 'Failed to load the selected slot.',
    }),
    false
  );
});
