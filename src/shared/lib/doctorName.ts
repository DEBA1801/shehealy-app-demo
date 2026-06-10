import {
  formatHealerDisplayName,
  getHealerDisplayInitials,
} from './healerName.ts';

export function formatDoctorDisplayName(
  name: string | null | undefined,
  fallback = 'SheHealy healer'
): string {
  return formatHealerDisplayName(name, fallback);
}

export function getDoctorDisplayInitials(
  name: string | null | undefined,
  fallback = 'HL'
): string {
  return getHealerDisplayInitials(name, fallback);
}

export { formatHealerDisplayName, getHealerDisplayInitials } from './healerName.ts';
