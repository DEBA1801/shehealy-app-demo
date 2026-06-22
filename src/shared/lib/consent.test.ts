import assert from 'node:assert/strict';
import test from 'node:test';

import {
  CURRENT_CONSENT_VERSION,
  requiresCurrentConsent,
} from './consent.ts';

test('legacy and missing consent versions require renewal', () => {
  assert.equal(
    requiresCurrentConsent({
      consent_to_ai: true,
      consent_to_data_processing: true,
      consent_version: 'legacy_unversioned',
    }),
    true,
  );
  assert.equal(
    requiresCurrentConsent({
      consent_to_ai: true,
      consent_to_data_processing: true,
      consent_version: null,
    }),
    true,
  );
});

test('current explicit consent permits AI access', () => {
  assert.equal(
    requiresCurrentConsent({
      consent_to_ai: true,
      consent_to_data_processing: true,
      consent_version: CURRENT_CONSENT_VERSION,
    }),
    false,
  );
});

test('current version still requires both consent choices', () => {
  assert.equal(
    requiresCurrentConsent({
      consent_to_ai: false,
      consent_to_data_processing: true,
      consent_version: CURRENT_CONSENT_VERSION,
    }),
    true,
  );
});
