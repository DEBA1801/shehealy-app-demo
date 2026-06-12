import test from 'node:test';
import assert from 'node:assert/strict';

import { shouldNormalizeHealieDashboardStatuses } from './healieDashboardOptions.ts';

test('patient dashboard status normalization defaults on', () => {
  assert.equal(shouldNormalizeHealieDashboardStatuses(), true);
  assert.equal(shouldNormalizeHealieDashboardStatuses({}), true);
});

test('patient dashboard status normalization can be disabled for render-only loads', () => {
  assert.equal(
    shouldNormalizeHealieDashboardStatuses({ normalizeStatuses: false }),
    false
  );
});
