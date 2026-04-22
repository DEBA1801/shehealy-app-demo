import assert from 'node:assert/strict';
import test from 'node:test';

import {
  cacheAdminPatientDetail,
  clearCachedAdminPatientDetail,
  getCachedOrLoadAdminPatientDetail,
  readCachedAdminPatientDetail,
} from './adminPatientDetailCache.ts';

test('getCachedOrLoadAdminPatientDetail reuses a fresh cached detail entry', async () => {
  clearCachedAdminPatientDetail();

  let calls = 0;

  const first = await getCachedOrLoadAdminPatientDetail('patient-1', async () => {
    calls += 1;
    return { id: 'patient-1', version: 1 };
  });
  const second = await getCachedOrLoadAdminPatientDetail('patient-1', async () => {
    calls += 1;
    return { id: 'patient-1', version: 2 };
  });

  assert.deepEqual(first, { id: 'patient-1', version: 1 });
  assert.deepEqual(second, { id: 'patient-1', version: 1 });
  assert.equal(calls, 1);
});

test('getCachedOrLoadAdminPatientDetail dedupes concurrent requests', async () => {
  clearCachedAdminPatientDetail();

  let calls = 0;

  const loader = async () => {
    calls += 1;
    await new Promise((resolve) => setTimeout(resolve, 10));
    return { id: 'patient-2', version: calls };
  };

  const [first, second] = await Promise.all([
    getCachedOrLoadAdminPatientDetail('patient-2', loader),
    getCachedOrLoadAdminPatientDetail('patient-2', loader),
  ]);

  assert.deepEqual(first, { id: 'patient-2', version: 1 });
  assert.deepEqual(second, { id: 'patient-2', version: 1 });
  assert.equal(calls, 1);
});

test('readCachedAdminPatientDetail drops stale entries', () => {
  clearCachedAdminPatientDetail();

  const originalDateNow = Date.now;
  let now = 1_000;
  Date.now = () => now;

  try {
    cacheAdminPatientDetail('patient-3', { id: 'patient-3' });
    assert.deepEqual(readCachedAdminPatientDetail('patient-3'), {
      id: 'patient-3',
    });

    now += 60_001;

    assert.equal(readCachedAdminPatientDetail('patient-3'), null);
  } finally {
    Date.now = originalDateNow;
    clearCachedAdminPatientDetail();
  }
});
