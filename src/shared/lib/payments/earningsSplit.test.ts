import assert from 'node:assert/strict';
import test from 'node:test';

const { calculateHealerEarningsSplit } = await import('./earningsSplit.ts');

test('calculateHealerEarningsSplit snapshots a 30 percent service charge', () => {
  assert.deepEqual(calculateHealerEarningsSplit(120000), {
    service_charge_rate_bps: 3000,
    service_charge_subunits: 36000,
    doctor_share_subunits: 84000,
  });
});

test('calculateHealerEarningsSplit keeps odd payment totals exact', () => {
  assert.deepEqual(calculateHealerEarningsSplit(101), {
    service_charge_rate_bps: 3000,
    service_charge_subunits: 30,
    doctor_share_subunits: 71,
  });
});
