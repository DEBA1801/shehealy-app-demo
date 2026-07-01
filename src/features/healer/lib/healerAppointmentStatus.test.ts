import assert from 'node:assert/strict';
import test from 'node:test';

import {
  getHealerAppointmentQuickActions,
} from './healerAppointmentStatus.ts';

test('healer quick actions do not allow confirming requested appointments', () => {
  const actions = getHealerAppointmentQuickActions({
    status: 'requested',
    startsAt: '2026-07-03T10:00:00.000Z',
    endsAt: '2026-07-03T11:00:00.000Z',
    canReschedule: true,
  });

  assert.equal(actions.some((action) => action.id === 'confirm'), false);
  assert.equal(actions.some((action) => action.id === 'cancel'), true);
});
