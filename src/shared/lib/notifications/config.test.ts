import assert from 'node:assert/strict';
import test from 'node:test';

import {
  isHealerEmailDeliveryDisabled,
  isHealerLoginOtpEmailDisabled,
  isHealerSignupOtpEmailDisabled,
} from './config.ts';

function restoreEnvValue(key: string, value: string | undefined): void {
  if (value === undefined) {
    delete process.env[key];
    return;
  }

  process.env[key] = value;
}

test('healer email suppression flags default off', () => {
  const previousDeliveryFlag = process.env.DISABLE_HEALER_EMAIL_DELIVERY;
  const previousLoginOtpFlag = process.env.DISABLE_HEALER_LOGIN_OTP_EMAIL;
  const previousOtpFlag = process.env.DISABLE_HEALER_SIGNUP_OTP_EMAIL;

  try {
    delete process.env.DISABLE_HEALER_EMAIL_DELIVERY;
    delete process.env.DISABLE_HEALER_LOGIN_OTP_EMAIL;
    delete process.env.DISABLE_HEALER_SIGNUP_OTP_EMAIL;

    assert.equal(isHealerEmailDeliveryDisabled(), false);
    assert.equal(isHealerLoginOtpEmailDisabled(), false);
    assert.equal(isHealerSignupOtpEmailDisabled(), false);
  } finally {
    restoreEnvValue('DISABLE_HEALER_EMAIL_DELIVERY', previousDeliveryFlag);
    restoreEnvValue('DISABLE_HEALER_LOGIN_OTP_EMAIL', previousLoginOtpFlag);
    restoreEnvValue('DISABLE_HEALER_SIGNUP_OTP_EMAIL', previousOtpFlag);
  }
});

test('healer email suppression flags accept true-like values', () => {
  const previousDeliveryFlag = process.env.DISABLE_HEALER_EMAIL_DELIVERY;
  const previousLoginOtpFlag = process.env.DISABLE_HEALER_LOGIN_OTP_EMAIL;
  const previousOtpFlag = process.env.DISABLE_HEALER_SIGNUP_OTP_EMAIL;

  try {
    process.env.DISABLE_HEALER_EMAIL_DELIVERY = 'true';
    process.env.DISABLE_HEALER_LOGIN_OTP_EMAIL = 'yes';
    process.env.DISABLE_HEALER_SIGNUP_OTP_EMAIL = '1';

    assert.equal(isHealerEmailDeliveryDisabled(), true);
    assert.equal(isHealerLoginOtpEmailDisabled(), true);
    assert.equal(isHealerSignupOtpEmailDisabled(), true);
  } finally {
    restoreEnvValue('DISABLE_HEALER_EMAIL_DELIVERY', previousDeliveryFlag);
    restoreEnvValue('DISABLE_HEALER_LOGIN_OTP_EMAIL', previousLoginOtpFlag);
    restoreEnvValue('DISABLE_HEALER_SIGNUP_OTP_EMAIL', previousOtpFlag);
  }
});
