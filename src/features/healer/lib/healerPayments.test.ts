import assert from 'node:assert/strict';
import test from 'node:test';

process.env.NEXT_PUBLIC_SUPABASE_URL ??= 'https://example.supabase.co';
process.env.SUPABASE_SECRET_KEY ??= 'test-secret-key';
process.env.HEALER_BANK_ACCOUNT_ENCRYPTION_KEY ??= 'healer-bank-test-key';

const {
  buildHealerPayoutBankSnapshot,
  buildHealerPayoutDetail,
  buildHealerEarningsSummary,
  buildHealerPayoutSummary,
  decryptHealerBankAccountNumber,
  encryptHealerBankAccountNumber,
  mapHealerPayoutBatchRow,
  maskHealerBankAccountNumber,
  normalizeHealerBankAccountInput,
  normalizeHealerEarningsRange,
  normalizeHealerPayoutListStatus,
  resolveHealerEarningsRangeWindow,
} = await import('./healerPayments.ts');

test('normalizeHealerEarningsRange defaults unknown values to 7d', () => {
  assert.equal(normalizeHealerEarningsRange(null), '7d');
  assert.equal(normalizeHealerEarningsRange('banana'), '7d');
  assert.equal(normalizeHealerEarningsRange('3m'), '3m');
});

test('resolveHealerEarningsRangeWindow uses captured payment date windows', () => {
  const now = new Date('2026-05-05T12:00:00.000Z');

  assert.deepEqual(resolveHealerEarningsRangeWindow('7d', now), {
    range: '7d',
    from: '2026-04-28T12:00:00.000Z',
    to: '2026-05-05T12:00:00.000Z',
  });

  assert.deepEqual(resolveHealerEarningsRangeWindow('1m', now), {
    range: '1m',
    from: '2026-04-05T12:00:00.000Z',
    to: '2026-05-05T12:00:00.000Z',
  });
});

test('buildHealerEarningsSummary sums captured consultation payment rows', () => {
  assert.deepEqual(
    buildHealerEarningsSummary([
      {
        amount_subunits: 120000,
        currency: 'INR',
        service_charge_subunits: 36000,
        healer_share_subunits: 84000,
      },
      {
        amount_subunits: 80000,
        currency: 'INR',
        service_charge_subunits: 24000,
        healer_share_subunits: 56000,
      },
      {
        amount_subunits: 100000,
        currency: 'USD',
        service_charge_subunits: 30000,
        healer_share_subunits: 70000,
      },
    ]),
    {
      gross_earnings_subunits: 200000,
      service_charge_rate_bps: 3000,
      service_charge_subunits: 60000,
      healer_share_subunits: 140000,
      captured_consultation_count: 2,
      average_consultation_subunits: 100000,
      currency: 'INR',
    }
  );
});

test('normalizeHealerPayoutListStatus defaults unknown values to all', () => {
  assert.equal(normalizeHealerPayoutListStatus(null), 'all');
  assert.equal(normalizeHealerPayoutListStatus('banana'), 'all');
  assert.equal(normalizeHealerPayoutListStatus('paid'), 'paid');
});

test('healer payout summary totals batch counts and payout amounts', () => {
  assert.deepEqual(
    buildHealerPayoutSummary([
      {
        healer_payout_subunits: 84000,
        status: 'paid',
        currency: 'INR',
      },
      {
        healer_payout_subunits: 56000,
        status: 'pending_transfer',
        currency: 'INR',
      },
      {
        healer_payout_subunits: 12000,
        status: 'cancelled',
        currency: 'USD',
      },
    ]),
    {
      total_payout_subunits: 140000,
      paid_payout_count: 1,
      pending_payout_count: 1,
      cancelled_payout_count: 0,
      currency: 'INR',
    }
  );
});

test('healer payout mapping exposes healer-safe fields only', () => {
  const row = {
    id: 'batch-1',
    healer_user_id: 'healer-1',
    period_from: '2026-05-01T00:00:00.000Z',
    period_to: '2026-05-31T23:59:59.999Z',
    status: 'paid' as const,
    currency: 'INR',
    gross_collected_subunits: 120000,
    service_charge_subunits: 36000,
    healer_payout_subunits: 84000,
    payment_count: 2,
    bank_account_holder_name: 'Dr Asha Rao',
    bank_account_number_last4: '8901',
    bank_ifsc_code: 'HDFC0001234',
    bank_name: 'HDFC Bank',
    bank_account_type: 'savings',
    transfer_reference: 'UTR123',
    paid_at: '2026-06-01T10:00:00.000Z',
    cancelled_at: null,
    cancellation_reason: null,
    created_at: '2026-05-31T18:00:00.000Z',
  };

  assert.deepEqual(mapHealerPayoutBatchRow(row), {
    id: 'batch-1',
    status: 'paid',
    currency: 'INR',
    gross_collected_subunits: 120000,
    service_charge_subunits: 36000,
    healer_payout_subunits: 84000,
    payment_count: 2,
    period_from: '2026-05-01T00:00:00.000Z',
    period_to: '2026-05-31T23:59:59.999Z',
    created_at: '2026-05-31T18:00:00.000Z',
    paid_at: '2026-06-01T10:00:00.000Z',
    cancelled_at: null,
    cancellation_reason: null,
    transfer_reference: 'UTR123',
  });

  assert.deepEqual(buildHealerPayoutBankSnapshot(row), {
    saved: true,
    account_holder_name: 'Dr Asha Rao',
    account_number_masked: 'xxxx8901',
    account_number_last4: '8901',
    ifsc_code: 'HDFC0001234',
    bank_name: 'HDFC Bank',
    account_type: 'savings',
  });

  assert.deepEqual(buildHealerPayoutDetail(row), {
    ...mapHealerPayoutBatchRow(row),
    bank_account: buildHealerPayoutBankSnapshot(row),
  });
});

test('normalizeHealerBankAccountInput validates and normalizes Indian bank details', () => {
  assert.deepEqual(
    normalizeHealerBankAccountInput({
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

test('normalizeHealerBankAccountInput rejects invalid bank details', () => {
  assert.throws(
    () =>
      normalizeHealerBankAccountInput({
        account_holder_name: 'Dr Asha Rao',
        account_number: '12345',
        ifsc_code: 'BADCODE',
        bank_name: 'HDFC Bank',
        account_type: 'savings',
      }),
    /valid bank account number \(9 to 18 digits\)/i
  );
});

test('healer bank account encryption round-trips and masks account numbers', () => {
  const encrypted = encryptHealerBankAccountNumber('12345678901');

  assert.notEqual(encrypted, '12345678901');
  assert.equal(decryptHealerBankAccountNumber(encrypted), '12345678901');
  assert.equal(maskHealerBankAccountNumber('12345678901'), 'xxxxxxx8901');
});

test('healer payout detail query scopes access to the authenticated healer', async () => {
  const source = await import('node:fs').then(({ readFileSync }) =>
    readFileSync(new URL('../../healer/lib/healerPayments.ts', import.meta.url), 'utf8')
  );

  assert.match(source, /from\('healer_payout_batches'\)/);
  assert.match(source, /\.eq\('healer_user_id', params\.healerUserId\)/);
  assert.match(source, /\.eq\('id', params\.payoutId\)/);
  assert.match(source, /order\('created_at', \{ ascending: false \}\)/);
});

test('healer payout list query includes paginated range metadata', async () => {
  const source = await import('node:fs').then(({ readFileSync }) =>
    readFileSync(new URL('../../healer/lib/healerPayments.ts', import.meta.url), 'utf8')
  );

  assert.match(source, /page:\s*number/);
  assert.match(source, /limit:\s*number/);
  assert.match(source, /total:\s*number/);
  assert.match(source, /total_pages:\s*number/);
  assert.match(source, /count:\s*'exact'/);
  assert.match(source, /\.range\(fromIndex,\s*toIndex\)/);
});

test('healer bank account queries use primary account selection and support multiple accounts', async () => {
  const source = await import('node:fs').then(({ readFileSync }) =>
    readFileSync(new URL('../../healer/lib/healerPayments.ts', import.meta.url), 'utf8')
  );

  assert.match(source, /export async function listHealerBankAccounts/);
  assert.match(source, /export async function deleteHealerBankAccount/);
  assert.match(source, /export async function setPrimaryHealerBankAccount/);
  assert.match(source, /\.eq\('is_primary', true\)/);
  assert.match(source, /\.eq\('id', params\.accountId\)/);
});
