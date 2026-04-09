export function formatDoctorDisplayName(
  name: string | null | undefined,
  fallback = 'SheHealy doctor'
): string {
  const trimmed = name?.trim();

  if (!trimmed) {
    return fallback;
  }

  if (/^(dr\.?|doctor)\s+/i.test(trimmed)) {
    return trimmed.replace(/^doctor\s+/i, 'Dr. ');
  }

  return `Dr. ${trimmed}`;
}
