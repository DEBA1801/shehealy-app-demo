export function formatHealerDisplayName(
  name: string | null | undefined,
  fallback = 'SheHealy healer'
): string {
  const trimmed = name?.trim();

  if (!trimmed) {
    return fallback;
  }

  if (/^(dr\.?|healer)\s+/i.test(trimmed)) {
    return trimmed.replace(/^healer\s+/i, 'Dr. ');
  }

  return `Dr. ${trimmed}`;
}

export function getHealerDisplayInitials(
  name: string | null | undefined,
  fallback = 'HL'
): string {
  const trimmed = name?.trim();

  if (!trimmed) {
    return fallback;
  }

  const parts = trimmed
    .split(/\s+/)
    .filter((part) => !/^(dr|healer)\.?$/i.test(part));

  if (parts.length === 0) {
    return fallback;
  }

  if (parts.length === 1) {
    return parts[0].slice(0, 2).toUpperCase();
  }

  return `${parts[0][0] ?? ''}${parts[parts.length - 1][0] ?? ''}`.toUpperCase() || fallback;
}
