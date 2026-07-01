import assert from 'node:assert/strict';
import test from 'node:test';

import { isAllowedHealerAppointmentStatusTransition } from './healerAppointmentTransitions.ts';

test('healer status transitions do not allow confirming requested appointments', () => {
  assert.equal(
    isAllowedHealerAppointmentStatusTransition({
      currentStatus: 'requested',
      nextStatus: 'confirmed',
    }),
    false
  );
});
