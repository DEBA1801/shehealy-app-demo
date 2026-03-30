export type DoctorConsultationMode = 'chat' | 'voice' | 'video' | 'in_person';

export const DOCTOR_PROFILE_CONSULTATION_MODES: DoctorConsultationMode[] = [
  'voice',
  'video',
];

export function sanitizeDoctorProfileConsultationModes(
  modes: readonly string[] | null | undefined
): DoctorConsultationMode[] {
  if (!Array.isArray(modes)) {
    return [];
  }

  return modes.filter((mode): mode is DoctorConsultationMode =>
    DOCTOR_PROFILE_CONSULTATION_MODES.includes(mode as DoctorConsultationMode)
  );
}
