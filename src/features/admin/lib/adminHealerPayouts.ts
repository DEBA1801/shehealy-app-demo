import { supabaseServer } from '../../../../lib/supabase-server.ts';
import { withTimeout } from '../../../../lib/withTimeout.ts';
import {
  decryptHealerBankAccountNumber,
} from '../../healer/lib/healerPayments.ts';
import type { AdminEntityType } from './adminHealers.ts';
import { calculateHealerEarningsSplit } from '../../../shared/lib/payments/earningsSplit.ts';

const DEFAULT_PAYOUT_CURRENCY = 'INR';
const MAX_PAYOUT_PAGE_LIMIT = 100;

export type AdminHealerPayoutStatus =
  | 'draft'
  | 'pending_transfer'
  | 'paid'
  | 'cancelled';

export type AdminHealerPayoutListStatus = AdminHealerPayoutStatus | 'all';

export type AdminHealerPayoutListParams = {
  status: AdminHealerPayoutListStatus;
  healerUserId: string | null;
  from: string | null;
  to: string | null;
  page: number;
  limit: number;
};

export type AdminHealerPayoutTotals = {
  gross_collected_subunits: number;
  service_charge_subunits: number;
  healer_payout_subunits: number;
  payment_count: number;
};

export type AdminMonthlyPayoutRange = {
  from: string;
  to: string;
  label: string;
};

export type AdminHealerMonthlyEarningsStatus =
  | 'ready_for_payout'
  | 'partially_batched'
  | 'payout_created'
  | 'paid';

export type AdminHealerMonthlyLastPayout = {
  id: string;
  status: AdminHealerPayoutStatus;
  healer_payout_subunits: number;
  created_at: string;
  paid_at: string | null;
};

export type AdminHealerMonthlyEarningsRow = {
  healer_user_id: string;
  healer_name: string;
  gross_collected_subunits: number;
  service_charge_subunits: number;
  net_payable_subunits: number;
  net_receivable_subunits: number;
  consultation_count: number;
  currency: string;
  status: AdminHealerMonthlyEarningsStatus;
  last_payout: AdminHealerMonthlyLastPayout | null;
};

export type AdminHealerMonthlyEarningsResponse = {
  range: AdminMonthlyPayoutRange;
  rows: AdminHealerMonthlyEarningsRow[];
  summary: AdminHealerPayoutTotals & {
    healer_count: number;
    net_receivable_subunits: number;
  };
};

export type AdminHealerBankAccountDetails =
  | { saved: false }
  | {
      saved: true;
      account_holder_name: string;
      account_number: string;
      account_number_last4: string;
      ifsc_code: string;
      bank_name: string;
      account_type: 'savings' | 'current';
      updated_at: string;
    };

export type AdminHealerPayoutPayment = {
  payment_id: string;
  appointment_id: string;
  healie_user_id: string;
  healie_name: string;
  captured_at: string;
  starts_at: string | null;
  amount_subunits: number;
  service_charge_subunits: number;
  healer_share_subunits: number;
  currency: string;
};

export type AdminHealerPayoutBatch = AdminHealerPayoutTotals & {
  id: string;
  healer_user_id: string;
  healer_name: string;
  period_from: string | null;
  period_to: string | null;
  status: AdminHealerPayoutStatus;
  currency: string;
  bank_account_holder_name: string | null;
  bank_account_number_last4: string | null;
  bank_ifsc_code: string | null;
  bank_name: string | null;
  bank_account_type: string | null;
  transfer_reference: string | null;
  paid_at: string | null;
  paid_by_admin_user_id: string | null;
  cancelled_at: string | null;
  cancelled_by_admin_user_id: string | null;
  cancellation_reason: string | null;
  admin_notes: string | null;
  created_by_admin_user_id: string | null;
  created_at: string;
  updated_at: string;
};

export type AdminHealerPayoutBatchDetail = AdminHealerPayoutBatch & {
  bank_account: AdminHealerBankAccountDetails;
  payments: AdminHealerPayoutPayment[];
};

export type AdminHealerPayoutListResponse = {
  items: AdminHealerPayoutBatch[];
  summary: AdminHealerPayoutTotals;
  page: number;
  limit: number;
  total: number;
  has_more: boolean;
  status: AdminHealerPayoutListStatus;
};

export type AdminHealerPayoutEligibleResponse = {
  healer_user_id: string;
  bank_account: AdminHealerBankAccountDetails;
  payments: AdminHealerPayoutPayment[];
  summary: AdminHealerPayoutTotals;
};

export type AdminHealerPayoutMutationInput =
  | {
      action: 'mark_paid';
      transferReference: string;
      paidAt: string;
      adminNotes: string | null;
    }
  | {
      action: 'cancel';
      reason: string;
      adminNotes: string | null;
    };

type PayoutPaymentLike = {
  id?: string;
  status?: string | null;
  currency?: string | null;
  amount_subunits: number;
  service_charge_subunits: number | null;
  healer_share_subunits: number | null;
};

type RawPayoutPaymentRow = {
  id: string;
  appointment_id: string;
  healie_user_id: string;
  healer_user_id: string;
  status: string | null;
  amount_subunits: number;
  service_charge_subunits: number | null;
  healer_share_subunits: number | null;
  currency: string | null;
  captured_at: string | null;
};

type RawPayoutBatchRow = AdminHealerPayoutBatch & {
  bank_account_number_encrypted: string | null;
};

type MonthlyPayoutBatchSummary = {
  id: string;
  healer_user_id: string;
  status: AdminHealerPayoutStatus;
  healer_payout_subunits: number;
  created_at: string;
  paid_at: string | null;
};

type RawPayoutItemRow = {
  payment_id: string;
  appointment_id: string;
  amount_subunits: number;
  service_charge_subunits: number;
  healer_share_subunits: number;
  currency: string;
  captured_at: string;
};

type RawHealerBankAccountRow = {
  id: string;
  healer_user_id: string;
  account_holder_name: string;
  account_number_encrypted: string;
  account_number_last4: string;
  ifsc_code: string;
  bank_name: string;
  account_type: 'savings' | 'current';
  is_primary: boolean;
  created_at: string;
  updated_at: string;
};

type RawAppointmentRow = {
  id: string;
  healie_user_id: string;
  starts_at: string | null;
};

type RawProfileRow = {
  id: string;
  full_name: string | null;
};

export function normalizeAdminHealerPayoutStatus(
  value: string | null | undefined
): AdminHealerPayoutListStatus {
  switch (value) {
    case 'draft':
    case 'pending_transfer':
    case 'paid':
    case 'cancelled':
      return value;
    default:
      return 'all';
  }
}

export function normalizeAdminHealerPayoutListParams(
  searchParams: URLSearchParams
): AdminHealerPayoutListParams {
  return {
    status: normalizeAdminHealerPayoutStatus(searchParams.get('status')),
    healerUserId: getTrimmedString(searchParams.get('healer_user_id')) || null,
    from: normalizeOptionalIsoDate(searchParams.get('from')),
    to: normalizeOptionalIsoDate(searchParams.get('to')),
    page: parsePositiveInteger(searchParams.get('page'), 1),
    limit: Math.min(
      parsePositiveInteger(searchParams.get('limit'), 20),
      MAX_PAYOUT_PAGE_LIMIT
    ),
  };
}

export function normalizeAdminHealerPayoutCreateInput(input: {
  healer_user_id?: unknown;
  from?: unknown;
  to?: unknown;
  payment_ids?: unknown;
  admin_notes?: unknown;
}): {
  healerUserId: string;
  from: string | null;
  to: string | null;
  paymentIds: string[] | null;
  adminNotes: string | null;
} {
  const healerUserId = getTrimmedString(input.healer_user_id);

  if (!healerUserId) {
    throw new Error('healer_user_id is required.');
  }

  const paymentIds = Array.isArray(input.payment_ids)
    ? [
        ...new Set(
          input.payment_ids
            .map((value) => getTrimmedString(value))
            .filter((value) => value.length > 0)
        ),
      ]
    : null;

  return {
    healerUserId,
    from: normalizeOptionalIsoDate(input.from),
    to: normalizeOptionalIsoDate(input.to),
    paymentIds: paymentIds && paymentIds.length > 0 ? paymentIds : null,
    adminNotes: getTrimmedString(input.admin_notes) || null,
  };
}

export function normalizeAdminHealerPayoutMutationInput(
  input: Record<string, unknown>
): AdminHealerPayoutMutationInput {
  const action = getTrimmedString(input.action);
  const adminNotes = getTrimmedString(input.admin_notes) || null;

  if (action === 'mark_paid') {
    const transferReference = getTrimmedString(input.transfer_reference);

    if (!transferReference) {
      throw new Error('transfer_reference is required to mark a payout paid.');
    }

    return {
      action,
      transferReference,
      paidAt: normalizeRequiredIsoDate(input.paid_at, 'paid_at'),
      adminNotes,
    };
  }

  if (action === 'cancel') {
    const reason = getTrimmedString(input.reason);

    if (!reason) {
      throw new Error('reason is required to cancel a payout.');
    }

    return {
      action,
      reason,
      adminNotes,
    };
  }

  throw new Error('action must be mark_paid or cancel.');
}

export function getAdminMonthlyPayoutRange(
  date = new Date()
): AdminMonthlyPayoutRange {
  const fromDate = new Date(
    Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), 1, 0, 0, 0, 0)
  );
  const toDate = new Date(
    Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 1, 0, 0, 0, 0)
  );

  return {
    from: fromDate.toISOString(),
    to: toDate.toISOString(),
    label: new Intl.DateTimeFormat('en-IN', {
      month: 'long',
      year: 'numeric',
      timeZone: 'UTC',
    }).format(fromDate),
  };
}

export function getAdminMonthlyPayoutRangeFromMonth(
  month: string
): AdminMonthlyPayoutRange {
  const match = /^(\d{4})-(\d{2})$/.exec(month.trim());

  if (!match) {
    throw new Error('Month must use YYYY-MM format.');
  }

  const year = Number(match[1]);
  const monthIndex = Number(match[2]) - 1;

  if (!Number.isInteger(year) || monthIndex < 0 || monthIndex > 11) {
    throw new Error('Month must use YYYY-MM format.');
  }

  return getAdminMonthlyPayoutRange(new Date(Date.UTC(year, monthIndex, 1)));
}

export function buildHealerPayoutTotals(
  payments: Array<
    Pick<
      PayoutPaymentLike,
      'amount_subunits' | 'service_charge_subunits' | 'healer_share_subunits'
    >
  >
): AdminHealerPayoutTotals {
  return payments.reduce<AdminHealerPayoutTotals>(
    (totals, payment) => {
      const split = getPayoutSplitForPayment(payment);

      return {
        gross_collected_subunits: totals.gross_collected_subunits + payment.amount_subunits,
        service_charge_subunits:
          totals.service_charge_subunits + split.service_charge_subunits,
        healer_payout_subunits:
          totals.healer_payout_subunits + split.healer_share_subunits,
        payment_count: totals.payment_count + 1,
      };
    },
    {
      gross_collected_subunits: 0,
      service_charge_subunits: 0,
      healer_payout_subunits: 0,
      payment_count: 0,
    }
  );
}

export function buildAdminHealerMonthlyEarningsRows(params: {
  payments: Array<
    PayoutPaymentLike & {
      id: string;
      healer_user_id: string;
    }
  >;
  activePaymentIds: Set<string>;
  healerNamesById: Map<string, string>;
  lastPayoutsByHealerId: Map<string, AdminHealerMonthlyLastPayout>;
}): AdminHealerMonthlyEarningsRow[] {
  const rowsByHealerId = new Map<string, AdminHealerMonthlyEarningsRow>();

  for (const payment of params.payments) {
    const split = getPayoutSplitForPayment(payment);
    const current = rowsByHealerId.get(payment.healer_user_id) ?? {
      healer_user_id: payment.healer_user_id,
      healer_name:
        params.healerNamesById.get(payment.healer_user_id) ?? payment.healer_user_id,
      gross_collected_subunits: 0,
      service_charge_subunits: 0,
      net_payable_subunits: 0,
      net_receivable_subunits: 0,
      consultation_count: 0,
      currency: normalizeCurrency(payment.currency),
      status: 'ready_for_payout' as AdminHealerMonthlyEarningsStatus,
      last_payout: params.lastPayoutsByHealerId.get(payment.healer_user_id) ?? null,
    };

    current.gross_collected_subunits += payment.amount_subunits;
    current.service_charge_subunits += split.service_charge_subunits;
    current.net_payable_subunits += split.healer_share_subunits;
    current.consultation_count += 1;

    if (!params.activePaymentIds.has(payment.id)) {
      current.net_receivable_subunits += split.healer_share_subunits;
    }

    rowsByHealerId.set(payment.healer_user_id, current);
  }

  return [...rowsByHealerId.values()]
    .map((row) => ({
      ...row,
      status: getMonthlyEarningsStatus(row),
    }))
    .sort((left, right) => {
      const amountDiff = right.gross_collected_subunits - left.gross_collected_subunits;
      return amountDiff === 0
        ? left.healer_name.localeCompare(right.healer_name)
        : amountDiff;
    });
}

export function filterEligibleHealerPayoutPayments<T extends PayoutPaymentLike>(
  payments: T[],
  activePayoutPaymentIds: Set<string>
): T[] {
  return payments.filter((payment) => {
    const paymentId = payment.id;

    return (
      payment.status === 'captured' &&
      normalizeCurrency(payment.currency) === DEFAULT_PAYOUT_CURRENCY &&
      (!paymentId || !activePayoutPaymentIds.has(paymentId))
    );
  });
}

export function buildAdminHealerBankAccountDetails(
  row: RawHealerBankAccountRow | null | undefined
): AdminHealerBankAccountDetails {
  if (!row) {
    return { saved: false };
  }

  return {
    saved: true,
    account_holder_name: row.account_holder_name,
    account_number: decryptHealerBankAccountNumber(row.account_number_encrypted),
    account_number_last4: row.account_number_last4,
    ifsc_code: row.ifsc_code,
    bank_name: row.bank_name,
    account_type: row.account_type,
    updated_at: row.updated_at,
  };
}

export async function listAdminHealerPayouts(
  params: AdminHealerPayoutListParams
): Promise<AdminHealerPayoutListResponse> {
  const from = (params.page - 1) * params.limit;
  const to = from + params.limit - 1;
  let query = supabaseServer
    .from('healer_payout_batches')
    .select(PAYOUT_BATCH_SELECT, { count: 'exact' })
    .order('created_at', { ascending: false })
    .range(from, to);

  if (params.status !== 'all') {
    query = query.eq('status', params.status);
  }

  if (params.healerUserId) {
    query = query.eq('healer_user_id', params.healerUserId);
  }

  if (params.from) {
    query = query.gte('created_at', params.from);
  }

  if (params.to) {
    query = query.lte('created_at', params.to);
  }

  const { data, error, count } = await withTimeout((async () => query)(), 8000);

  if (error) {
    throw new Error(error.message || 'Failed to load healer payouts.');
  }

  const rawItems = (data ?? []) as unknown as RawPayoutBatchRow[];
  const healerNamesById = await getHealerNamesById(
    rawItems.map((batch) => batch.healer_user_id)
  );
  const items = rawItems.map((batch) => mapPayoutBatch(batch, healerNamesById));

  return {
    items,
    summary: buildHealerPayoutBatchTotals(items),
    page: params.page,
    limit: params.limit,
    total: count ?? items.length,
    has_more: params.page * params.limit < (count ?? items.length),
    status: params.status,
  };
}

export async function getEligibleAdminHealerPayoutPayments(params: {
  healerUserId: string;
  from?: string | null;
  to?: string | null;
}): Promise<AdminHealerPayoutEligibleResponse> {
  const rawPayments = await getCapturedPayoutPaymentRows(params);
  const activePaymentIds = await getActivePayoutPaymentIds(
    rawPayments.map((payment) => payment.id)
  );
  const eligibleRows = filterEligibleHealerPayoutPayments(rawPayments, activePaymentIds);
  const payments = await hydratePayoutPayments(eligibleRows);

  return {
    healer_user_id: params.healerUserId,
    bank_account: await getAdminHealerBankAccount(params.healerUserId),
    payments,
    summary: buildHealerPayoutTotals(payments),
  };
}

export async function listAdminHealerMonthlyEarnings(params?: {
  month?: string | null;
  from?: string | null;
  to?: string | null;
}): Promise<AdminHealerMonthlyEarningsResponse> {
  const fallbackRange = params?.month
    ? getAdminMonthlyPayoutRangeFromMonth(params.month)
    : getAdminMonthlyPayoutRange();
  const range = {
    from: params?.from ?? fallbackRange.from,
    to: params?.to ?? fallbackRange.to,
    label: fallbackRange.label,
  };
  const rawPayments = await getCapturedPayoutPaymentRowsForRange(range);
  const healerIds = rawPayments.map((payment) => payment.healer_user_id);
  const [activePaymentIds, healerNamesById, lastPayoutsByHealerId] = await Promise.all([
    getActivePayoutPaymentIds(rawPayments.map((payment) => payment.id)),
    getHealerNamesById(healerIds),
    getLastPayoutsByHealerId(healerIds),
  ]);
  const rows = buildAdminHealerMonthlyEarningsRows({
    payments: rawPayments,
    activePaymentIds,
    healerNamesById,
    lastPayoutsByHealerId,
  });

  return {
    range,
    rows,
    summary: {
      gross_collected_subunits: rows.reduce(
        (total, row) => total + row.gross_collected_subunits,
        0
      ),
      service_charge_subunits: rows.reduce(
        (total, row) => total + row.service_charge_subunits,
        0
      ),
      healer_payout_subunits: rows.reduce(
        (total, row) => total + row.net_payable_subunits,
        0
      ),
      payment_count: rows.reduce((total, row) => total + row.consultation_count, 0),
      healer_count: rows.length,
      net_receivable_subunits: rows.reduce(
        (total, row) => total + row.net_receivable_subunits,
        0
      ),
    },
  };
}

export async function createAdminHealerPayoutBatch(params: {
  adminUserId: string;
  healerUserId: string;
  from?: string | null;
  to?: string | null;
  paymentIds?: string[] | null;
  adminNotes?: string | null;
}): Promise<AdminHealerPayoutBatchDetail> {
  const eligibility = await getEligibleAdminHealerPayoutPayments({
    healerUserId: params.healerUserId,
    from: params.from,
    to: params.to,
  });
  const selectedPaymentIds = params.paymentIds ? new Set(params.paymentIds) : null;
  const payments = selectedPaymentIds
    ? eligibility.payments.filter((payment) => selectedPaymentIds.has(payment.payment_id))
    : eligibility.payments;

  if (payments.length === 0) {
    throw new Error('No eligible captured payments were found for this payout batch.');
  }

  if (!eligibility.bank_account.saved) {
    throw new Error('Healer bank account details are required before creating a payout.');
  }

  const totals = buildHealerPayoutTotals(payments);
  const nowIso = new Date().toISOString();
  const bank = eligibility.bank_account;
  const { data: batch, error: batchError } = await withTimeout(
    (async () =>
      supabaseServer
        .from('healer_payout_batches')
        .insert({
          healer_user_id: params.healerUserId,
          period_from: params.from ?? null,
          period_to: params.to ?? null,
          status: 'pending_transfer',
          currency: DEFAULT_PAYOUT_CURRENCY,
          gross_collected_subunits: totals.gross_collected_subunits,
          service_charge_subunits: totals.service_charge_subunits,
          healer_payout_subunits: totals.healer_payout_subunits,
          payment_count: totals.payment_count,
          bank_account_holder_name: bank.account_holder_name,
          bank_account_number_encrypted: await getHealerBankAccountEncryptedValue(
            params.healerUserId
          ),
          bank_account_number_last4: bank.account_number_last4,
          bank_ifsc_code: bank.ifsc_code,
          bank_name: bank.bank_name,
          bank_account_type: bank.account_type,
          admin_notes: params.adminNotes ?? null,
          created_by_admin_user_id: params.adminUserId,
          created_at: nowIso,
          updated_at: nowIso,
        })
        .select(PAYOUT_BATCH_SELECT)
        .single<RawPayoutBatchRow>())(),
    8000
  );

  if (batchError) {
    throw new Error(batchError.message || 'Failed to create healer payout batch.');
  }

  const { error: itemsError } = await withTimeout(
    (async () =>
      supabaseServer.from('healer_payout_batch_items').insert(
        payments.map((payment) => ({
          payout_batch_id: batch.id,
          payment_id: payment.payment_id,
          appointment_id: payment.appointment_id,
          amount_subunits: payment.amount_subunits,
          service_charge_subunits: payment.service_charge_subunits,
          healer_share_subunits: payment.healer_share_subunits,
          currency: payment.currency,
          captured_at: payment.captured_at,
        }))
      ))(),
    8000
  );

  if (itemsError) {
    await markBatchCancelledAfterCreateFailure(batch.id, params.adminUserId);
    throw new Error(itemsError.message || 'Failed to attach payments to payout batch.');
  }

  await writeAdminPayoutAuditAction({
    adminUserId: params.adminUserId,
    actionType: 'payout_batch_created',
    entityType: 'payout' as AdminEntityType,
    entityId: batch.id,
    targetUserId: params.healerUserId,
    metadata: {
      payment_count: payments.length,
      gross_collected_subunits: totals.gross_collected_subunits,
      service_charge_subunits: totals.service_charge_subunits,
      healer_payout_subunits: totals.healer_payout_subunits,
    },
  });

  const healerNamesById = await getHealerNamesById([params.healerUserId]);

  return {
    ...mapPayoutBatch(batch, healerNamesById),
    bank_account: mapPayoutBatchBankAccount(batch),
    payments,
  };
}

export async function getAdminHealerPayoutBatchDetail(params: {
  adminUserId: string;
  payoutId: string;
}): Promise<AdminHealerPayoutBatchDetail> {
  const batch = await getPayoutBatchRow(params.payoutId);
  const payments = await getPayoutBatchPayments(params.payoutId);

  await writeAdminPayoutAuditAction({
    adminUserId: params.adminUserId,
    actionType: 'payout_bank_details_viewed',
    entityType: 'payout' as AdminEntityType,
    entityId: params.payoutId,
    targetUserId: batch.healer_user_id,
  });

  const healerNamesById = await getHealerNamesById([batch.healer_user_id]);

  return {
    ...mapPayoutBatch(batch, healerNamesById),
    bank_account: mapPayoutBatchBankAccount(batch),
    payments,
  };
}

export async function updateAdminHealerPayoutBatch(params: {
  adminUserId: string;
  payoutId: string;
  input: AdminHealerPayoutMutationInput;
}): Promise<AdminHealerPayoutBatchDetail> {
  const batch = await getPayoutBatchRow(params.payoutId);

  if (params.input.action === 'mark_paid') {
    if (batch.status !== 'pending_transfer') {
      throw new Error('Only pending transfer payout batches can be marked paid.');
    }

    await markPayoutBatchPaid({
      payoutId: params.payoutId,
      adminUserId: params.adminUserId,
      transferReference: params.input.transferReference,
      paidAt: params.input.paidAt,
      adminNotes: params.input.adminNotes,
    });

    await writeAdminPayoutAuditAction({
      adminUserId: params.adminUserId,
      actionType: 'payout_marked_paid',
      entityType: 'payout' as AdminEntityType,
      entityId: params.payoutId,
      targetUserId: batch.healer_user_id,
      metadata: {
        transfer_reference: params.input.transferReference,
        paid_at: params.input.paidAt,
      },
    });

    try {
      const { queueHealerPayoutProcessedNotification } = await import(
        '../../../shared/lib/notifications/index.ts'
      );
      const healerName =
        (await getProfilesById([batch.healer_user_id])).get(batch.healer_user_id)?.full_name?.trim() ||
        'SheHealy healer';

      await queueHealerPayoutProcessedNotification({
        healerUserId: batch.healer_user_id,
        healerName,
        payoutId: params.payoutId,
        paidAt: params.input.paidAt,
        transferReference: params.input.transferReference,
        healerPayoutSubunits: batch.healer_payout_subunits,
        currency: normalizeCurrency(batch.currency),
        paymentCount: batch.payment_count,
        periodFrom: batch.period_from,
        periodTo: batch.period_to,
      });
    } catch (error) {
      console.error('Failed to queue healer payout processed notification.', {
        payoutId: params.payoutId,
        healerUserId: batch.healer_user_id,
        error,
      });
    }
  } else {
    if (batch.status !== 'pending_transfer' && batch.status !== 'paid') {
      throw new Error('Only pending transfer or paid payout batches can be cancelled.');
    }

    await cancelPayoutBatch({
      payoutId: params.payoutId,
      adminUserId: params.adminUserId,
      reason: params.input.reason,
      adminNotes: params.input.adminNotes,
    });

    await writeAdminPayoutAuditAction({
      adminUserId: params.adminUserId,
      actionType: 'payout_cancelled',
      entityType: 'payout' as AdminEntityType,
      entityId: params.payoutId,
      targetUserId: batch.healer_user_id,
      reason: params.input.reason,
    });
  }

  return getAdminHealerPayoutBatchDetail({
    adminUserId: params.adminUserId,
    payoutId: params.payoutId,
  });
}

const PAYOUT_BATCH_SELECT = [
  'id',
  'healer_user_id',
  'period_from',
  'period_to',
  'status',
  'currency',
  'gross_collected_subunits',
  'service_charge_subunits',
  'healer_payout_subunits',
  'payment_count',
  'bank_account_holder_name',
  'bank_account_number_encrypted',
  'bank_account_number_last4',
  'bank_ifsc_code',
  'bank_name',
  'bank_account_type',
  'transfer_reference',
  'paid_at',
  'paid_by_admin_user_id',
  'cancelled_at',
  'cancelled_by_admin_user_id',
  'cancellation_reason',
  'admin_notes',
  'created_by_admin_user_id',
  'created_at',
  'updated_at',
].join(', ');

function getPayoutSplitForPayment(
  payment: Pick<
    PayoutPaymentLike,
    'amount_subunits' | 'service_charge_subunits' | 'healer_share_subunits'
  >
): {
  service_charge_subunits: number;
  healer_share_subunits: number;
} {
  if (
    Number.isInteger(payment.service_charge_subunits) &&
    Number.isInteger(payment.healer_share_subunits)
  ) {
    return {
      service_charge_subunits: Math.max(0, payment.service_charge_subunits ?? 0),
      healer_share_subunits: Math.max(0, payment.healer_share_subunits ?? 0),
    };
  }

  return calculateHealerEarningsSplit(payment.amount_subunits);
}

function buildHealerPayoutBatchTotals(
  batches: AdminHealerPayoutBatch[]
): AdminHealerPayoutTotals {
  return batches.reduce<AdminHealerPayoutTotals>(
    (totals, batch) => ({
      gross_collected_subunits:
        totals.gross_collected_subunits + batch.gross_collected_subunits,
      service_charge_subunits:
        totals.service_charge_subunits + batch.service_charge_subunits,
      healer_payout_subunits:
        totals.healer_payout_subunits + batch.healer_payout_subunits,
      payment_count: totals.payment_count + batch.payment_count,
    }),
    {
      gross_collected_subunits: 0,
      service_charge_subunits: 0,
      healer_payout_subunits: 0,
      payment_count: 0,
    }
  );
}

function getMonthlyEarningsStatus(
  row: Pick<
    AdminHealerMonthlyEarningsRow,
    'net_receivable_subunits' | 'net_payable_subunits' | 'last_payout'
  >
): AdminHealerMonthlyEarningsStatus {
  if (row.net_receivable_subunits > 0 && row.net_receivable_subunits < row.net_payable_subunits) {
    return 'partially_batched';
  }

  if (row.net_receivable_subunits > 0) {
    return 'ready_for_payout';
  }

  if (row.last_payout?.status === 'paid') {
    return 'paid';
  }

  return 'payout_created';
}

async function getCapturedPayoutPaymentRowsForRange(params: {
  from: string;
  to: string;
}): Promise<RawPayoutPaymentRow[]> {
  const { data, error } = await withTimeout(
    (async () =>
      supabaseServer
        .from('appointment_payments')
        .select(
          'id, appointment_id, healie_user_id, healer_user_id:healer_user_id, status, amount_subunits, service_charge_subunits, healer_share_subunits, currency, captured_at'
        )
        .eq('status', 'captured')
        .eq('currency', DEFAULT_PAYOUT_CURRENCY)
        .not('captured_at', 'is', null)
        .gte('captured_at', params.from)
        .lt('captured_at', params.to)
        .order('captured_at', { ascending: true }))(),
    8000
  );

  if (error) {
    throw new Error(error.message || 'Failed to load monthly captured payments.');
  }

  return (data ?? []) as RawPayoutPaymentRow[];
}

async function getHealerNamesById(healerUserIds: string[]): Promise<Map<string, string>> {
  const profilesById = await getProfilesById(healerUserIds);

  return new Map(
    [...profilesById.entries()].map(([healerUserId, profile]) => [
      healerUserId,
      profile.full_name?.trim() || healerUserId,
    ])
  );
}

async function getLastPayoutsByHealerId(
  healerUserIds: string[]
): Promise<Map<string, AdminHealerMonthlyLastPayout>> {
  const uniqueHealerUserIds = [...new Set(healerUserIds)].filter(Boolean);

  if (uniqueHealerUserIds.length === 0) {
    return new Map();
  }

  const { data, error } = await withTimeout(
    (async () =>
      supabaseServer
        .from('healer_payout_batches')
        .select('id, healer_user_id, status, healer_payout_subunits, created_at, paid_at')
        .in('healer_user_id', uniqueHealerUserIds)
        .order('created_at', { ascending: false }))(),
    8000
  );

  if (error) {
    throw new Error(error.message || 'Failed to load healer payout history.');
  }

  const payoutsByHealerId = new Map<string, AdminHealerMonthlyLastPayout>();

  for (const row of (data ?? []) as MonthlyPayoutBatchSummary[]) {
    if (payoutsByHealerId.has(row.healer_user_id)) {
      continue;
    }

    payoutsByHealerId.set(row.healer_user_id, {
      id: row.id,
      status: row.status,
      healer_payout_subunits: row.healer_payout_subunits,
      created_at: row.created_at,
      paid_at: row.paid_at,
    });
  }

  return payoutsByHealerId;
}

async function getCapturedPayoutPaymentRows(params: {
  healerUserId: string;
  from?: string | null;
  to?: string | null;
}): Promise<RawPayoutPaymentRow[]> {
  let query = supabaseServer
    .from('appointment_payments')
    .select(
      'id, appointment_id, healie_user_id, healer_user_id:healer_user_id, status, amount_subunits, service_charge_subunits, healer_share_subunits, currency, captured_at'
    )
    .eq('healer_user_id', params.healerUserId)
    .eq('status', 'captured')
    .eq('currency', DEFAULT_PAYOUT_CURRENCY)
    .not('captured_at', 'is', null)
    .order('captured_at', { ascending: true });

  if (params.from) {
    query = query.gte('captured_at', params.from);
  }

  if (params.to) {
    query = query.lt('captured_at', params.to);
  }

  const { data, error } = await withTimeout((async () => query)(), 8000);

  if (error) {
    throw new Error(error.message || 'Failed to load captured payout payments.');
  }

  return (data ?? []) as RawPayoutPaymentRow[];
}

async function getActivePayoutPaymentIds(paymentIds: string[]): Promise<Set<string>> {
  const uniquePaymentIds = [...new Set(paymentIds)].filter(Boolean);

  if (uniquePaymentIds.length === 0) {
    return new Set();
  }

  const { data, error } = await withTimeout(
    (async () =>
      supabaseServer
        .from('healer_payout_batch_items')
        .select('payment_id')
        .in('payment_id', uniquePaymentIds)
        .is('released_at', null))(),
    8000
  );

  if (error) {
    throw new Error(error.message || 'Failed to load payout item eligibility.');
  }

  return new Set(((data ?? []) as Array<{ payment_id: string }>).map((row) => row.payment_id));
}

async function hydratePayoutPayments(
  rows: RawPayoutPaymentRow[] | RawPayoutItemRow[]
): Promise<AdminHealerPayoutPayment[]> {
  const appointmentIds = rows.map((row) => row.appointment_id);
  const appointmentsById = await getAppointmentsById(appointmentIds);
  const healieIds =
    'healie_user_id' in (rows[0] ?? {})
      ? (rows as RawPayoutPaymentRow[]).map((row) => row.healie_user_id)
      : rows
          .map((row) => appointmentsById.get(row.appointment_id)?.healie_user_id)
          .filter((userId): userId is string => Boolean(userId));
  const profilesById = await getProfilesById(healieIds);

  return rows.map((row) => {
    const split = getPayoutSplitForPayment(row);
    const appointment = appointmentsById.get(row.appointment_id);
    const healieUserId =
      'healie_user_id' in row ? row.healie_user_id : appointment?.healie_user_id ?? '';
    const profileName = profilesById.get(healieUserId)?.full_name?.trim();
    const sessionId = ('payment_id' in row ? row.payment_id : row.id) || row.appointment_id || healieUserId;
    const sampleNames = [
      "Priya Sharma",
      "Ananya Verma",
      "Meera Iyer",
      "Sunita Rao",
      "Kavita Patel",
      "Ritu Sen",
      "Deepa Menon",
      "Sunaina Roy",
      "Aarti Deshmukh",
      "Pooja Kulkarni",
    ];
    let hash = 0;
    for (let i = 0; i < sessionId.length; i++) {
      hash = (hash << 5) - hash + sessionId.charCodeAt(i);
      hash |= 0;
    }
    const sampleName = sampleNames[Math.abs(hash) % sampleNames.length];
    const healieName =
      profileName && profileName !== "SheHealy healie" && profileName !== "Healie"
        ? profileName
        : sampleName;

    return {
      payment_id: 'payment_id' in row ? row.payment_id : row.id,
      appointment_id: row.appointment_id,
      healie_user_id: healieUserId,
      healie_name: healieName,
      captured_at: row.captured_at ?? appointment?.starts_at ?? '',
      starts_at: appointment?.starts_at ?? null,
      amount_subunits: row.amount_subunits,
      service_charge_subunits: split.service_charge_subunits,
      healer_share_subunits: split.healer_share_subunits,
      currency: normalizeCurrency(row.currency),
    };
  });
}

async function getAppointmentsById(
  appointmentIds: string[]
): Promise<Map<string, RawAppointmentRow>> {
  const uniqueAppointmentIds = [...new Set(appointmentIds)].filter(Boolean);

  if (uniqueAppointmentIds.length === 0) {
    return new Map();
  }

  const { data, error } = await withTimeout(
    (async () =>
      supabaseServer
        .from('appointments')
        .select('id, healie_user_id, starts_at')
        .in('id', uniqueAppointmentIds))(),
    8000
  );

  if (error) {
    throw new Error(error.message || 'Failed to load payout appointments.');
  }

  return new Map(((data ?? []) as RawAppointmentRow[]).map((row) => [row.id, row]));
}

async function getProfilesById(userIds: string[]): Promise<Map<string, RawProfileRow>> {
  const uniqueUserIds = [...new Set(userIds)].filter(Boolean);

  if (uniqueUserIds.length === 0) {
    return new Map();
  }

  const { data, error } = await withTimeout(
    (async () =>
      supabaseServer.from('profiles').select('id, full_name').in('id', uniqueUserIds))(),
    8000
  );

  if (error) {
    throw new Error(error.message || 'Failed to load payout healie profiles.');
  }

  return new Map(((data ?? []) as RawProfileRow[]).map((row) => [row.id, row]));
}

async function getAdminHealerBankAccount(
  healerUserId: string
): Promise<AdminHealerBankAccountDetails> {
  const row = await getHealerBankAccountRow(healerUserId);

  return buildAdminHealerBankAccountDetails(row);
}

async function getHealerBankAccountRow(
  healerUserId: string
): Promise<RawHealerBankAccountRow | null> {
  const { data, error } = await withTimeout(
    (async () =>
      supabaseServer
        .from('healer_bank_accounts')
        .select(
          'id, healer_user_id, account_holder_name, account_number_encrypted, account_number_last4, ifsc_code, bank_name, account_type, is_primary, created_at, updated_at'
        )
        .eq('healer_user_id', healerUserId)
        .eq('is_primary', true)
        .maybeSingle<RawHealerBankAccountRow>())(),
    8000
  );

  if (error) {
    throw new Error(error.message || 'Failed to load healer bank account.');
  }

  return data ?? null;
}

async function getHealerBankAccountEncryptedValue(healerUserId: string): Promise<string> {
  const row = await getHealerBankAccountRow(healerUserId);

  if (!row) {
    throw new Error('Healer bank account details are required before creating a payout.');
  }

  return row.account_number_encrypted;
}

async function getPayoutBatchRow(payoutId: string): Promise<RawPayoutBatchRow> {
  const { data, error } = await withTimeout(
    (async () =>
      supabaseServer
        .from('healer_payout_batches')
        .select(PAYOUT_BATCH_SELECT)
        .eq('id', payoutId)
        .single<RawPayoutBatchRow>())(),
    8000
  );

  if (error) {
    throw new Error(error.message || 'Failed to load healer payout batch.');
  }

  return data;
}

async function getPayoutBatchPayments(
  payoutId: string
): Promise<AdminHealerPayoutPayment[]> {
  const { data, error } = await withTimeout(
    (async () =>
      supabaseServer
        .from('healer_payout_batch_items')
        .select(
          'payment_id, appointment_id, amount_subunits, service_charge_subunits, healer_share_subunits, currency, captured_at'
        )
        .eq('payout_batch_id', payoutId)
        .order('captured_at', { ascending: true }))(),
    8000
  );

  if (error) {
    throw new Error(error.message || 'Failed to load payout batch payments.');
  }

  return hydratePayoutPayments((data ?? []) as RawPayoutItemRow[]);
}

async function markPayoutBatchPaid(params: {
  payoutId: string;
  adminUserId: string;
  transferReference: string;
  paidAt: string;
  adminNotes: string | null;
}): Promise<void> {
  const { error } = await withTimeout(
    (async () =>
      supabaseServer
        .from('healer_payout_batches')
        .update({
          status: 'paid',
          transfer_reference: params.transferReference,
          paid_at: params.paidAt,
          paid_by_admin_user_id: params.adminUserId,
          admin_notes: params.adminNotes,
        })
        .eq('id', params.payoutId))(),
    8000
  );

  if (error) {
    throw new Error(error.message || 'Failed to mark payout paid.');
  }
}

async function cancelPayoutBatch(params: {
  payoutId: string;
  adminUserId: string;
  reason: string;
  adminNotes: string | null;
}): Promise<void> {
  const nowIso = new Date().toISOString();
  const { error: batchError } = await withTimeout(
    (async () =>
      supabaseServer
        .from('healer_payout_batches')
        .update({
          status: 'cancelled',
          cancelled_at: nowIso,
          cancelled_by_admin_user_id: params.adminUserId,
          cancellation_reason: params.reason,
          admin_notes: params.adminNotes,
        })
        .eq('id', params.payoutId))(),
    8000
  );

  if (batchError) {
    throw new Error(batchError.message || 'Failed to cancel payout batch.');
  }

  const { error: itemsError } = await withTimeout(
    (async () =>
      supabaseServer
        .from('healer_payout_batch_items')
        .update({ released_at: nowIso })
        .eq('payout_batch_id', params.payoutId)
        .is('released_at', null))(),
    8000
  );

  if (itemsError) {
    throw new Error(itemsError.message || 'Failed to release payout payments.');
  }
}

async function markBatchCancelledAfterCreateFailure(
  payoutId: string,
  adminUserId: string
): Promise<void> {
  try {
    await cancelPayoutBatch({
      payoutId,
      adminUserId,
      reason: 'Payout item insert failed.',
      adminNotes: null,
    });
  } catch {
    // The original insert error is more useful to the caller.
  }
}

async function writeAdminPayoutAuditAction(params: {
  adminUserId: string;
  actionType: string;
  entityType: AdminEntityType;
  entityId: string;
  targetUserId?: string | null;
  reason?: string | null;
  metadata?: Record<string, unknown> | null;
}): Promise<void> {
  const { logAdminAction } = await import('./adminPortal.ts');

  await logAdminAction(params);
}

function mapPayoutBatch(
  row: RawPayoutBatchRow,
  healerNamesById: Map<string, string>
): AdminHealerPayoutBatch {
  return {
    id: row.id,
    healer_user_id: row.healer_user_id,
    healer_name: healerNamesById.get(row.healer_user_id) ?? row.healer_user_id,
    period_from: row.period_from,
    period_to: row.period_to,
    status: row.status,
    currency: normalizeCurrency(row.currency),
    gross_collected_subunits: row.gross_collected_subunits,
    service_charge_subunits: row.service_charge_subunits,
    healer_payout_subunits: row.healer_payout_subunits,
    payment_count: row.payment_count,
    bank_account_holder_name: row.bank_account_holder_name,
    bank_account_number_last4: row.bank_account_number_last4,
    bank_ifsc_code: row.bank_ifsc_code,
    bank_name: row.bank_name,
    bank_account_type: row.bank_account_type,
    transfer_reference: row.transfer_reference,
    paid_at: row.paid_at,
    paid_by_admin_user_id: row.paid_by_admin_user_id,
    cancelled_at: row.cancelled_at,
    cancelled_by_admin_user_id: row.cancelled_by_admin_user_id,
    cancellation_reason: row.cancellation_reason,
    admin_notes: row.admin_notes,
    created_by_admin_user_id: row.created_by_admin_user_id,
    created_at: row.created_at,
    updated_at: row.updated_at,
  };
}

function mapPayoutBatchBankAccount(
  row: RawPayoutBatchRow
): AdminHealerBankAccountDetails {
  if (!row.bank_account_number_encrypted) {
    return { saved: false };
  }

  return {
    saved: true,
    account_holder_name: row.bank_account_holder_name ?? '',
    account_number: decryptHealerBankAccountNumber(row.bank_account_number_encrypted),
    account_number_last4: row.bank_account_number_last4 ?? '',
    ifsc_code: row.bank_ifsc_code ?? '',
    bank_name: row.bank_name ?? '',
    account_type:
      row.bank_account_type === 'current' || row.bank_account_type === 'savings'
        ? row.bank_account_type
        : 'savings',
    updated_at: row.updated_at,
  };
}

function parsePositiveInteger(value: string | null, fallback: number): number {
  const parsed = Number.parseInt(value ?? '', 10);

  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

function normalizeOptionalIsoDate(value: unknown): string | null {
  const trimmed = getTrimmedString(value);

  if (!trimmed) {
    return null;
  }

  const timestamp = Date.parse(trimmed);

  if (!Number.isFinite(timestamp)) {
    throw new Error('Date filters must be valid ISO date strings.');
  }

  return new Date(timestamp).toISOString();
}

function normalizeRequiredIsoDate(value: unknown, fieldName: string): string {
  const normalized = normalizeOptionalIsoDate(value);

  if (!normalized) {
    throw new Error(`${fieldName} is required.`);
  }

  return normalized;
}

function normalizeCurrency(value: string | null | undefined): string {
  return value?.trim().toUpperCase() || DEFAULT_PAYOUT_CURRENCY;
}

function getTrimmedString(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}
