import assert from 'node:assert/strict';
import test from 'node:test';

import {
  getBookableSlotWindow,
  isWithinBookableSlotWindow,
} from './doctorSlotWindow.ts';

test('getBookableSlotWindow returns a 90 day booking window from now', () => {
  const now = new Date('2026-05-06T09:30:00.000Z');

  assert.deepEqual(getBookableSlotWindow(now), {
    startsAtIso: '2026-05-06T09:30:00.000Z',
    endsAtIso: '2026-08-04T09:30:00.000Z',
    startsAtMs: Date.parse('2026-05-06T09:30:00.000Z'),
    endsAtMs: Date.parse('2026-08-04T09:30:00.000Z'),
  });
});

test('isWithinBookableSlotWindow rejects past and beyond-horizon slots', () => {
  const window = getBookableSlotWindow(new Date('2026-05-06T09:30:00.000Z'));

  assert.equal(
    isWithinBookableSlotWindow('2026-05-06T09:29:59.999Z', window),
    false
  );
  assert.equal(
    isWithinBookableSlotWindow('2026-05-06T09:30:00.000Z', window),
    true
  );
  assert.equal(
    isWithinBookableSlotWindow('2026-08-04T09:30:00.000Z', window),
    true
  );
  assert.equal(
    isWithinBookableSlotWindow('2026-08-04T09:30:00.001Z', window),
    false
  );
});
