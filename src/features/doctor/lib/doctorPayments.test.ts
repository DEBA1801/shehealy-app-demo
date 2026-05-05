import assert from 'node:assert/strict';
import test from 'node:test';

process.env.NEXT_PUBLIC_SUPABASE_URL ??= 'https://example.supabase.co';
process.env.SUPABASE_SECRET_KEY ??= 'test-secret-key';
process.env.DOCTOR_BANK_ACCOUNT_ENCRYPTION_KEY ??= 'doctor-bank-test-key';

const {
  buildDoctorEarningsSummary,
  decryptDoctorBankAccountNumber,
  encryptDoctorBankAccountNumber,
  maskDoctorBankAccountNumber,
  normalizeDoctorBankAccountInput,
  normalizeDoctorEarningsRange,
  resolveDoctorEarningsRangeWindow,
} = await import('./doctorPayments.ts');

test('normalizeDoctorEarningsRange defaults unknown values to 7d', () => {
  assert.equal(normalizeDoctorEarningsRange(null), '7d');
  assert.equal(normalizeDoctorEarningsRange('banana'), '7d');
  assert.equal(normalizeDoctorEarningsRange('3m'), '3m');
});

test('resolveDoctorEarningsRangeWindow uses captured payment date windows', () => {
  const now = new Date('2026-05-05T12:00:00.000Z');

  assert.deepEqual(resolveDoctorEarningsRangeWindow('7d', now), {
    range: '7d',
    from: '2026-04-28T12:00:00.000Z',
    to: '2026-05-05T12:00:00.000Z',
  });

  assert.deepEqual(resolveDoctorEarningsRangeWindow('1m', now), {
    range: '1m',
    from: '2026-04-05T12:00:00.000Z',
    to: '2026-05-05T12:00:00.000Z',
  });
});

test('buildDoctorEarningsSummary sums captured consultation payment rows', () => {
  assert.deepEqual(
    buildDoctorEarningsSummary([
      {
        amount_subunits: 120000,
        currency: 'INR',
        service_charge_subunits: 36000,
        doctor_share_subunits: 84000,
      },
      {
        amount_subunits: 80000,
        currency: 'INR',
        service_charge_subunits: 24000,
        doctor_share_subunits: 56000,
      },
      {
        amount_subunits: 100000,
        currency: 'USD',
        service_charge_subunits: 30000,
        doctor_share_subunits: 70000,
      },
    ]),
    {
      gross_earnings_subunits: 200000,
      service_charge_rate_bps: 3000,
      service_charge_subunits: 60000,
      doctor_share_subunits: 140000,
      captured_consultation_count: 2,
      average_consultation_subunits: 100000,
      currency: 'INR',
    }
  );
});

test('normalizeDoctorBankAccountInput validates and normalizes Indian bank details', () => {
  assert.deepEqual(
    normalizeDoctorBankAccountInput({
      account_holder_name: '  Dr Asha Rao ',
      account_number: ' 12345678901 ',
      ifsc_code: ' hdfc0001234 ',
      bank_name: ' HDFC Bank ',
      account_type: 'savings',
    }),
    {
      account_holder_name: 'Dr Asha Rao',
      account_number: '12345678901',
      ifsc_code: 'HDFC0001234',
      bank_name: 'HDFC Bank',
      account_type: 'savings',
    }
  );
});

test('normalizeDoctorBankAccountInput rejects invalid bank details', () => {
  assert.throws(
    () =>
      normalizeDoctorBankAccountInput({
        account_holder_name: 'Dr Asha Rao',
        account_number: '12345',
        ifsc_code: 'BADCODE',
        bank_name: 'HDFC Bank',
        account_type: 'savings',
      }),
    /account number must be 9 to 18 digits/i
  );
});

test('doctor bank account encryption round-trips and masks account numbers', () => {
  const encrypted = encryptDoctorBankAccountNumber('12345678901');

  assert.notEqual(encrypted, '12345678901');
  assert.equal(decryptDoctorBankAccountNumber(encrypted), '12345678901');
  assert.equal(maskDoctorBankAccountNumber('12345678901'), 'xxxxxxx8901');
});
