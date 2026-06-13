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

  const first = await getCachedOrLoadAdminHealieDetail('healie-1', async () => {
    calls += 1;
    return { id: 'healie-1', version: 1 };
  });
  const second = await getCachedOrLoadAdminHealieDetail('healie-1', async () => {
    calls += 1;
    return { id: 'healie-1', version: 2 };
  });

  assert.deepEqual(first, { id: 'healie-1', version: 1 });
  assert.deepEqual(second, { id: 'healie-1', version: 1 });
  assert.equal(calls, 1);
});

test('getCachedOrLoadAdminHealieDetail dedupes concurrent requests', async () => {
  clearCachedAdminHealieDetail();

  let calls = 0;

  const loader = async () => {
    calls += 1;
    await new Promise((resolve) => setTimeout(resolve, 10));
    return { id: 'healie-2', version: calls };
  };

  const [first, second] = await Promise.all([
    getCachedOrLoadAdminHealieDetail('healie-2', loader),
    getCachedOrLoadAdminHealieDetail('healie-2', loader),
  ]);

  assert.deepEqual(first, { id: 'healie-2', version: 1 });
  assert.deepEqual(second, { id: 'healie-2', version: 1 });
  assert.equal(calls, 1);
});

test('readCachedAdminHealieDetail drops stale entries', () => {
  clearCachedAdminHealieDetail();

  const originalDateNow = Date.now;
  let now = 1_000;
  Date.now = () => now;

  try {
    cacheAdminHealieDetail('healie-3', { id: 'healie-3' });
    assert.deepEqual(readCachedAdminHealieDetail('healie-3'), {
      id: 'healie-3',
    });

    now += 60_001;

    assert.equal(readCachedAdminHealieDetail('healie-3'), null);
  } finally {
    Date.now = originalDateNow;
    clearCachedAdminHealieDetail();
  }
});
