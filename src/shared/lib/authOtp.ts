export type AuthOtpRole = 'healie' | 'patient' | 'doctor';
export type AuthOtpChannel = 'email' | 'sms';
export type AuthOtpMode = 'signin' | 'signup';
export type AuthOtpIdentifierType = 'email' | 'phone';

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

export function getOtpIdentifierType(
  value: string | null | undefined
): AuthOtpIdentifierType | null {
  if (normalizeOtpEmail(value)) {
    return 'email';
  }

  if (normalizeOtpPhoneNumber(value)) {
    return 'phone';
  }

  return null;
}

export function normalizeOtpIdentifier(value: string | null | undefined): {
  type: AuthOtpIdentifierType;
  value: string;
} | null {
  const email = normalizeOtpEmail(value);

  if (email) {
    return { type: 'email', value: email };
  }

  const phone = normalizeOtpPhoneNumber(value);

  if (phone) {
    return { type: 'phone', value: phone };
  }

  return null;
}

export function getAvailableOtpChannels(params: {
  email: string | null;
  phoneNumber: string | null;
}): AuthOtpChannel[] {
  const channels: AuthOtpChannel[] = [];

  if (normalizeOtpEmail(params.email)) {
    channels.push('email');
  }

  if (normalizeOtpPhoneNumber(params.phoneNumber)) {
    channels.push('sms');
  }

  return channels;
}

export function maskOtpDestination(
  channel: AuthOtpChannel,
  destination: string
): string {
  if (channel === 'email') {
    const normalized = normalizeOtpEmail(destination);

    if (!normalized) {
      return destination;
    }

    const [localPart, domain] = normalized.split('@');
    const firstCharacter = localPart[0] ?? '•';
    return `${firstCharacter}${'•'.repeat(Math.max(1, localPart.length - 1))}@${domain}`;
  }

  const normalizedPhone = normalizeOtpPhoneNumber(destination);

  if (!normalizedPhone) {
    return destination;
  }

  const visibleSuffix = normalizedPhone.slice(-4);
  const countryPrefix = normalizedPhone.startsWith('+91') ? '+91' : '+';
  return `${countryPrefix}••••••${visibleSuffix}`;
}
