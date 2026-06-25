import test from 'node:test';
import assert from 'node:assert/strict';

import {
  MISSING_FIELD_LABELS,
  FIELD_ORDER,
  getOrderedMissingFields,
  buildBookingReturnPath,
} from './healerBookingFlow.ts';
import type { HealieConsultationMissingField } from './healieProfile';

test('buildBookingReturnPath builds the correct URL with or without slot ID', () => {
  assert.equal(
    buildBookingReturnPath('healer-123'),
    '/healie/healers/healer-123?book=1'
  );

  assert.equal(
    buildBookingReturnPath('healer-123', 'slot-456'),
    '/healie/healers/healer-123?slot=slot-456&book=1'
  );

  assert.equal(
    buildBookingReturnPath('healer-123', null, false),
    '/healers/healer-123?book=1'
  );

  assert.equal(
    buildBookingReturnPath('healer-123', 'slot-456', false),
    '/healers/healer-123?slot=slot-456&book=1'
  );
});

test('MISSING_FIELD_LABELS contains all required labels', () => {
  assert.equal(MISSING_FIELD_LABELS.full_name, 'Full Name');
  assert.equal(MISSING_FIELD_LABELS.date_of_birth, 'Date of Birth');
  assert.equal(MISSING_FIELD_LABELS.gender, 'Gender');
  assert.equal(MISSING_FIELD_LABELS.phone_number, 'Phone Number');
  assert.equal(MISSING_FIELD_LABELS.gender_self_describe, 'Gender Description');
});

test('getOrderedMissingFields orders fields correctly according to FIELD_ORDER', () => {
  const unordered: HealieConsultationMissingField[] = ['phone_number', 'full_name', 'gender'];
  const ordered = getOrderedMissingFields(unordered);

  assert.deepEqual(ordered, ['full_name', 'gender', 'phone_number']);
  
  // Checks order matches FIELD_ORDER
  assert.deepEqual(FIELD_ORDER, [
    'full_name',
    'date_of_birth',
    'gender',
    'gender_self_describe',
    'phone_number',
  ]);
});
