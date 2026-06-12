import assert from 'node:assert/strict';
import test from 'node:test';

import {
  cacheAdminHealieDetail,
  clearCachedAdminHealieDetail,
  getCachedOrLoadAdminHealieDetail,
  readCachedAdminHealieDetail,
} from './adminHealieDetailCache.ts';

test('getCachedOrLoadAdminHealieDetail reuses a fresh cached detail entry', async () => {
  clearCachedAdminHealieDetail();

  let calls = 0;

  const first = await getCachedOrLoadAdminHealieDetail('patient-1', async () => {
    calls += 1;
    return { id: 'patient-1', version: 1 };
  });
  const second = await getCachedOrLoadAdminHealieDetail('patient-1', async () => {
    calls += 1;
    return { id: 'patient-1', version: 2 };
  });

  assert.deepEqual(first, { id: 'patient-1', version: 1 });
  assert.deepEqual(second, { id: 'patient-1', version: 1 });
  assert.equal(calls, 1);
});

test('getCachedOrLoadAdminHealieDetail dedupes concurrent requests', async () => {
  clearCachedAdminHealieDetail();

  let calls = 0;

  const loader = async () => {
    calls += 1;
    await new Promise((resolve) => setTimeout(resolve, 10));
    return { id: 'patient-2', version: calls };
  };

  const [first, second] = await Promise.all([
    getCachedOrLoadAdminHealieDetail('patient-2', loader),
    getCachedOrLoadAdminHealieDetail('patient-2', loader),
  ]);

  assert.deepEqual(first, { id: 'patient-2', version: 1 });
  assert.deepEqual(second, { id: 'patient-2', version: 1 });
  assert.equal(calls, 1);
});

test('readCachedAdminHealieDetail drops stale entries', () => {
  clearCachedAdminHealieDetail();

  const originalDateNow = Date.now;
  let now = 1_000;
  Date.now = () => now;

  try {
    cacheAdminHealieDetail('patient-3', { id: 'patient-3' });
    assert.deepEqual(readCachedAdminHealieDetail('patient-3'), {
      id: 'patient-3',
    });

    now += 60_001;

    assert.equal(readCachedAdminHealieDetail('patient-3'), null);
  } finally {
    Date.now = originalDateNow;
    clearCachedAdminHealieDetail();
  }
});
