type Environment = Record<string, string | undefined>;

const REQUIRED_PRODUCTION_KEYS = [
  'APP_BASE_URL',
  'CRON_SECRET',
  'EMAIL_DISPATCH_SECRET',
  'EMAIL_FROM_ADDRESS',
  'GOOGLE_CALENDAR_SYNC_SECRET',
  'GOOGLE_CLIENT_ID',
  'GOOGLE_CLIENT_SECRET',
  'GOOGLE_TOKEN_ENCRYPTION_KEY',
  'HEALER_BANK_ACCOUNT_ENCRYPTION_KEY',
  'NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY',
  'NEXT_PUBLIC_SUPABASE_URL',
  'OPENAI_API_KEY',
  'RATE_LIMIT_HASH_SECRET',
  'RAZORPAY_KEY_ID',
  'RAZORPAY_KEY_SECRET',
  'RAZORPAY_EIVA_STANDARD_PLAN_ID',
  'RAZORPAY_WEBHOOK_SECRET',
  'RESEND_API_KEY',
  'RESEND_WEBHOOK_SECRET',
  'SHEHEALY_ADMIN_EMAILS',
  'SUPABASE_SECRET_KEY',
  'TWILIO_ACCOUNT_SID',
  'TWILIO_API_KEY_SECRET',
  'TWILIO_API_KEY_SID',
] as const;

export type ProductionConfigurationStatus = {
  ready: boolean;
  missing: string[];
  invalid: string[];
};

function hasValue(environment: Environment, key: string): boolean {
  return Boolean(environment[key]?.trim());
}

export function getProductionConfigurationStatus(
  environment: Environment,
): ProductionConfigurationStatus {
  const missing = REQUIRED_PRODUCTION_KEYS.filter(
    (key) => !hasValue(environment, key),
  );
  const invalid: string[] = [];
  const appBaseUrl = environment.APP_BASE_URL?.trim();
  const razorpayKeyId = environment.RAZORPAY_KEY_ID?.trim();

  if (
    appBaseUrl &&
    (!appBaseUrl.startsWith('https://') ||
      appBaseUrl.includes('localhost') ||
      appBaseUrl.includes('127.0.0.1'))
  ) {
    invalid.push('APP_BASE_URL');
  }

  if (
    razorpayKeyId &&
    !razorpayKeyId.startsWith('rzp_live_') &&
    !(
      razorpayKeyId.startsWith('rzp_test_') &&
      environment.ALLOW_TEST_CREDENTIALS_IN_PRODUCTION === 'true'
    )
  ) {
    invalid.push('RAZORPAY_KEY_ID');
  }

  for (const key of [
    'GOOGLE_TOKEN_ENCRYPTION_KEY',
    'HEALER_BANK_ACCOUNT_ENCRYPTION_KEY',
  ]) {
    const value = environment[key]?.trim();

    if (value && value.length < 32) {
      invalid.push(key);
    }
  }

  return {
    ready: missing.length === 0 && invalid.length === 0,
    missing: [...missing],
    invalid,
  };
}

export function validateProductionConfiguration(environment: Environment): void {
  const status = getProductionConfigurationStatus(environment);

  if (status.ready) {
    return;
  }

  const problems: string[] = [];

  if (status.missing.length > 0) {
    problems.push(`missing: ${status.missing.join(', ')}`);
  }

  if (status.invalid.includes('RAZORPAY_KEY_ID')) {
    problems.push('live Razorpay credentials are required');
  }

  const remainingInvalid = status.invalid.filter(
    (key) => key !== 'RAZORPAY_KEY_ID',
  );

  if (remainingInvalid.length > 0) {
    problems.push(`invalid: ${remainingInvalid.join(', ')}`);
  }

  throw new Error(`Production configuration is not ready (${problems.join('; ')}).`);
}
