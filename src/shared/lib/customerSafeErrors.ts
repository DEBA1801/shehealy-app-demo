export const SESSION_EXPIRED_MESSAGE =
  'Your session has expired. Please sign in again.';

const TECHNICAL_ERROR_PATTERNS = [
  /\bjwt\b/i,
  /\bkeyfunc\b/i,
  /\bsignature\b/i,
  /\b(?:kid|jwks)\b/i,
  /\bsupabase\b/i,
  /\bservice[_ -]?role\b/i,
  /\bsqlstate\b/i,
  /\bpostgres(?:ql)?\b/i,
  /\bpermission denied\b/i,
  /\brelation .+ does not exist\b/i,
  /\benvironment variable\b/i,
  /\bapi key\b/i,
  /\bfetch failed\b/i,
] as const;

type ProviderError = {
  code?: unknown;
  message?: unknown;
};

function readErrorCode(error: unknown): string {
  if (!error || typeof error !== 'object') {
    return '';
  }

  const code = (error as ProviderError).code;
  return typeof code === 'string' ? code.trim().toLowerCase() : '';
}

function readErrorMessage(error: unknown): string {
  if (typeof error === 'string') {
    return error.trim();
  }

  if (!error || typeof error !== 'object') {
    return '';
  }

  const message = (error as ProviderError).message;
  return typeof message === 'string' ? message.trim() : '';
}

export function getCustomerSafeErrorMessage(
  error: unknown,
  fallback: string
): string {
  const message = readErrorMessage(error);

  if (!message || TECHNICAL_ERROR_PATTERNS.some((pattern) => pattern.test(message))) {
    return fallback;
  }

  return message;
}

export function getCustomerSafeSignInError(error: unknown): string {
  const code = readErrorCode(error);
  const message = readErrorMessage(error);

  if (
    code === 'invalid_credentials' ||
    /invalid login credentials|invalid email or password/i.test(message)
  ) {
    return 'The email or password you entered is incorrect.';
  }

  if (code === 'email_not_confirmed' || /email not confirmed/i.test(message)) {
    return 'Please verify your email address before signing in.';
  }

  if (code === 'user_banned') {
    return 'This account is currently unavailable. Please contact support.';
  }

  if (code.includes('rate_limit') || /too many requests/i.test(message)) {
    return 'Too many sign-in attempts. Please wait a moment and try again.';
  }

  return 'Unable to sign in right now. Please try again shortly.';
}

export function getCustomerSafeOtpError(error: unknown): string {
  const code = readErrorCode(error);
  const message = readErrorMessage(error);

  if (
    code === 'otp_expired' ||
    code === 'token_expired' ||
    code === 'invalid_token' ||
    /token.*expired|invalid.*token|invalid.*otp/i.test(message)
  ) {
    return 'That verification code is invalid or expired. Please request a new code.';
  }

  if (code.includes('rate_limit') || /too many requests/i.test(message)) {
    return 'Too many verification attempts. Please wait a moment and try again.';
  }

  return 'Unable to verify the code right now. Please try again shortly.';
}
