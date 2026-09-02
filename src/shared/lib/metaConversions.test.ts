import assert from 'node:assert/strict';
import test from 'node:test';

import {
  isAllowedMetaSourceUrl,
  isMetaEventName,
  isValidMetaEventId,
  sanitizeMetaCustomData,
} from './metaConversions.ts';

test('accepts only supported standard Meta event names and safe event IDs', () => {
  assert.equal(isMetaEventName('Schedule'), true);
  assert.equal(isMetaEventName('CustomHealthCondition'), false);
  assert.equal(isValidMetaEventId('schedule.12345678'), true);
  assert.equal(isValidMetaEventId('bad event id'), false);
});

test('restricts event source URLs to configured first-party origins', () => {
  const origins = new Set(['https://www.shehealy.com']);

  assert.equal(
    isAllowedMetaSourceUrl(
      'https://www.shehealy.com/healers/example',
      origins,
    ),
    true,
  );
  assert.equal(
    isAllowedMetaSourceUrl('https://attacker.example/healers/example', origins),
    false,
  );
});

test('drops sensitive or unexpected custom fields before Conversions API delivery', () => {
  assert.deepEqual(
    sanitizeMetaCustomData('Schedule', {
      content_category: 'consultation',
      currency: 'INR',
      value: 1500,
      symptoms: 'private intake answer',
      provider_name: 'Private provider',
    }),
    {
      content_category: 'consultation',
      currency: 'INR',
      value: 1500,
    },
  );
});
