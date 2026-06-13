import test from 'node:test';
import assert from 'node:assert/strict';

import { shouldNormalizeHealieDashboardStatuses } from './healieDashboardOptions.ts';

test('healie dashboard status normalization defaults on', () => {
  assert.equal(shouldNormalizeHealieDashboardStatuses(), true);
  assert.equal(shouldNormalizeHealieDashboardStatuses({}), true);
});

test('healie dashboard status normalization can be disabled for render-only loads', () => {
  assert.equal(
    shouldNormalizeHealieDashboardStatuses({ normalizeStatuses: false }),
    false
  );
});
