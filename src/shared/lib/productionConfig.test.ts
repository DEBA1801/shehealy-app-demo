import assert from 'node:assert/strict';
import test from 'node:test';

import {
  getProductionConfigurationStatus,
  validateProductionConfiguration,
} from './productionConfig.ts';

const validProductionEnv = {
  APP_BASE_URL: 'https://shehealy.com',
  CRON_SECRET: 'cron-secret-value',
  EMAIL_DISPATCH_SECRET: 'email-dispatch-secret',
  EMAIL_FROM_ADDRESS: 'SheHealy <info@shehealy.com>',
  GOOGLE_CALENDAR_SYNC_SECRET: 'calendar-sync-secret',
  GOOGLE_CLIENT_ID: 'google-client-id',
  GOOGLE_CLIENT_SECRET: 'google-client-secret',
  GOOGLE_TOKEN_ENCRYPTION_KEY: 'a'.repeat(64),
  HEALER_BANK_ACCOUNT_ENCRYPTION_KEY: 'b'.repeat(64),
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: 'publishable-key',
  NEXT_PUBLIC_SUPABASE_URL: 'https://project.supabase.co',
  OPENAI_API_KEY: 'openai-key',
  RATE_LIMIT_HASH_SECRET: 'rate-limit-secret',
  RAZORPAY_KEY_ID: 'rzp_live_example',
  RAZORPAY_KEY_SECRET: 'razorpay-secret',
  RAZORPAY_EIVA_STANDARD_PLAN_ID: 'plan_live_standard',
  RAZORPAY_WEBHOOK_SECRET: 'razorpay-webhook-secret',
  RESEND_API_KEY: 'resend-key',
  RESEND_WEBHOOK_SECRET: 'resend-webhook-secret',
  SHEHEALY_ADMIN_EMAILS: 'admin@shehealy.com',
  SUPABASE_SECRET_KEY: 'supabase-secret-key',
  TWILIO_ACCOUNT_SID: 'twilio-account',
  TWILIO_API_KEY_SECRET: 'twilio-secret',
  TWILIO_API_KEY_SID: 'twilio-key',
};

test('validateProductionConfiguration accepts complete live production settings', () => {
  assert.doesNotThrow(() => validateProductionConfiguration(validProductionEnv));
});

test('validateProductionConfiguration rejects test Razorpay credentials', () => {
  assert.throws(
    () =>
      validateProductionConfiguration({
        ...validProductionEnv,
        RAZORPAY_KEY_ID: 'rzp_test_example',
      }),
    /live Razorpay/i,
  );
});

test('configuration status reports missing keys without exposing values', () => {
  const status = getProductionConfigurationStatus({
    NEXT_PUBLIC_SUPABASE_URL: 'https://project.supabase.co',
  });

  assert.equal(status.ready, false);
  assert.ok(status.missing.includes('SUPABASE_SECRET_KEY'));
  assert.equal(JSON.stringify(status).includes('https://project.supabase.co'), false);
});
