export type PatientConsultationGender =
  | 'female'
  | 'male'
  | 'non_binary'
  | 'prefer_not_to_say'
  | 'self_describe';

export type PatientConsultationProfileFields = {
  date_of_birth: string | null;
  gender: PatientConsultationGender | null;
  gender_self_describe: string | null;
  phone_number: string | null;
};

export type PatientConsultationProfileSnapshot = {
  full_name: string | null;
} & PatientConsultationProfileFields;

export type PatientConsultationMissingField =
  | 'full_name'
  | 'date_of_birth'
  | 'gender'
  | 'gender_self_describe'
  | 'phone_number';

export const PATIENT_CONSULTATION_GENDER_OPTIONS: Array<{
  value: PatientConsultationGender;
  label: string;
}> = [
  { value: 'female', label: 'Female' },
  { value: 'male', label: 'Male' },
  { value: 'non_binary', label: 'Non-binary' },
  { value: 'prefer_not_to_say', label: 'Prefer not to say' },
  { value: 'self_describe', label: 'Self-describe' },
];

function isValidDateParts(year: number, month: number, day: number): boolean {
  const date = new Date(Date.UTC(year, month - 1, day));

  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

export function normalizePatientFullName(value: string | null | undefined): string | null {
  const normalized = value?.trim();
  return normalized ? normalized : null;
}

export function normalizePatientPhoneNumber(value: string | null | undefined): string | null {
  const normalized = value?.replace(/\s+/g, ' ').trim();
  return normalized ? normalized : null;
}

export function isValidPatientPhoneNumber(value: string | null | undefined): boolean {
  const normalized = normalizePatientPhoneNumber(value);

  if (!normalized || normalized.length > 24) {
    return false;
  }

  if (!/^[+\d().\-\s]+$/.test(normalized)) {
    return false;
  }

  const digitCount = normalized.replace(/\D/g, '').length;
  return digitCount >= 8 && digitCount <= 15;
}

export function normalizePatientDateOfBirth(value: string | null | undefined): string | null {
  const normalized = value?.trim();

  if (!normalized) {
    return null;
  }

  const match = normalized.match(/^(\d{4})-(\d{2})-(\d{2})$/);

  if (!match) {
    return null;
  }

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);

  if (!isValidDateParts(year, month, day)) {
    return null;
  }

  return `${match[1]}-${match[2]}-${match[3]}`;
}

export function isValidPastDateOfBirth(value: string | null | undefined): boolean {
  const normalized = normalizePatientDateOfBirth(value);

  if (!normalized) {
    return false;
  }

  const date = new Date(`${normalized}T00:00:00.000Z`);
  const today = new Date();
  const todayUtc = Date.UTC(
    today.getUTCFullYear(),
    today.getUTCMonth(),
    today.getUTCDate()
  );

  return date.getTime() < todayUtc;
}

export function normalizePatientGenderSelfDescribe(
  value: string | null | undefined
): string | null {
  const normalized = value?.trim();
  return normalized ? normalized : null;
}

export function formatPatientGenderLabel(
  gender: PatientConsultationGender | null | undefined,
  selfDescribe?: string | null
): string | null {
  switch (gender) {
    case 'female':
      return 'Female';
    case 'male':
      return 'Male';
    case 'non_binary':
      return 'Non-binary';
    case 'prefer_not_to_say':
      return 'Prefer not to say';
    case 'self_describe':
      return normalizePatientGenderSelfDescribe(selfDescribe) ?? 'Self-described';
    default:
      return null;
  }
}

export function computeAgeFromDateOfBirth(
  dateOfBirth: string | null | undefined,
  referenceDate = new Date()
): number | null {
  const normalized = normalizePatientDateOfBirth(dateOfBirth);

  if (!normalized || !isValidPastDateOfBirth(normalized)) {
    return null;
  }

  const [yearString, monthString, dayString] = normalized.split('-');
  const birthYear = Number(yearString);
  const birthMonth = Number(monthString);
  const birthDay = Number(dayString);

  let age = referenceDate.getUTCFullYear() - birthYear;
  const hasHadBirthdayThisYear =
    referenceDate.getUTCMonth() + 1 > birthMonth ||
    (referenceDate.getUTCMonth() + 1 === birthMonth &&
      referenceDate.getUTCDate() >= birthDay);

  if (!hasHadBirthdayThisYear) {
    age -= 1;
  }

  return age >= 0 ? age : null;
}

export function getPatientConsultationProfileMissingFields(
  profile: PatientConsultationProfileSnapshot
): PatientConsultationMissingField[] {
  const missingFields: PatientConsultationMissingField[] = [];

  if (!normalizePatientFullName(profile.full_name)) {
    missingFields.push('full_name');
  }

  if (!isValidPastDateOfBirth(profile.date_of_birth)) {
    missingFields.push('date_of_birth');
  }

  if (!profile.gender) {
    missingFields.push('gender');
  }

  if (!isValidPatientPhoneNumber(profile.phone_number)) {
    missingFields.push('phone_number');
  }

  if (
    profile.gender === 'self_describe' &&
    !normalizePatientGenderSelfDescribe(profile.gender_self_describe)
  ) {
    missingFields.push('gender_self_describe');
  }

  return missingFields;
}

export function isPatientConsultationProfileComplete(
  profile: PatientConsultationProfileSnapshot
): boolean {
  return getPatientConsultationProfileMissingFields(profile).length === 0;
}
