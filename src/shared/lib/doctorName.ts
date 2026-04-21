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

export function getDoctorDisplayInitials(
  name: string | null | undefined,
  fallback = 'DR'
): string {
  const trimmed = name?.trim();

  if (!trimmed) {
    return fallback;
  }

  const parts = trimmed
    .split(/\s+/)
    .filter((part) => !/^(dr|doctor)\.?$/i.test(part));

  if (parts.length === 0) {
    return fallback;
  }

  if (parts.length === 1) {
    return parts[0].slice(0, 2).toUpperCase();
  }

  return `${parts[0][0] ?? ''}${parts[parts.length - 1][0] ?? ''}`.toUpperCase() || fallback;
}
