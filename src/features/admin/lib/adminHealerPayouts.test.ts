import assert from 'node:assert/strict';
import test from 'node:test';

process.env.NEXT_PUBLIC_SUPABASE_URL ??= 'https://example.supabase.co';
process.env.SUPABASE_SECRET_KEY ??= 'test-secret-key';
process.env.DOCTOR_BANK_ACCOUNT_ENCRYPTION_KEY ??= 'bank-test-key';
process.env.HEALER_BANK_ACCOUNT_ENCRYPTION_KEY ??= 'bank-test-key';

const {
  buildAdminHealerBankAccountDetails,
  buildHealerPayoutTotals,
  buildAdminHealerMonthlyEarningsRows,
  filterEligibleHealerPayoutPayments,
  getAdminMonthlyPayoutRange,
  getAdminMonthlyPayoutRangeFromMonth,
  normalizeAdminHealerPayoutListParams,
  normalizeAdminHealerPayoutMutationInput,
} = await import('./adminHealerPayouts.ts');
const { encryptHealerBankAccountNumber } = await import(
  '../../healer/lib/healerPayments.ts'
);

test('admin payout list params normalize filters and pagination', () => {
  const params = normalizeAdminHealerPayoutListParams(
    new URLSearchParams({
      status: 'paid',
      doctor_user_id: ' doctor-1 ',
      from: '2026-05-01T00:00:00.000Z',
      to: '2026-05-31T23:59:59.999Z',
      page: '3',
      limit: '250',
    })
  );

  assert.deepEqual(params, {
    status: 'paid',
    doctorUserId: 'doctor-1',
    from: '2026-05-01T00:00:00.000Z',
    to: '2026-05-31T23:59:59.999Z',
    page: 3,
    limit: 100,
  });
});

test('eligible payout filtering keeps only captured unpaid INR payments', () => {
  const rows = [
    {
      id: 'pay-captured',
      status: 'captured',
      currency: 'INR',
      amount_subunits: 120000,
      service_charge_subunits: 36000,
      doctor_share_subunits: 84000,
    },
    {
      id: 'pay-active-batch',
      status: 'captured',
      currency: 'INR',
      amount_subunits: 80000,
      service_charge_subunits: 24000,
      doctor_share_subunits: 56000,
    },
    {
      id: 'pay-failed',
      status: 'failed',
      currency: 'INR',
      amount_subunits: 100000,
      service_charge_subunits: 30000,
      doctor_share_subunits: 70000,
    },
    {
      id: 'pay-usd',
      status: 'captured',
      currency: 'USD',
      amount_subunits: 100000,
      service_charge_subunits: 30000,
      doctor_share_subunits: 70000,
    },
  ];

  assert.deepEqual(
    filterEligibleHealerPayoutPayments(rows, new Set(['pay-active-batch'])).map(
      (row) => row.id
    ),
    ['pay-captured']
  );
});

test('admin payout totals use stored split snapshots and keep sums exact', () => {
  assert.deepEqual(
    buildHealerPayoutTotals([
      {
        amount_subunits: 120000,
        service_charge_subunits: 36000,
        doctor_share_subunits: 84000,
      },
      {
        amount_subunits: 101,
        service_charge_subunits: null,
        doctor_share_subunits: null,
      },
    ]),
    {
      gross_collected_subunits: 120101,
      service_charge_subunits: 36030,
      doctor_payout_subunits: 84071,
      payment_count: 2,
    }
  );
});

test('admin monthly payout range covers the calendar month', () => {
  assert.deepEqual(getAdminMonthlyPayoutRange(new Date('2026-05-06T12:00:00.000Z')), {
    from: '2026-05-01T00:00:00.000Z',
    to: '2026-06-01T00:00:00.000Z',
    label: 'May 2026',
  });
});

test('admin monthly payout range can be selected from a month input value', () => {
  assert.deepEqual(getAdminMonthlyPayoutRangeFromMonth('2026-02'), {
    from: '2026-02-01T00:00:00.000Z',
    to: '2026-03-01T00:00:00.000Z',
    label: 'February 2026',
  });

  assert.throws(
    () => getAdminMonthlyPayoutRangeFromMonth('2026-13'),
    /Month must use YYYY-MM format/i
  );
});

test('monthly earnings rows group captured payments by doctor and expose payout state', () => {
  const rows = buildAdminHealerMonthlyEarningsRows({
    payments: [
      {
        id: 'pay-1',
        doctor_user_id: 'doctor-1',
        status: 'captured',
        currency: 'INR',
        amount_subunits: 100000,
        service_charge_subunits: 30000,
        doctor_share_subunits: 70000,
      },
      {
        id: 'pay-2',
        doctor_user_id: 'doctor-1',
        status: 'captured',
        currency: 'INR',
        amount_subunits: 50000,
        service_charge_subunits: 15000,
        doctor_share_subunits: 35000,
      },
      {
        id: 'pay-3',
        doctor_user_id: 'doctor-2',
        status: 'captured',
        currency: 'INR',
        amount_subunits: 90000,
        service_charge_subunits: 27000,
        doctor_share_subunits: 63000,
      },
    ],
    activePaymentIds: new Set(['pay-2', 'pay-3']),
    doctorNamesById: new Map([
      ['doctor-1', 'Dr Asha Rao'],
      ['doctor-2', 'Dr Meera Sen'],
    ]),
    lastPayoutsByHealerId: new Map([
      [
        'doctor-2',
        {
          id: 'batch-2',
          status: 'pending_transfer',
          doctor_payout_subunits: 63000,
          created_at: '2026-05-05T10:00:00.000Z',
          paid_at: null,
        },
      ],
    ]),
  });

  assert.deepEqual(
    rows.map((row) => ({
      doctor: row.doctor_name,
      gross: row.gross_collected_subunits,
      consultations: row.consultation_count,
      net: row.net_payable_subunits,
      receivable: row.net_receivable_subunits,
      status: row.status,
      lastPayoutId: row.last_payout?.id ?? null,
    })),
    [
      {
        doctor: 'Dr Asha Rao',
        gross: 150000,
        consultations: 2,
        net: 105000,
        receivable: 70000,
        status: 'partially_batched',
        lastPayoutId: null,
      },
      {
        doctor: 'Dr Meera Sen',
        gross: 90000,
        consultations: 1,
        net: 63000,
        receivable: 0,
        status: 'payout_created',
        lastPayoutId: 'batch-2',
      },
    ]
  );
});

test('admin payout mutation input validates manual transfer completion', () => {
  assert.throws(
    () => normalizeAdminHealerPayoutMutationInput({ action: 'mark_paid' }),
    /transfer_reference is required/i
  );

  assert.deepEqual(
    normalizeAdminHealerPayoutMutationInput({
      action: 'mark_paid',
      transfer_reference: ' UTR123 ',
      paid_at: '2026-05-05T10:30:00.000Z',
      admin_notes: ' Paid through bank portal ',
    }),
    {
      action: 'mark_paid',
      transferReference: 'UTR123',
      paidAt: '2026-05-05T10:30:00.000Z',
      adminNotes: 'Paid through bank portal',
    }
  );
});

test('admin payout source supports voiding paid payouts for retry', async () => {
  const source = await import('node:fs').then(({ readFileSync }) =>
    readFileSync(new URL('./adminHealerPayouts.ts', import.meta.url), 'utf8')
  );

  assert.match(source, /Only pending transfer payout batches can be marked paid/);
  assert.match(source, /batch\.status !== 'pending_transfer' && batch\.status !== 'paid'/);
  assert.match(source, /released_at: nowIso/);
});

test('admin payout source queues a doctor payout processed notification after mark paid', async () => {
  const source = await import('node:fs').then(({ readFileSync }) =>
    readFileSync(new URL('./adminHealerPayouts.ts', import.meta.url), 'utf8')
  );

  assert.match(source, /queueHealerPayoutProcessedNotification/);
});

test('admin payout bank details expose full decrypted account number', () => {
  const encrypted = encryptHealerBankAccountNumber('12345678901');

  assert.deepEqual(
    buildAdminHealerBankAccountDetails({
      id: 'bank-1',
      doctor_user_id: 'doctor-1',
      account_holder_name: 'Dr Asha Rao',
      account_number_encrypted: encrypted,
      account_number_last4: '8901',
      ifsc_code: 'HDFC0001234',
      bank_name: 'HDFC Bank',
      account_type: 'savings',
      is_primary: true,
      created_at: '2026-05-01T10:00:00.000Z',
      updated_at: '2026-05-05T10:00:00.000Z',
    }),
    {
      saved: true,
      account_holder_name: 'Dr Asha Rao',
      account_number: '12345678901',
      account_number_last4: '8901',
      ifsc_code: 'HDFC0001234',
      bank_name: 'HDFC Bank',
      account_type: 'savings',
      updated_at: '2026-05-05T10:00:00.000Z',
    }
  );
});
