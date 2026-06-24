export type AuthOtpRole = 'healie' | 'healer';
export type AuthOtpMode = 'signin' | 'signup';

export function normalizeOtpEmail(value: string | null | undefined): string | null {
  const normalized = value?.trim().toLowerCase() ?? '';

  if (!normalized || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalized)) {
    return null;
  }

  return normalized;
}

export function normalizeOtpPhoneNumber(value: string | null | undefined): string | null {
  const normalized = value?.trim() ?? '';

  if (!normalized) {
    return null;
  }

  const hadPlusPrefix = normalized.startsWith('+');
  const digits = normalized.replace(/\D/g, '');

  if (digits.length < 8 || digits.length > 15) {
    return null;
  }

  if (hadPlusPrefix) {
    return `+${digits}`;
  }

  if (digits.length === 10) {
    return `+91${digits}`;
  }

  return `+${digits}`;
}

export function maskOtpDestination(destination: string): string {
  const normalized = normalizeOtpEmail(destination);

  if (!normalized) {
    return destination;
  }

  const [localPart, domain] = normalized.split('@');
  const firstCharacter = localPart[0] ?? '•';
  return `${firstCharacter}${'•'.repeat(Math.max(1, localPart.length - 1))}@${domain}`;
}
