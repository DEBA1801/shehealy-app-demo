import type { HealieConsultationMissingField } from './healieProfile';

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

