const DEFAULT_APP_BASE_URL = 'http://localhost:3000';
const DEFAULT_PROVIDER_NAME = 'resend';

function isTruthyEnvFlag(value: string | undefined): boolean {
  const normalized = value?.trim().toLowerCase();
  return normalized === '1' || normalized === 'true' || normalized === 'yes';
}

function normalizeUrl(value: string | undefined): string {
  const trimmed = value?.trim();

  if (!trimmed) {
    return DEFAULT_APP_BASE_URL;
  }

  return trimmed.endsWith('/') ? trimmed.slice(0, -1) : trimmed;
}

export function getAppBaseUrl(): string {
  return normalizeUrl(process.env.APP_BASE_URL);
}

export function buildAppUrl(path: string): string {
  const safePath = path.startsWith('/') ? path : `/${path}`;
  return `${getAppBaseUrl()}${safePath}`;
}

export function getEmailFromAddress(): string | null {
  return process.env.EMAIL_FROM_ADDRESS?.trim() || null;
}

export function getEmailReplyToAddress(): string | null {
  return process.env.EMAIL_REPLY_TO_ADDRESS?.trim() || null;
}

export function getEmailDispatchSecret(): string | null {
  return process.env.EMAIL_DISPATCH_SECRET?.trim() || null;
}

export function getCronSecret(): string | null {
  return process.env.CRON_SECRET?.trim() || null;
}

export function getResendWebhookSecret(): string | null {
  return process.env.RESEND_WEBHOOK_SECRET?.trim() || null;
}

export function getEmailProviderName(): string {
  return DEFAULT_PROVIDER_NAME;
}

export function getResendApiKey(): string | null {
  return process.env.RESEND_API_KEY?.trim() || null;
}

export function getAdminAlertEmails(): string[] {
  return (process.env.EMAIL_ADMIN_ALERTS_TO ?? '')
    .split(',')
    .map((entry) => entry.trim().toLowerCase())
    .filter(Boolean);
}

export function getAdminWebhookUrl(): string | null {
  return process.env.ADMIN_WEBHOOK_URL?.trim() || null;
}

export function isHealerEmailDeliveryDisabled(): boolean {
  return isTruthyEnvFlag(process.env.DISABLE_HEALER_EMAIL_DELIVERY);
}

export function isHealerLoginOtpEmailDisabled(): boolean {
  return isTruthyEnvFlag(process.env.DISABLE_HEALER_LOGIN_OTP_EMAIL);
}

export function isHealerSignupOtpEmailDisabled(): boolean {
  return isTruthyEnvFlag(process.env.DISABLE_HEALER_SIGNUP_OTP_EMAIL);
}

export function assertEmailDispatchConfiguration(): {
  resendApiKey: string;
  fromAddress: string;
} {
  const resendApiKey = getResendApiKey();
  const fromAddress = getEmailFromAddress();

  if (!resendApiKey) {
    throw new Error('Missing env var: RESEND_API_KEY');
  }

  if (!fromAddress) {
    throw new Error('Missing env var: EMAIL_FROM_ADDRESS');
  }

  return {
    resendApiKey,
    fromAddress,
  };
}
