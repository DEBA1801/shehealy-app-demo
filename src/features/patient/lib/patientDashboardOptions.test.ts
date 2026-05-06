import test from 'node:test';
import assert from 'node:assert/strict';

import { shouldNormalizePatientDashboardStatuses } from './patientDashboardOptions.ts';

test('patient dashboard status normalization defaults on', () => {
  assert.equal(shouldNormalizePatientDashboardStatuses(), true);
  assert.equal(shouldNormalizePatientDashboardStatuses({}), true);
});

test('patient dashboard status normalization can be disabled for render-only loads', () => {
  assert.equal(
    shouldNormalizePatientDashboardStatuses({ normalizeStatuses: false }),
    false
  );
});
