export const HEALER_SPECIALIZATION_OPTIONS = [
  "Psychiatrist",
  "Psychologist",
  "Emotional Support Listener",
] as const;

export type HealerSpecialization = (typeof HEALER_SPECIALIZATION_OPTIONS)[number];

const NORMALIZED_HEALER_SPECIALIZATIONS = new Map<string, HealerSpecialization>(
  HEALER_SPECIALIZATION_OPTIONS.map((option) => [option.toLowerCase(), option]),
);

export function normalizeHealerSpecialization(
  value: unknown,
): HealerSpecialization | null {
  if (typeof value !== "string") {
    return null;
  }

  return NORMALIZED_HEALER_SPECIALIZATIONS.get(value.trim().toLowerCase()) ?? null;
}

export function formatHealerSpecialization(
  value: unknown,
): HealerSpecialization | null {
  return normalizeHealerSpecialization(value);
}
