import assert from 'node:assert/strict';
import test from 'node:test';

import { doctorPrimaryNavItems } from './doctorNav.ts';

test('doctor primary navigation includes earnings', () => {
  assert.ok(
    doctorPrimaryNavItems.some(
      (item) => item.href === '/doctor/earnings' && item.label === 'Earnings'
    )
  );
});
