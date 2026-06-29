import type { HealieConsultationMissingField } from './healieProfile';

export type BookingTherapyFor = 'individual' | 'teen' | 'couple';
export type BookingTherapyBefore = 'yes' | 'no';
export type BookingDiscussionTopic =
  | 'relationship'
  | 'career'
  | 'sexual_wellness'
  | 'academic'
  | 'lgbtqia'
  | 'psychological_disorders'
  | 'others';
export type BookingAgeBand =
  | '<18'
  | '18-25'
  | '25-30'
  | '30-40'
  | '40-50'
  | '>50';

export type BookingIntake = {
  therapy_for: BookingTherapyFor;
  therapy_before: BookingTherapyBefore;
  discussion_topics: BookingDiscussionTopic[];
  age_band: BookingAgeBand;
};

export type BookingPersonalSnapshot = {
  full_name: string;
  email: string;
  phone_number: string;
  consent_to_ai: boolean;
  consent_to_data_processing: boolean;
};

export const THERAPY_FOR_OPTIONS: Array<{
  value: BookingTherapyFor;
  label: string;
}> = [
  { value: 'individual', label: 'Individual (for myself)' },
  { value: 'teen', label: 'Teen (for my child)' },
  { value: 'couple', label: 'Couple (me and my partner)' },
];

export const THERAPY_BEFORE_OPTIONS: Array<{
  value: BookingTherapyBefore;
  label: string;
}> = [
  { value: 'yes', label: 'Yes' },
  { value: 'no', label: 'No' },
];

export const DISCUSSION_TOPIC_OPTIONS: Array<{
  value: BookingDiscussionTopic;
  label: string;
}> = [
  { value: 'relationship', label: 'Relationship' },
  { value: 'career', label: 'Career' },
  { value: 'sexual_wellness', label: 'Sexual Wellness' },
  { value: 'academic', label: 'Academic' },
  { value: 'lgbtqia', label: 'LGBTQIA+' },
  { value: 'psychological_disorders', label: 'Psychological Disorders' },
  { value: 'others', label: 'Others' },
];

export const AGE_BAND_OPTIONS: Array<{
  value: BookingAgeBand;
  label: string;
}> = [
  { value: '<18', label: '< 18' },
  { value: '18-25', label: '18-25' },
  { value: '25-30', label: '25-30' },
  { value: '30-40', label: '30-40' },
  { value: '40-50', label: '40-50' },
  { value: '>50', label: '>50' },
];

const THERAPY_FOR_VALUES = new Set(THERAPY_FOR_OPTIONS.map((option) => option.value));
const THERAPY_BEFORE_VALUES = new Set(THERAPY_BEFORE_OPTIONS.map((option) => option.value));
const DISCUSSION_TOPIC_VALUES = new Set(DISCUSSION_TOPIC_OPTIONS.map((option) => option.value));
const AGE_BAND_VALUES = new Set(AGE_BAND_OPTIONS.map((option) => option.value));

export const MISSING_FIELD_LABELS: Record<HealieConsultationMissingField, string> = {
  full_name: 'Full Name',
  date_of_birth: 'Date of Birth',
  gender: 'Gender',
  phone_number: 'Phone Number',
  gender_self_describe: 'Gender Description',
};

export const FIELD_ORDER: HealieConsultationMissingField[] = [
  'full_name',
  'date_of_birth',
  'gender',
  'gender_self_describe',
  'phone_number',
];

export function getOrderedMissingFields(
  fields: HealieConsultationMissingField[]
): HealieConsultationMissingField[] {
  return FIELD_ORDER.filter((field) => fields.includes(field));
}

export function buildBookingReturnPath(healerId: string, slotId?: string | null, isPortal = true): string {
  const params = new URLSearchParams();
  if (slotId) {
    params.set('slot', slotId);
  }
  params.set('book', '1');
  const base = isPortal ? `/healie/healers/${healerId}` : `/healers/${healerId}`;
  return `${base}?${params.toString()}`;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function getBookingIntakeValidationErrors(
  intake: Partial<BookingIntake> | Record<string, unknown> | null | undefined
): string[] {
  const errors: string[] = [];
  const candidate = isRecord(intake) ? intake : {};
  const therapyFor = candidate.therapy_for;
  const therapyBefore = candidate.therapy_before;
  const discussionTopics = candidate.discussion_topics;
  const ageBand = candidate.age_band;

  if (typeof therapyFor !== 'string' || !THERAPY_FOR_VALUES.has(therapyFor as BookingTherapyFor)) {
    errors.push('Please choose who this therapy is for.');
  }

  if (
    typeof therapyBefore !== 'string' ||
    !THERAPY_BEFORE_VALUES.has(therapyBefore as BookingTherapyBefore)
  ) {
    errors.push('Please tell us whether you have taken therapy before.');
  }

  if (!Array.isArray(discussionTopics) || discussionTopics.length === 0) {
    errors.push('Please choose at least one topic to discuss.');
  } else if (
    discussionTopics.some(
      (topic) =>
        typeof topic !== 'string' ||
        !DISCUSSION_TOPIC_VALUES.has(topic as BookingDiscussionTopic)
    )
  ) {
    errors.push('Please choose valid discussion topics.');
  }

  if (typeof ageBand !== 'string' || !AGE_BAND_VALUES.has(ageBand as BookingAgeBand)) {
    errors.push('Please choose your age range.');
  }

  return errors;
}

export function normalizeBookingIntake(value: unknown): BookingIntake | null {
  if (getBookingIntakeValidationErrors(value as Record<string, unknown>).length > 0) {
    return null;
  }

  const candidate = value as Record<string, unknown>;
  return {
    therapy_for: candidate.therapy_for as BookingTherapyFor,
    therapy_before: candidate.therapy_before as BookingTherapyBefore,
    discussion_topics: [...(candidate.discussion_topics as BookingDiscussionTopic[])],
    age_band: candidate.age_band as BookingAgeBand,
  };
}

function getOptionLabel<T extends string>(
  options: Array<{ value: T; label: string }>,
  value: T
): string {
  return options.find((option) => option.value === value)?.label ?? value;
}

export function formatBookingIntakeValue(
  field: keyof BookingIntake,
  value: BookingIntake[keyof BookingIntake]
): string {
  if (field === 'therapy_for') {
    return getOptionLabel(THERAPY_FOR_OPTIONS, value as BookingTherapyFor);
  }

  if (field === 'therapy_before') {
    return getOptionLabel(THERAPY_BEFORE_OPTIONS, value as BookingTherapyBefore);
  }

  if (field === 'age_band') {
    return getOptionLabel(AGE_BAND_OPTIONS, value as BookingAgeBand);
  }

  return (value as BookingDiscussionTopic[])
    .map((topic) => getOptionLabel(DISCUSSION_TOPIC_OPTIONS, topic))
    .join(', ');
}

export function buildBookingIntakeNote(intake: BookingIntake): string {
  return [
    `Therapy for: ${formatBookingIntakeValue('therapy_for', intake.therapy_for)}`,
    `Taken therapy before: ${formatBookingIntakeValue('therapy_before', intake.therapy_before)}`,
    `Topics: ${formatBookingIntakeValue('discussion_topics', intake.discussion_topics)}`,
    `Age range: ${formatBookingIntakeValue('age_band', intake.age_band)}`,
  ].join('\n');
}
