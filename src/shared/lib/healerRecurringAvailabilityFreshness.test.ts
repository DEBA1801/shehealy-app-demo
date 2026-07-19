import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const source = readFileSync(
  new URL('./healerRecurringAvailabilityCore.ts', import.meta.url),
  'utf8'
);

test('recurring availability skips regeneration while its horizon is fresh', () => {
  assert.match(source, /minimumFreshUntil/);
  assert.match(source, /rulesNeedingGeneration/);
  assert.match(source, /if \(rulesNeedingGeneration\.length === 0\) \{\s*return;\s*\}/);
});

test('availability edits invalidate the previously generated horizon', () => {
  assert.match(source, /generated_until: null/);
});
