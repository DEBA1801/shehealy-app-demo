import test from 'node:test';
import assert from 'node:assert/strict';

import {
  AGE_BAND_OPTIONS,
  DISCUSSION_TOPIC_OPTIONS,
  MISSING_FIELD_LABELS,
  FIELD_ORDER,
  buildBookingIntakeNote,
  getBookingIntakeValidationErrors,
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

test('booking intake validation accepts complete requested form details', () => {
  const errors = getBookingIntakeValidationErrors({
    therapy_for: 'individual',
    therapy_before: 'no',
    discussion_topics: ['relationship', 'career'],
    age_band: '25-30',
  });

  assert.deepEqual(errors, []);
});

test('booking intake validation requires every step-one field', () => {
  const errors = getBookingIntakeValidationErrors({
    therapy_for: '',
    therapy_before: '',
    discussion_topics: [],
    age_band: '',
  });

  assert.deepEqual(errors, [
    'Please choose who this therapy is for.',
    'Please tell us whether you have taken therapy before.',
    'Please choose at least one topic to discuss.',
    'Please choose your age range.',
  ]);
});

test('booking intake validation rejects unknown topic and age values', () => {
  const errors = getBookingIntakeValidationErrors({
    therapy_for: 'individual',
    therapy_before: 'yes',
    discussion_topics: ['relationship', 'unknown_topic'],
    age_band: '18-25',
  });

  assert.deepEqual(errors, ['Please choose valid discussion topics.']);

  assert.ok(AGE_BAND_OPTIONS.some((option) => option.value === '<18'));
  assert.ok(DISCUSSION_TOPIC_OPTIONS.some((option) => option.value === 'others'));
});

test('booking intake note summarizes all selected details for appointment context', () => {
  assert.equal(
    buildBookingIntakeNote({
      therapy_for: 'couple',
      therapy_before: 'yes',
      discussion_topics: ['relationship', 'others'],
      age_band: '30-40',
    }),
    'Therapy for: Couple (me and my partner)\nTaken therapy before: Yes\nTopics: Relationship, Others\nAge range: 30-40'
  );
});
