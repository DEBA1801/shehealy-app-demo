import { createHmac } from 'node:crypto';

export type RateLimitPolicy = {
  limit: number;
  windowSeconds: number;
};

type RateLimitSecretEnvironment = {
  [key: string]: string | undefined;
  RATE_LIMIT_HASH_SECRET?: string;
  SUPABASE_SECRET_KEY?: string;
  SUPABASE_SERVICE_ROLE_KEY?: string;
};

export const RATE_LIMIT_POLICIES = {
  otpRequestIp: { limit: 5, windowSeconds: 15 * 60 },
  otpRequestIdentifier: { limit: 3, windowSeconds: 15 * 60 },
  otpVerifyIp: { limit: 10, windowSeconds: 15 * 60 },
  otpVerifyIdentifier: { limit: 10, windowSeconds: 15 * 60 },
  guestAiIp: { limit: 20, windowSeconds: 60 * 60 },
  authenticatedAiUser: { limit: 30, windowSeconds: 60 * 60 },
  waitlistIp: { limit: 5, windowSeconds: 60 * 60 },
  waitlistEmail: { limit: 3, windowSeconds: 24 * 60 * 60 },
  contactIp: { limit: 5, windowSeconds: 60 * 60 },
  contactEmail: { limit: 3, windowSeconds: 24 * 60 * 60 },
  donationIp: { limit: 10, windowSeconds: 60 * 60 },
  donationEmail: { limit: 5, windowSeconds: 24 * 60 * 60 },
  donationVerifyIp: { limit: 20, windowSeconds: 60 * 60 },
  adminInvitationAcceptIp: { limit: 10, windowSeconds: 60 * 60 },
} as const satisfies Record<string, RateLimitPolicy>;

export function getClientIp(headers: Headers): string {
  const forwarded = headers.get('x-forwarded-for')?.split(',')[0]?.trim();
  return forwarded || headers.get('x-real-ip')?.trim() || 'unknown';
}

export function resolveRateLimitHashSecret(
  environment: RateLimitSecretEnvironment
): string | null {
  const candidates = [
    environment.RATE_LIMIT_HASH_SECRET,
    environment.SUPABASE_SECRET_KEY,
    environment.SUPABASE_SERVICE_ROLE_KEY,
  ];

  for (const candidate of candidates) {
    const secret = candidate?.trim();

    if (secret) {
      return secret;
    }
  }

  return null;
}

export function hashRateLimitIdentifier(params: {
  identifier: string;
  secret: string;
}): string {
  return createHmac('sha256', params.secret)
    .update(params.identifier.trim().toLowerCase())
    .digest('hex');
}
