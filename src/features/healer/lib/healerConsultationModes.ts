export type HealerConsultationMode = 'chat' | 'voice' | 'video' | 'in_person';

export const HEALER_PROFILE_CONSULTATION_MODES: HealerConsultationMode[] = [
  'voice',
  'video',
];

export function sanitizeHealerProfileConsultationModes(
  modes: readonly string[] | null | undefined
): HealerConsultationMode[] {
  if (!Array.isArray(modes)) {
    return [];
  }

  return modes.filter((mode): mode is HealerConsultationMode =>
    HEALER_PROFILE_CONSULTATION_MODES.includes(mode as HealerConsultationMode)
  );
}
