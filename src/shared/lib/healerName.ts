export const HEALER_SALUTATION_OPTIONS = ['Mr', 'Ms', 'Mrs', 'Dr'] as const;

export type HealerSalutation = (typeof HEALER_SALUTATION_OPTIONS)[number];

const HEALER_SALUTATION_SET = new Set<string>(HEALER_SALUTATION_OPTIONS);
const NAME_PREFIX_PATTERN = /^(?:(?:dr|mr|ms|mrs)\.?\s+|healer\s+)/i;

export function normalizeHealerSalutation(
  salutation: string | null | undefined,
): HealerSalutation {
  const trimmed = salutation?.trim();

  return trimmed && HEALER_SALUTATION_SET.has(trimmed)
    ? (trimmed as HealerSalutation)
    : 'Dr';
}

function stripHealerNamePrefix(name: string): string {
  let normalized = name.trim();

  while (NAME_PREFIX_PATTERN.test(normalized)) {
    normalized = normalized.replace(NAME_PREFIX_PATTERN, '').trim();
  }

  return normalized;
}

function formatSalutationPrefix(salutation: HealerSalutation): string {
  return salutation === 'Dr' ? 'Dr.' : salutation;
}

export function formatHealerDisplayName(
  name: string | null | undefined,
  fallback = 'SheHealy healer',
  salutation?: string | null,
): string {
  const trimmed = stripHealerNamePrefix(name ?? '');

  if (!trimmed) {
    return fallback;
  }

  return `${formatSalutationPrefix(normalizeHealerSalutation(salutation))} ${trimmed}`;
}

export function getHealerDisplayInitials(
  name: string | null | undefined,
  fallback = 'HL'
): string {
  const trimmed = stripHealerNamePrefix(name ?? '');

  if (!trimmed) {
    return fallback;
  }

  const parts = trimmed
    .split(/\s+/)
    .filter((part) => !/^(dr|mr|ms|mrs|healer)\.?$/i.test(part));

  if (parts.length === 0) {
    return fallback;
  }

  if (parts.length === 1) {
    return parts[0].slice(0, 2).toUpperCase();
  }

  return `${parts[0][0] ?? ''}${parts[parts.length - 1][0] ?? ''}`.toUpperCase() || fallback;
}
