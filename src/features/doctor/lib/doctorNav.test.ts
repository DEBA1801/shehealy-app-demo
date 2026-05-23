import assert from 'node:assert/strict';
import test from 'node:test';

import { doctorEarningsNavItems, doctorPrimaryNavItems } from './doctorNav.ts';

test('doctor primary navigation includes earnings', () => {
  assert.ok(
    doctorPrimaryNavItems.some(
      (item) => item.href === '/doctor/earnings' && item.label === 'Earnings'
    )
  );
});

test('doctor primary navigation does not keep payouts as a top-level item', () => {
  assert.equal(
    doctorPrimaryNavItems.some(
      (item) => item.href === '/doctor/payouts' && item.label === 'Payouts'
    ),
    false
  );
});

test('doctor earnings navigation includes payouts', () => {
  assert.ok(
    doctorEarningsNavItems.some(
      (item) => item.href === '/doctor/payouts' && item.label === 'Payouts'
    )
  );
});

test('doctor earnings navigation includes bank details', () => {
  assert.ok(
    doctorEarningsNavItems.some(
      (item) => item.href === '/doctor/bank-details' && item.label === 'Bank details'
    )
  );
});
