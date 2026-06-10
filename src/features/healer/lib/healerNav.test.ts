import assert from 'node:assert/strict';
import test from 'node:test';

import { healerEarningsNavItems, healerPrimaryNavItems } from './healerNav.ts';

test('healer primary navigation includes earnings', () => {
  assert.ok(
    healerPrimaryNavItems.some(
      (item) => item.href === '/healer/earnings' && item.label === 'Earnings'
    )
  );
});

test('healer primary navigation does not keep payouts as a top-level item', () => {
  assert.equal(
    healerPrimaryNavItems.some(
      (item) => item.href === '/healer/payouts' && item.label === 'Payouts'
    ),
    false
  );
});

test('healer earnings navigation includes payouts', () => {
  assert.ok(
    healerEarningsNavItems.some(
      (item) => item.href === '/healer/payouts' && item.label === 'Payouts'
    )
  );
});

test('healer earnings navigation includes bank details', () => {
  assert.ok(
    healerEarningsNavItems.some(
      (item) => item.href === '/healer/bank-details' && item.label === 'Bank details'
    )
  );
});
