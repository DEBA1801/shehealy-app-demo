import {
  createCipheriv,
  createDecipheriv,
  createHash,
  randomBytes,
} from 'node:crypto';

import { supabaseServer } from '../../../../lib/supabase-server.ts';
import { withTimeout } from '../../../../lib/withTimeout.ts';
import {
  calculateHealerEarningsSplit,
  HEALER_SERVICE_CHARGE_RATE_BPS,
} from '../../../shared/lib/payments/earningsSplit.ts';

export type HealerEarningsRange = '7d' | '1m' | '3m' | '1y';
export type HealerPayoutStatus = 'pending_transfer' | 'paid' | 'cancelled';
export type HealerPayoutListStatus = HealerPayoutStatus | 'all';

export const HEALER_EARNINGS_RANGES: HealerEarningsRange[] = ['7d', '1m', '3m', '1y'];

const BANK_ACCOUNT_ENCRYPTION_VERSION = 'v1';
const DEFAULT_EARNINGS_CURRENCY = 'INR';

export type HealerEarningsWindow = {
  range: HealerEarningsRange;
  from: string;
  to: string;
};

export type HealerEarningsSummary = {
  gross_earnings_subunits: number;
  service_charge_rate_bps: number;
  service_charge_subunits: number;
  healer_share_subunits: number;
  captured_consultation_count: number;
  average_consultation_subunits: number;
  currency: string;
};

export type HealerEarningsConsultation = {
  appointment_id: string;
  healie_name: string;
  starts_at: string;
  ends_at: string | null;
  consultation_mode: string;
  payment_id: string;
  payment_status: 'captured';
  captured_at: string;
  amount_subunits: number;
  service_charge_subunits: number;
  healer_share_subunits: number;
  currency: string;
};

export type HealerEarningsResponse = HealerEarningsWindow & {
  currency: string;
  summary: HealerEarningsSummary;
  consultations: HealerEarningsConsultation[];
};

export type HealerPayoutListItem = {
  id: string;
  status: HealerPayoutStatus;
  currency: string;
  gross_collected_subunits: number;
  service_charge_subunits: number;
  healer_payout_subunits: number;
  payment_count: number;
  period_from: string | null;
  period_to: string | null;
  created_at: string;
  paid_at: string | null;
  cancelled_at: string | null;
  cancellation_reason: string | null;
  transfer_reference: string | null;
};

export type HealerPayoutBankSnapshot =
  | { saved: false }
  | {
      saved: true;
      account_holder_name: string;
      account_number_masked: string;
      account_number_last4: string;
      ifsc_code: string;
      bank_name: string;
      account_type: 'savings' | 'current';
    };

export type HealerPayoutDetail = HealerPayoutListItem & {
  bank_account: HealerPayoutBankSnapshot;
};

export type HealerPayoutSummary = {
  total_payout_subunits: number;
  paid_payout_count: number;
  pending_payout_count: number;
  cancelled_payout_count: number;
  currency: string;
};

export type HealerPayoutListResponse = {
  items: HealerPayoutListItem[];
  summary: HealerPayoutSummary;
  status: HealerPayoutListStatus;
  page: number;
  limit: number;
  total: number;
  total_pages: number;
};

export const HEALER_PAYOUTS_PAGE_SIZE = 5;

export type HealerBankAccountInput = {
  account_holder_name?: unknown;
  account_number?: unknown;
  ifsc_code?: unknown;
  bank_name?: unknown;
  account_type?: unknown;
};

export type NormalizedHealerBankAccountInput = {
  account_holder_name: string;
  account_number: string;
  ifsc_code: string;
  bank_name: string;
  account_type: 'savings' | 'current';
};

export type HealerBankAccountSummary =
  | { saved: false }
  | {
      id: string;
      saved: true;
      account_holder_name: string;
      account_number_masked: string;
      account_number_last4: string;
      ifsc_code: string;
      bank_name: string;
      account_type: 'savings' | 'current';
      is_primary: boolean;
      updated_at: string;
    };

export type HealerBankAccountRecord = {
  id: string;
  account_holder_name: string;
  account_number_masked: string;
  account_number_last4: string;
  ifsc_code: string;
  bank_name: string;
  account_type: 'savings' | 'current';
  is_primary: boolean;
  updated_at: string;
};

export type HealerBankAccountsResponse = {
  accounts: HealerBankAccountRecord[];
  primary_account_id: string | null;
};

type EarningsPaymentRow = {
  id: string;
  appointment_id: string;
  healie_user_id: string;
  status: 'captured';
  amount_subunits: number;
  service_charge_subunits: number | null;
  healer_share_subunits: number | null;
  currency: string;
  captured_at: string;
};

type EarningsAppointmentRow = {
  id: string;
  healie_user_id: string;
  starts_at: string;
  ends_at: string | null;
  mode: string;
};

type ProfileRow = {
  id: string;
  full_name: string | null;
};

type HealerBankAccountRow = {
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

type HealerPayoutBatchRow = {
  id: string;
  healer_user_id: string;
  period_from: string | null;
  period_to: string | null;
  status: HealerPayoutStatus;
  currency: string | null;
  gross_collected_subunits: number;
  service_charge_subunits: number;
  healer_payout_subunits: number;
  payment_count: number;
  bank_account_holder_name: string | null;
  bank_account_number_last4: string | null;
  bank_ifsc_code: string | null;
  bank_name: string | null;
  bank_account_type: string | null;
  transfer_reference: string | null;
  paid_at: string | null;
  cancelled_at: string | null;
  cancellation_reason: string | null;
  created_at: string;
};

export function normalizeHealerEarningsRange(
  value: string | null | undefined
): HealerEarningsRange {
  return HEALER_EARNINGS_RANGES.includes(value as HealerEarningsRange)
    ? (value as HealerEarningsRange)
    : '7d';
}

export function normalizeHealerPayoutListStatus(
  value: string | null | undefined
): HealerPayoutListStatus {
  switch (value) {
    case 'pending_transfer':
    case 'paid':
    case 'cancelled':
      return value;
    default:
      return 'all';
  }
}

export function resolveHealerEarningsRangeWindow(
  rangeInput: string | null | undefined,
  now = new Date()
): HealerEarningsWindow {
  const range = normalizeHealerEarningsRange(rangeInput);
  const from = new Date(now.getTime());

  switch (range) {
    case '1m':
      from.setMonth(from.getMonth() - 1);
      break;
    case '3m':
      from.setMonth(from.getMonth() - 3);
      break;
    case '1y':
      from.setFullYear(from.getFullYear() - 1);
      break;
    case '7d':
    default:
      from.setDate(from.getDate() - 7);
      break;
  }

  return {
    range,
    from: from.toISOString(),
    to: now.toISOString(),
  };
}

export function buildHealerEarningsSummary(
  rows: Array<
    Pick<
      EarningsPaymentRow,
      'amount_subunits' | 'currency' | 'service_charge_subunits' | 'healer_share_subunits'
    >
  >
): HealerEarningsSummary {
  const inrRows = rows.filter((row) => normalizeCurrency(row.currency) === DEFAULT_EARNINGS_CURRENCY);
  const total = inrRows.reduce(
    (sum, row) => sum + Math.max(0, Math.trunc(row.amount_subunits)),
    0
  );
  const serviceChargeTotal = inrRows.reduce(
    (sum, row) => sum + getHealerEarningsSplitForPayment(row).service_charge_subunits,
    0
  );
  const healerShareTotal = inrRows.reduce(
    (sum, row) => sum + getHealerEarningsSplitForPayment(row).healer_share_subunits,
    0
  );
  const count = inrRows.length;

  return {
    gross_earnings_subunits: total,
    service_charge_rate_bps: HEALER_SERVICE_CHARGE_RATE_BPS,
    service_charge_subunits: serviceChargeTotal,
    healer_share_subunits: healerShareTotal,
    captured_consultation_count: count,
    average_consultation_subunits: count > 0 ? Math.round(total / count) : 0,
    currency: DEFAULT_EARNINGS_CURRENCY,
  };
}

export function buildHealerPayoutSummary(
  rows: Array<Pick<HealerPayoutListItem, 'healer_payout_subunits' | 'status' | 'currency'>>
): HealerPayoutSummary {
  const inrRows = rows.filter((row) => normalizeCurrency(row.currency) === DEFAULT_EARNINGS_CURRENCY);

  return inrRows.reduce<HealerPayoutSummary>(
    (summary, row) => {
      if (row.status === 'paid') {
        summary.paid_payout_count += 1;
      } else if (row.status === 'pending_transfer') {
        summary.pending_payout_count += 1;
      } else if (row.status === 'cancelled') {
        summary.cancelled_payout_count += 1;
      }

      summary.total_payout_subunits += Math.max(0, Math.trunc(row.healer_payout_subunits));
      return summary;
    },
    {
      total_payout_subunits: 0,
      paid_payout_count: 0,
      pending_payout_count: 0,
      cancelled_payout_count: 0,
      currency: DEFAULT_EARNINGS_CURRENCY,
    }
  );
}

export function mapHealerPayoutBatchRow(row: HealerPayoutBatchRow): HealerPayoutListItem {
  return {
    id: row.id,
    status: row.status,
    currency: normalizeCurrency(row.currency),
    gross_collected_subunits: row.gross_collected_subunits,
    service_charge_subunits: row.service_charge_subunits,
    healer_payout_subunits: row.healer_payout_subunits,
    payment_count: row.payment_count,
    period_from: row.period_from,
    period_to: row.period_to,
    created_at: row.created_at,
    paid_at: row.paid_at,
    cancelled_at: row.cancelled_at,
    cancellation_reason: row.cancellation_reason,
    transfer_reference: row.transfer_reference,
  };
}

export function buildHealerPayoutBankSnapshot(
  row: Pick<
    HealerPayoutBatchRow,
    | 'bank_account_holder_name'
    | 'bank_account_number_last4'
    | 'bank_ifsc_code'
    | 'bank_name'
    | 'bank_account_type'
  >
): HealerPayoutBankSnapshot {
  if (!row.bank_account_number_last4) {
    return { saved: false };
  }

  return {
    saved: true,
    account_holder_name: row.bank_account_holder_name ?? '',
    account_number_masked: `xxxx${row.bank_account_number_last4}`,
    account_number_last4: row.bank_account_number_last4,
    ifsc_code: row.bank_ifsc_code ?? '',
    bank_name: row.bank_name ?? '',
    account_type:
      row.bank_account_type === 'current' || row.bank_account_type === 'savings'
        ? row.bank_account_type
        : 'savings',
  };
}

export function buildHealerPayoutDetail(row: HealerPayoutBatchRow): HealerPayoutDetail {
  return {
    ...mapHealerPayoutBatchRow(row),
    bank_account: buildHealerPayoutBankSnapshot(row),
  };
}

export function normalizeHealerBankAccountInput(
  input: HealerBankAccountInput
): NormalizedHealerBankAccountInput {
  const accountHolderName = getTrimmedString(input.account_holder_name);
  const accountNumber = getTrimmedString(input.account_number).replace(/\s+/g, '');
  const ifscCode = getTrimmedString(input.ifsc_code).toUpperCase();
  const bankName = getTrimmedString(input.bank_name);
  const accountType = getTrimmedString(input.account_type).toLowerCase();

  if (!accountHolderName) {
    throw new Error("Please enter the account holder's name.");
  }

  if (!/^\d{9,18}$/.test(accountNumber)) {
    throw new Error("Please enter a valid bank account number (9 to 18 digits).");
  }

  if (!/^[A-Z]{4}0[A-Z0-9]{6}$/.test(ifscCode)) {
    throw new Error("Please enter a valid 11-digit IFSC code (e.g., HDFC0001234).");
  }

  if (!bankName) {
    throw new Error("Please select or enter the bank name.");
  }

  if (accountType !== 'savings' && accountType !== 'current') {
    throw new Error("Please select a valid account type (Savings or Current).");
  }


  return {
    account_holder_name: accountHolderName,
    account_number: accountNumber,
    ifsc_code: ifscCode,
    bank_name: bankName,
    account_type: accountType,
  };
}

export function maskHealerBankAccountNumber(accountNumber: string): string {
  const normalized = accountNumber.replace(/\D/g, '');
  const last4 = normalized.slice(-4);
  return `${'x'.repeat(Math.max(0, normalized.length - 4))}${last4}`;
}

export function encryptHealerBankAccountNumber(value: string): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', getBankAccountEncryptionKeyBuffer(), iv);
  const encrypted = Buffer.concat([cipher.update(value, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();

  return [
    BANK_ACCOUNT_ENCRYPTION_VERSION,
    encodeBase64Url(iv),
    encodeBase64Url(tag),
    encodeBase64Url(encrypted),
  ].join(':');
}

export function decryptHealerBankAccountNumber(value: string): string {
  const [version, ivValue, tagValue, encryptedValue] = value.split(':');

  if (
    version !== BANK_ACCOUNT_ENCRYPTION_VERSION ||
    !ivValue ||
    !tagValue ||
    !encryptedValue
  ) {
    throw new Error('Stored healer bank account uses an unsupported format.');
  }

  const decipher = createDecipheriv(
    'aes-256-gcm',
    getBankAccountEncryptionKeyBuffer(),
    decodeBase64Url(ivValue)
  );
  decipher.setAuthTag(decodeBase64Url(tagValue));

  return Buffer.concat([
    decipher.update(decodeBase64Url(encryptedValue)),
    decipher.final(),
  ]).toString('utf8');
}

export async function getHealerEarningsData(params: {
  healerUserId: string;
  range?: string | null;
  now?: Date;
}): Promise<HealerEarningsResponse> {
  const window = resolveHealerEarningsRangeWindow(params.range, params.now);
  const { data, error } = await withTimeout(
    (async () =>
      supabaseServer
        .from('appointment_payments')
        .select(
          'id, appointment_id, healie_user_id, status, amount_subunits, service_charge_subunits, healer_share_subunits, currency, captured_at'
        )
        .eq('healer_user_id', params.healerUserId)
        .eq('status', 'captured')
        .eq('currency', DEFAULT_EARNINGS_CURRENCY)
        .gte('captured_at', window.from)
        .lt('captured_at', window.to)
        .order('captured_at', { ascending: false }))(),
    8000
  );

  if (error) {
    if (isMissingNamedTableError(error, 'appointment_payments')) {
      return emptyHealerEarningsResponse(window);
    }

    throw new Error(error.message || 'Failed to load healer earnings.');
  }

  const payments = ((data ?? []) as EarningsPaymentRow[]).filter(
    (payment) => payment.captured_at
  );
  const [appointmentsById, profilesById] = await Promise.all([
    getEarningsAppointmentsById(payments.map((payment) => payment.appointment_id)),
    getEarningsProfilesById(payments.map((payment) => payment.healie_user_id)),
  ]);

  const consultations = payments.map<HealerEarningsConsultation>((payment) => {
    const appointment = appointmentsById.get(payment.appointment_id);
    const healieName =
      profilesById.get(payment.healie_user_id)?.full_name?.trim() || 'SheHealy healie';
    const split = getHealerEarningsSplitForPayment(payment);

    return {
      appointment_id: payment.appointment_id,
      healie_name: healieName,
      starts_at: appointment?.starts_at ?? payment.captured_at,
      ends_at: appointment?.ends_at ?? null,
      consultation_mode: appointment?.mode ?? 'consultation',
      payment_id: payment.id,
      payment_status: 'captured',
      captured_at: payment.captured_at,
      amount_subunits: payment.amount_subunits,
      service_charge_subunits: split.service_charge_subunits,
      healer_share_subunits: split.healer_share_subunits,
      currency: normalizeCurrency(payment.currency),
    };
  });

  return {
    ...window,
    currency: DEFAULT_EARNINGS_CURRENCY,
    summary: buildHealerEarningsSummary(payments),
    consultations,
  };
}

export async function getHealerBankAccount(
  healerUserId: string
): Promise<HealerBankAccountSummary> {
  const { data, error } = await withTimeout(
    (async () =>
      supabaseServer
        .from('healer_bank_accounts')
        .select(
          'id, healer_user_id, account_holder_name, account_number_encrypted, account_number_last4, ifsc_code, bank_name, account_type, is_primary, created_at, updated_at'
        )
        .eq('healer_user_id', healerUserId)
        .eq('is_primary', true)
        .maybeSingle<HealerBankAccountRow>())(),
    8000
  );

  if (error) {
    if (isMissingNamedTableError(error, 'healer_bank_accounts')) {
      return { saved: false };
    }

    throw new Error(error.message || 'Failed to load healer bank account.');
  }

  return data ? buildHealerBankAccountSummary(data) : { saved: false };
}

export async function listHealerBankAccounts(
  healerUserId: string
): Promise<HealerBankAccountsResponse> {
  const { data, error } = await withTimeout(
    (async () =>
      supabaseServer
        .from('healer_bank_accounts')
        .select(
          'id, healer_user_id, account_holder_name, account_number_encrypted, account_number_last4, ifsc_code, bank_name, account_type, is_primary, created_at, updated_at'
        )
        .eq('healer_user_id', healerUserId)
        .order('is_primary', { ascending: false })
        .order('updated_at', { ascending: false }))(),
    8000
  );

  if (error) {
    if (isMissingNamedTableError(error, 'healer_bank_accounts')) {
      return {
        accounts: [],
        primary_account_id: null,
      };
    }

    throw new Error(error.message || 'Failed to load healer bank accounts.');
  }

  const accounts = ((data ?? []) as HealerBankAccountRow[]).map(buildHealerBankAccountRecord);

  return {
    accounts,
    primary_account_id: accounts.find((account) => account.is_primary)?.id ?? null,
  };
}

export async function listHealerPayouts(params: {
  healerUserId: string;
  status?: string | null;
  page?: number | null;
  limit?: number | null;
}): Promise<HealerPayoutListResponse> {
  const status = normalizeHealerPayoutListStatus(params.status);
  const page =
    typeof params.page === 'number' && Number.isFinite(params.page) && params.page > 0
      ? Math.floor(params.page)
      : 1;
  const limit =
    typeof params.limit === 'number' && Number.isFinite(params.limit) && params.limit > 0
      ? Math.floor(params.limit)
      : HEALER_PAYOUTS_PAGE_SIZE;
  const fromIndex = (page - 1) * limit;
  const toIndex = fromIndex + limit - 1;
  let query = supabaseServer
    .from('healer_payout_batches')
    .select(HEALER_PAYOUT_BATCH_SELECT, { count: 'exact' })
    .eq('healer_user_id', params.healerUserId)
    .order('created_at', { ascending: false })
    .range(fromIndex, toIndex);

  if (status !== 'all') {
    query = query.eq('status', status);
  }

  const { data, error, count } = await withTimeout((async () => query)(), 8000);

  if (error) {
    if (isMissingNamedTableError(error, 'healer_payout_batches')) {
      return {
        items: [],
        summary: buildHealerPayoutSummary([]),
        status,
        page: 1,
        limit,
        total: 0,
        total_pages: 1,
      };
    }

    throw new Error(error.message || 'Failed to load healer payouts.');
  }

  const items = ((data ?? []) as unknown as HealerPayoutBatchRow[]).map(
    mapHealerPayoutBatchRow
  );

  return {
    items,
    summary: buildHealerPayoutSummary(items),
    status,
    page,
    limit,
    total: count ?? items.length,
    total_pages: Math.max(1, Math.ceil((count ?? items.length) / limit)),
  };
}

export async function getHealerPayoutDetail(params: {
  healerUserId: string;
  payoutId: string;
}): Promise<HealerPayoutDetail | null> {
  const { data, error } = await withTimeout(
    (async () =>
      supabaseServer
        .from('healer_payout_batches')
        .select(HEALER_PAYOUT_BATCH_SELECT)
        .eq('healer_user_id', params.healerUserId)
        .eq('id', params.payoutId)
        .maybeSingle<HealerPayoutBatchRow>())(),
    8000
  );

  if (error) {
    if (isMissingNamedTableError(error, 'healer_payout_batches')) {
      return null;
    }

    throw new Error(error.message || 'Failed to load healer payout.');
  }

  return data ? buildHealerPayoutDetail(data) : null;
}

export async function saveHealerBankAccount(params: {
  healerUserId: string;
  input: HealerBankAccountInput;
}): Promise<HealerBankAccountSummary> {
  const existingAccounts = await listHealerBankAccounts(params.healerUserId);
  const created = await createHealerBankAccount({
    healerUserId: params.healerUserId,
    input: params.input,
    makePrimary: existingAccounts.accounts.length === 0,
  });

  return buildHealerBankAccountSummary({
    id: created.id,
    healer_user_id: params.healerUserId,
    account_holder_name: created.account_holder_name,
    account_number_encrypted: created.account_number_encrypted,
    account_number_last4: created.account_number_last4,
    ifsc_code: created.ifsc_code,
    bank_name: created.bank_name,
    account_type: created.account_type,
    is_primary: created.is_primary,
    created_at: created.created_at,
    updated_at: created.updated_at,
  });
}

export async function createHealerBankAccount(params: {
  healerUserId: string;
  input: HealerBankAccountInput;
  makePrimary?: boolean;
}): Promise<HealerBankAccountRow> {
  const normalized = normalizeHealerBankAccountInput(params.input);
  const encryptedAccountNumber = encryptHealerBankAccountNumber(normalized.account_number);
  const last4 = normalized.account_number.slice(-4);
  const nowIso = new Date().toISOString();

  const { data, error } = await withTimeout(
    (async () =>
      supabaseServer
        .from('healer_bank_accounts')
        .insert({
          healer_user_id: params.healerUserId,
          account_holder_name: normalized.account_holder_name,
          account_number_encrypted: encryptedAccountNumber,
          account_number_last4: last4,
          ifsc_code: normalized.ifsc_code,
          bank_name: normalized.bank_name,
          account_type: normalized.account_type,
          is_primary: Boolean(params.makePrimary),
          updated_at: nowIso,
        })
        .select(
          'id, healer_user_id, account_holder_name, account_number_encrypted, account_number_last4, ifsc_code, bank_name, account_type, is_primary, created_at, updated_at'
        )
        .single<HealerBankAccountRow>())(),
    8000
  );

  if (error) {
    throw new Error(error.message || 'Failed to save healer bank account.');
  }

  return data;
}

export async function updateHealerBankAccount(params: {
  healerUserId: string;
  accountId: string;
  input: HealerBankAccountInput;
}): Promise<HealerBankAccountRow> {
  const normalized = normalizeHealerBankAccountInput(params.input);
  const encryptedAccountNumber = encryptHealerBankAccountNumber(normalized.account_number);
  const last4 = normalized.account_number.slice(-4);
  const nowIso = new Date().toISOString();

  const { data, error } = await withTimeout(
    (async () =>
      supabaseServer
        .from('healer_bank_accounts')
        .update({
          account_holder_name: normalized.account_holder_name,
          account_number_encrypted: encryptedAccountNumber,
          account_number_last4: last4,
          ifsc_code: normalized.ifsc_code,
          bank_name: normalized.bank_name,
          account_type: normalized.account_type,
          updated_at: nowIso,
        })
        .eq('healer_user_id', params.healerUserId)
        .eq('id', params.accountId)
        .select(
          'id, healer_user_id, account_holder_name, account_number_encrypted, account_number_last4, ifsc_code, bank_name, account_type, is_primary, created_at, updated_at'
        )
        .single<HealerBankAccountRow>())(),
    8000
  );

  if (error) {
    throw new Error(error.message || 'Failed to update healer bank account.');
  }

  return data;
}

export async function setPrimaryHealerBankAccount(params: {
  healerUserId: string;
  accountId: string;
}): Promise<void> {
  const existing = await listHealerBankAccounts(params.healerUserId);
  if (!existing.accounts.some((account) => account.id === params.accountId)) {
    throw new Error('Healer bank account not found.');
  }

  const unsetResult = await withTimeout(
    (async () =>
      supabaseServer
        .from('healer_bank_accounts')
        .update({ is_primary: false })
        .eq('healer_user_id', params.healerUserId)
        .eq('is_primary', true))(),
    8000
  );

  if (unsetResult.error) {
    throw new Error(unsetResult.error.message || 'Failed to update primary bank account.');
  }

  const setResult = await withTimeout(
    (async () =>
      supabaseServer
        .from('healer_bank_accounts')
        .update({ is_primary: true })
        .eq('healer_user_id', params.healerUserId)
        .eq('id', params.accountId))(),
    8000
  );

  if (setResult.error) {
    throw new Error(setResult.error.message || 'Failed to update primary bank account.');
  }
}

export async function deleteHealerBankAccount(params: {
  healerUserId: string;
  accountId: string;
  replacementPrimaryAccountId?: string | null;
}): Promise<void> {
  const existing = await listHealerBankAccounts(params.healerUserId);
  const account = existing.accounts.find((entry) => entry.id === params.accountId);

  if (!account) {
    throw new Error('Healer bank account not found.');
  }

  if (account.is_primary) {
    const replacementPrimaryAccountId = params.replacementPrimaryAccountId?.trim() ?? '';
    const alternatives = existing.accounts.filter((entry) => entry.id !== params.accountId);

    if (alternatives.length === 0) {
      throw new Error('Add another bank account before deleting your primary payout account.');
    }

    if (!replacementPrimaryAccountId) {
      throw new Error('Choose a new primary account before deleting this one.');
    }

    if (!alternatives.some((entry) => entry.id === replacementPrimaryAccountId)) {
      throw new Error('Choose a valid replacement primary account.');
    }

    await setPrimaryHealerBankAccount({
      healerUserId: params.healerUserId,
      accountId: replacementPrimaryAccountId,
    });
  }

  const { error } = await withTimeout(
    (async () =>
      supabaseServer
        .from('healer_bank_accounts')
        .delete()
        .eq('healer_user_id', params.healerUserId)
        .eq('id', params.accountId))(),
    8000
  );

  if (error) {
    throw new Error(error.message || 'Failed to delete healer bank account.');
  }
}

async function getEarningsAppointmentsById(
  appointmentIds: string[]
): Promise<Map<string, EarningsAppointmentRow>> {
  const uniqueAppointmentIds = [...new Set(appointmentIds)].filter(Boolean);

  if (uniqueAppointmentIds.length === 0) {
    return new Map();
  }

  const { data, error } = await withTimeout(
    (async () =>
      supabaseServer
        .from('appointments')
        .select('id, healie_user_id, starts_at, ends_at, mode')
        .in('id', uniqueAppointmentIds))(),
    8000
  );

  if (error) {
    throw new Error(error.message || 'Failed to load earnings appointments.');
  }

  return new Map(
    ((data ?? []) as EarningsAppointmentRow[]).map((appointment) => [
      appointment.id,
      appointment,
    ])
  );
}

async function getEarningsProfilesById(userIds: string[]): Promise<Map<string, ProfileRow>> {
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
    throw new Error(error.message || 'Failed to load earnings healie profiles.');
  }

  return new Map(((data ?? []) as ProfileRow[]).map((profile) => [profile.id, profile]));
}

function buildHealerBankAccountRecord(row: HealerBankAccountRow): HealerBankAccountRecord {
  const decryptedAccountNumber = decryptHealerBankAccountNumber(row.account_number_encrypted);

  return {
    id: row.id,
    account_holder_name: row.account_holder_name,
    account_number_masked: maskHealerBankAccountNumber(decryptedAccountNumber),
    account_number_last4: row.account_number_last4,
    ifsc_code: row.ifsc_code,
    bank_name: row.bank_name,
    account_type: row.account_type,
    is_primary: Boolean(row.is_primary),
    updated_at: row.updated_at,
  };
}

function buildHealerBankAccountSummary(row: HealerBankAccountRow): HealerBankAccountSummary {
  return {
    saved: true,
    ...buildHealerBankAccountRecord(row),
  };
}

const HEALER_PAYOUT_BATCH_SELECT = [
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
  'bank_account_number_last4',
  'bank_ifsc_code',
  'bank_name',
  'bank_account_type',
  'transfer_reference',
  'paid_at',
  'cancelled_at',
  'cancellation_reason',
  'created_at',
].join(', ');

function emptyHealerEarningsResponse(window: HealerEarningsWindow): HealerEarningsResponse {
  return {
    ...window,
    currency: DEFAULT_EARNINGS_CURRENCY,
    summary: buildHealerEarningsSummary([]),
    consultations: [],
  };
}

function getHealerEarningsSplitForPayment(
  payment: Pick<
    EarningsPaymentRow,
    'amount_subunits' | 'service_charge_subunits' | 'healer_share_subunits'
  >
) {
  if (
    Number.isInteger(payment.service_charge_subunits) &&
    Number.isInteger(payment.healer_share_subunits)
  ) {
    return {
      service_charge_subunits: Math.max(0, payment.service_charge_subunits ?? 0),
      healer_share_subunits: Math.max(0, payment.healer_share_subunits ?? 0),
    };
  }

  const split = calculateHealerEarningsSplit(payment.amount_subunits);

  return {
    service_charge_subunits: split.service_charge_subunits,
    healer_share_subunits: split.healer_share_subunits,
  };
}

function getTrimmedString(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

function normalizeCurrency(value: string | null | undefined): string {
  return value?.trim().toUpperCase() || DEFAULT_EARNINGS_CURRENCY;
}

function getBankAccountEncryptionKeyBuffer(): Buffer {
  const key = process.env.HEALER_BANK_ACCOUNT_ENCRYPTION_KEY?.trim();

  if (!key) {
    throw new Error('Missing env var: HEALER_BANK_ACCOUNT_ENCRYPTION_KEY');
  }

  return createHash('sha256').update(key).digest();
}

function encodeBase64Url(input: Buffer | string): string {
  return Buffer.from(input).toString('base64url');
}

function decodeBase64Url(input: string): Buffer {
  return Buffer.from(input, 'base64url');
}

function isMissingNamedTableError(
  error: { message?: string | null; details?: string | null } | null | undefined,
  tableName: string
): boolean {
  const combinedMessage = `${error?.message ?? ''} ${error?.details ?? ''}`.toLowerCase();
  return (
    combinedMessage.includes(tableName.toLowerCase()) ||
    combinedMessage.includes('schema cache')
  );
}
