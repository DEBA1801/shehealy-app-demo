import {
  createCipheriv,
  createDecipheriv,
  createHash,
  randomBytes,
} from 'node:crypto';

import { supabaseServer } from '../../../../lib/supabase-server.ts';
import { withTimeout } from '../../../../lib/withTimeout.ts';
import {
  calculateDoctorEarningsSplit,
  DOCTOR_SERVICE_CHARGE_RATE_BPS,
} from '../../../shared/lib/payments/earningsSplit.ts';

export type DoctorEarningsRange = '7d' | '1m' | '3m' | '1y';
export type DoctorPayoutStatus = 'pending_transfer' | 'paid' | 'cancelled';
export type DoctorPayoutListStatus = DoctorPayoutStatus | 'all';

export const DOCTOR_EARNINGS_RANGES: DoctorEarningsRange[] = ['7d', '1m', '3m', '1y'];

const BANK_ACCOUNT_ENCRYPTION_VERSION = 'v1';
const DEFAULT_EARNINGS_CURRENCY = 'INR';

export type DoctorEarningsWindow = {
  range: DoctorEarningsRange;
  from: string;
  to: string;
};

export type DoctorEarningsSummary = {
  gross_earnings_subunits: number;
  service_charge_rate_bps: number;
  service_charge_subunits: number;
  doctor_share_subunits: number;
  captured_consultation_count: number;
  average_consultation_subunits: number;
  currency: string;
};

export type DoctorEarningsConsultation = {
  appointment_id: string;
  patient_name: string;
  starts_at: string;
  ends_at: string | null;
  consultation_mode: string;
  payment_id: string;
  payment_status: 'captured';
  captured_at: string;
  amount_subunits: number;
  service_charge_subunits: number;
  doctor_share_subunits: number;
  currency: string;
};

export type DoctorEarningsResponse = DoctorEarningsWindow & {
  currency: string;
  summary: DoctorEarningsSummary;
  consultations: DoctorEarningsConsultation[];
};

export type DoctorPayoutListItem = {
  id: string;
  status: DoctorPayoutStatus;
  currency: string;
  gross_collected_subunits: number;
  service_charge_subunits: number;
  doctor_payout_subunits: number;
  payment_count: number;
  period_from: string | null;
  period_to: string | null;
  created_at: string;
  paid_at: string | null;
  cancelled_at: string | null;
  cancellation_reason: string | null;
  transfer_reference: string | null;
};

export type DoctorPayoutBankSnapshot =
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

export type DoctorPayoutDetail = DoctorPayoutListItem & {
  bank_account: DoctorPayoutBankSnapshot;
};

export type DoctorPayoutSummary = {
  total_payout_subunits: number;
  paid_payout_count: number;
  pending_payout_count: number;
  cancelled_payout_count: number;
  currency: string;
};

export type DoctorPayoutListResponse = {
  items: DoctorPayoutListItem[];
  summary: DoctorPayoutSummary;
  status: DoctorPayoutListStatus;
  page: number;
  limit: number;
  total: number;
  total_pages: number;
};

export const DOCTOR_PAYOUTS_PAGE_SIZE = 5;

export type DoctorBankAccountInput = {
  account_holder_name?: unknown;
  account_number?: unknown;
  ifsc_code?: unknown;
  bank_name?: unknown;
  account_type?: unknown;
};

export type NormalizedDoctorBankAccountInput = {
  account_holder_name: string;
  account_number: string;
  ifsc_code: string;
  bank_name: string;
  account_type: 'savings' | 'current';
};

export type DoctorBankAccountSummary =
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

export type DoctorBankAccountRecord = {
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

export type DoctorBankAccountsResponse = {
  accounts: DoctorBankAccountRecord[];
  primary_account_id: string | null;
};

type EarningsPaymentRow = {
  id: string;
  appointment_id: string;
  patient_user_id: string;
  status: 'captured';
  amount_subunits: number;
  service_charge_subunits: number | null;
  doctor_share_subunits: number | null;
  currency: string;
  captured_at: string;
};

type EarningsAppointmentRow = {
  id: string;
  patient_user_id: string;
  starts_at: string;
  ends_at: string | null;
  mode: string;
};

type ProfileRow = {
  id: string;
  full_name: string | null;
};

type DoctorBankAccountRow = {
  id: string;
  doctor_user_id: string;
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

type DoctorPayoutBatchRow = {
  id: string;
  doctor_user_id: string;
  period_from: string | null;
  period_to: string | null;
  status: DoctorPayoutStatus;
  currency: string | null;
  gross_collected_subunits: number;
  service_charge_subunits: number;
  doctor_payout_subunits: number;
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

export function normalizeDoctorEarningsRange(
  value: string | null | undefined
): DoctorEarningsRange {
  return DOCTOR_EARNINGS_RANGES.includes(value as DoctorEarningsRange)
    ? (value as DoctorEarningsRange)
    : '7d';
}

export function normalizeDoctorPayoutListStatus(
  value: string | null | undefined
): DoctorPayoutListStatus {
  switch (value) {
    case 'pending_transfer':
    case 'paid':
    case 'cancelled':
      return value;
    default:
      return 'all';
  }
}

export function resolveDoctorEarningsRangeWindow(
  rangeInput: string | null | undefined,
  now = new Date()
): DoctorEarningsWindow {
  const range = normalizeDoctorEarningsRange(rangeInput);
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

export function buildDoctorEarningsSummary(
  rows: Array<
    Pick<
      EarningsPaymentRow,
      'amount_subunits' | 'currency' | 'service_charge_subunits' | 'doctor_share_subunits'
    >
  >
): DoctorEarningsSummary {
  const inrRows = rows.filter((row) => normalizeCurrency(row.currency) === DEFAULT_EARNINGS_CURRENCY);
  const total = inrRows.reduce(
    (sum, row) => sum + Math.max(0, Math.trunc(row.amount_subunits)),
    0
  );
  const serviceChargeTotal = inrRows.reduce(
    (sum, row) => sum + getDoctorEarningsSplitForPayment(row).service_charge_subunits,
    0
  );
  const doctorShareTotal = inrRows.reduce(
    (sum, row) => sum + getDoctorEarningsSplitForPayment(row).doctor_share_subunits,
    0
  );
  const count = inrRows.length;

  return {
    gross_earnings_subunits: total,
    service_charge_rate_bps: DOCTOR_SERVICE_CHARGE_RATE_BPS,
    service_charge_subunits: serviceChargeTotal,
    doctor_share_subunits: doctorShareTotal,
    captured_consultation_count: count,
    average_consultation_subunits: count > 0 ? Math.round(total / count) : 0,
    currency: DEFAULT_EARNINGS_CURRENCY,
  };
}

export function buildDoctorPayoutSummary(
  rows: Array<Pick<DoctorPayoutListItem, 'doctor_payout_subunits' | 'status' | 'currency'>>
): DoctorPayoutSummary {
  const inrRows = rows.filter((row) => normalizeCurrency(row.currency) === DEFAULT_EARNINGS_CURRENCY);

  return inrRows.reduce<DoctorPayoutSummary>(
    (summary, row) => {
      if (row.status === 'paid') {
        summary.paid_payout_count += 1;
      } else if (row.status === 'pending_transfer') {
        summary.pending_payout_count += 1;
      } else if (row.status === 'cancelled') {
        summary.cancelled_payout_count += 1;
      }

      summary.total_payout_subunits += Math.max(0, Math.trunc(row.doctor_payout_subunits));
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

export function mapDoctorPayoutBatchRow(row: DoctorPayoutBatchRow): DoctorPayoutListItem {
  return {
    id: row.id,
    status: row.status,
    currency: normalizeCurrency(row.currency),
    gross_collected_subunits: row.gross_collected_subunits,
    service_charge_subunits: row.service_charge_subunits,
    doctor_payout_subunits: row.doctor_payout_subunits,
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

export function buildDoctorPayoutBankSnapshot(
  row: Pick<
    DoctorPayoutBatchRow,
    | 'bank_account_holder_name'
    | 'bank_account_number_last4'
    | 'bank_ifsc_code'
    | 'bank_name'
    | 'bank_account_type'
  >
): DoctorPayoutBankSnapshot {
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

export function buildDoctorPayoutDetail(row: DoctorPayoutBatchRow): DoctorPayoutDetail {
  return {
    ...mapDoctorPayoutBatchRow(row),
    bank_account: buildDoctorPayoutBankSnapshot(row),
  };
}

export function normalizeDoctorBankAccountInput(
  input: DoctorBankAccountInput
): NormalizedDoctorBankAccountInput {
  const accountHolderName = getTrimmedString(input.account_holder_name);
  const accountNumber = getTrimmedString(input.account_number).replace(/\s+/g, '');
  const ifscCode = getTrimmedString(input.ifsc_code).toUpperCase();
  const bankName = getTrimmedString(input.bank_name);
  const accountType = getTrimmedString(input.account_type).toLowerCase();

  if (!accountHolderName) {
    throw new Error('Account holder name is required.');
  }

  if (!/^\d{9,18}$/.test(accountNumber)) {
    throw new Error('Bank account number must be 9 to 18 digits.');
  }

  if (!/^[A-Z]{4}0[A-Z0-9]{6}$/.test(ifscCode)) {
    throw new Error('IFSC code must use the Indian bank format, such as HDFC0001234.');
  }

  if (!bankName) {
    throw new Error('Bank name is required.');
  }

  if (accountType !== 'savings' && accountType !== 'current') {
    throw new Error('Account type must be savings or current.');
  }

  return {
    account_holder_name: accountHolderName,
    account_number: accountNumber,
    ifsc_code: ifscCode,
    bank_name: bankName,
    account_type: accountType,
  };
}

export function maskDoctorBankAccountNumber(accountNumber: string): string {
  const normalized = accountNumber.replace(/\D/g, '');
  const last4 = normalized.slice(-4);
  return `${'x'.repeat(Math.max(0, normalized.length - 4))}${last4}`;
}

export function encryptDoctorBankAccountNumber(value: string): string {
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

export function decryptDoctorBankAccountNumber(value: string): string {
  const [version, ivValue, tagValue, encryptedValue] = value.split(':');

  if (
    version !== BANK_ACCOUNT_ENCRYPTION_VERSION ||
    !ivValue ||
    !tagValue ||
    !encryptedValue
  ) {
    throw new Error('Stored doctor bank account uses an unsupported format.');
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

export async function getDoctorEarningsData(params: {
  doctorUserId: string;
  range?: string | null;
  now?: Date;
}): Promise<DoctorEarningsResponse> {
  const window = resolveDoctorEarningsRangeWindow(params.range, params.now);
  const { data, error } = await withTimeout(
    (async () =>
      supabaseServer
        .from('appointment_payments')
        .select(
          'id, appointment_id, patient_user_id, status, amount_subunits, service_charge_subunits, doctor_share_subunits, currency, captured_at'
        )
        .eq('doctor_user_id', params.doctorUserId)
        .eq('status', 'captured')
        .eq('currency', DEFAULT_EARNINGS_CURRENCY)
        .gte('captured_at', window.from)
        .lt('captured_at', window.to)
        .order('captured_at', { ascending: false }))(),
    8000
  );

  if (error) {
    if (isMissingNamedTableError(error, 'appointment_payments')) {
      return emptyDoctorEarningsResponse(window);
    }

    throw new Error(error.message || 'Failed to load doctor earnings.');
  }

  const payments = ((data ?? []) as EarningsPaymentRow[]).filter(
    (payment) => payment.captured_at
  );
  const [appointmentsById, profilesById] = await Promise.all([
    getEarningsAppointmentsById(payments.map((payment) => payment.appointment_id)),
    getEarningsProfilesById(payments.map((payment) => payment.patient_user_id)),
  ]);

  const consultations = payments.map<DoctorEarningsConsultation>((payment) => {
    const appointment = appointmentsById.get(payment.appointment_id);
    const patientName =
      profilesById.get(payment.patient_user_id)?.full_name?.trim() || 'SheHealy patient';
    const split = getDoctorEarningsSplitForPayment(payment);

    return {
      appointment_id: payment.appointment_id,
      patient_name: patientName,
      starts_at: appointment?.starts_at ?? payment.captured_at,
      ends_at: appointment?.ends_at ?? null,
      consultation_mode: appointment?.mode ?? 'consultation',
      payment_id: payment.id,
      payment_status: 'captured',
      captured_at: payment.captured_at,
      amount_subunits: payment.amount_subunits,
      service_charge_subunits: split.service_charge_subunits,
      doctor_share_subunits: split.doctor_share_subunits,
      currency: normalizeCurrency(payment.currency),
    };
  });

  return {
    ...window,
    currency: DEFAULT_EARNINGS_CURRENCY,
    summary: buildDoctorEarningsSummary(payments),
    consultations,
  };
}

export async function getDoctorBankAccount(
  doctorUserId: string
): Promise<DoctorBankAccountSummary> {
  const { data, error } = await withTimeout(
    (async () =>
      supabaseServer
        .from('doctor_bank_accounts')
        .select(
          'id, doctor_user_id, account_holder_name, account_number_encrypted, account_number_last4, ifsc_code, bank_name, account_type, is_primary, created_at, updated_at'
        )
        .eq('doctor_user_id', doctorUserId)
        .eq('is_primary', true)
        .maybeSingle<DoctorBankAccountRow>())(),
    8000
  );

  if (error) {
    if (isMissingNamedTableError(error, 'doctor_bank_accounts')) {
      return { saved: false };
    }

    throw new Error(error.message || 'Failed to load doctor bank account.');
  }

  return data ? buildDoctorBankAccountSummary(data) : { saved: false };
}

export async function listDoctorBankAccounts(
  doctorUserId: string
): Promise<DoctorBankAccountsResponse> {
  const { data, error } = await withTimeout(
    (async () =>
      supabaseServer
        .from('doctor_bank_accounts')
        .select(
          'id, doctor_user_id, account_holder_name, account_number_encrypted, account_number_last4, ifsc_code, bank_name, account_type, is_primary, created_at, updated_at'
        )
        .eq('doctor_user_id', doctorUserId)
        .order('is_primary', { ascending: false })
        .order('updated_at', { ascending: false }))(),
    8000
  );

  if (error) {
    if (isMissingNamedTableError(error, 'doctor_bank_accounts')) {
      return {
        accounts: [],
        primary_account_id: null,
      };
    }

    throw new Error(error.message || 'Failed to load doctor bank accounts.');
  }

  const accounts = ((data ?? []) as DoctorBankAccountRow[]).map(buildDoctorBankAccountRecord);

  return {
    accounts,
    primary_account_id: accounts.find((account) => account.is_primary)?.id ?? null,
  };
}

export async function listDoctorPayouts(params: {
  doctorUserId: string;
  status?: string | null;
  page?: number | null;
  limit?: number | null;
}): Promise<DoctorPayoutListResponse> {
  const status = normalizeDoctorPayoutListStatus(params.status);
  const page =
    typeof params.page === 'number' && Number.isFinite(params.page) && params.page > 0
      ? Math.floor(params.page)
      : 1;
  const limit =
    typeof params.limit === 'number' && Number.isFinite(params.limit) && params.limit > 0
      ? Math.floor(params.limit)
      : DOCTOR_PAYOUTS_PAGE_SIZE;
  const fromIndex = (page - 1) * limit;
  const toIndex = fromIndex + limit - 1;
  let query = supabaseServer
    .from('doctor_payout_batches')
    .select(DOCTOR_PAYOUT_BATCH_SELECT, { count: 'exact' })
    .eq('doctor_user_id', params.doctorUserId)
    .order('created_at', { ascending: false })
    .range(fromIndex, toIndex);

  if (status !== 'all') {
    query = query.eq('status', status);
  }

  const { data, error, count } = await withTimeout((async () => query)(), 8000);

  if (error) {
    if (isMissingNamedTableError(error, 'doctor_payout_batches')) {
      return {
        items: [],
        summary: buildDoctorPayoutSummary([]),
        status,
        page: 1,
        limit,
        total: 0,
        total_pages: 1,
      };
    }

    throw new Error(error.message || 'Failed to load doctor payouts.');
  }

  const items = ((data ?? []) as unknown as DoctorPayoutBatchRow[]).map(
    mapDoctorPayoutBatchRow
  );

  return {
    items,
    summary: buildDoctorPayoutSummary(items),
    status,
    page,
    limit,
    total: count ?? items.length,
    total_pages: Math.max(1, Math.ceil((count ?? items.length) / limit)),
  };
}

export async function getDoctorPayoutDetail(params: {
  doctorUserId: string;
  payoutId: string;
}): Promise<DoctorPayoutDetail | null> {
  const { data, error } = await withTimeout(
    (async () =>
      supabaseServer
        .from('doctor_payout_batches')
        .select(DOCTOR_PAYOUT_BATCH_SELECT)
        .eq('doctor_user_id', params.doctorUserId)
        .eq('id', params.payoutId)
        .maybeSingle<DoctorPayoutBatchRow>())(),
    8000
  );

  if (error) {
    if (isMissingNamedTableError(error, 'doctor_payout_batches')) {
      return null;
    }

    throw new Error(error.message || 'Failed to load doctor payout.');
  }

  return data ? buildDoctorPayoutDetail(data) : null;
}

export async function saveDoctorBankAccount(params: {
  doctorUserId: string;
  input: DoctorBankAccountInput;
}): Promise<DoctorBankAccountSummary> {
  const existingAccounts = await listDoctorBankAccounts(params.doctorUserId);
  const created = await createDoctorBankAccount({
    doctorUserId: params.doctorUserId,
    input: params.input,
    makePrimary: existingAccounts.accounts.length === 0,
  });

  return buildDoctorBankAccountSummary({
    id: created.id,
    doctor_user_id: params.doctorUserId,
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

export async function createDoctorBankAccount(params: {
  doctorUserId: string;
  input: DoctorBankAccountInput;
  makePrimary?: boolean;
}): Promise<DoctorBankAccountRow> {
  const normalized = normalizeDoctorBankAccountInput(params.input);
  const encryptedAccountNumber = encryptDoctorBankAccountNumber(normalized.account_number);
  const last4 = normalized.account_number.slice(-4);
  const nowIso = new Date().toISOString();

  const { data, error } = await withTimeout(
    (async () =>
      supabaseServer
        .from('doctor_bank_accounts')
        .insert({
          doctor_user_id: params.doctorUserId,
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
          'id, doctor_user_id, account_holder_name, account_number_encrypted, account_number_last4, ifsc_code, bank_name, account_type, is_primary, created_at, updated_at'
        )
        .single<DoctorBankAccountRow>())(),
    8000
  );

  if (error) {
    throw new Error(error.message || 'Failed to save doctor bank account.');
  }

  return data;
}

export async function updateDoctorBankAccount(params: {
  doctorUserId: string;
  accountId: string;
  input: DoctorBankAccountInput;
}): Promise<DoctorBankAccountRow> {
  const normalized = normalizeDoctorBankAccountInput(params.input);
  const encryptedAccountNumber = encryptDoctorBankAccountNumber(normalized.account_number);
  const last4 = normalized.account_number.slice(-4);
  const nowIso = new Date().toISOString();

  const { data, error } = await withTimeout(
    (async () =>
      supabaseServer
        .from('doctor_bank_accounts')
        .update({
          account_holder_name: normalized.account_holder_name,
          account_number_encrypted: encryptedAccountNumber,
          account_number_last4: last4,
          ifsc_code: normalized.ifsc_code,
          bank_name: normalized.bank_name,
          account_type: normalized.account_type,
          updated_at: nowIso,
        })
        .eq('doctor_user_id', params.doctorUserId)
        .eq('id', params.accountId)
        .select(
          'id, doctor_user_id, account_holder_name, account_number_encrypted, account_number_last4, ifsc_code, bank_name, account_type, is_primary, created_at, updated_at'
        )
        .single<DoctorBankAccountRow>())(),
    8000
  );

  if (error) {
    throw new Error(error.message || 'Failed to update doctor bank account.');
  }

  return data;
}

export async function setPrimaryDoctorBankAccount(params: {
  doctorUserId: string;
  accountId: string;
}): Promise<void> {
  const existing = await listDoctorBankAccounts(params.doctorUserId);
  if (!existing.accounts.some((account) => account.id === params.accountId)) {
    throw new Error('Doctor bank account not found.');
  }

  const unsetResult = await withTimeout(
    (async () =>
      supabaseServer
        .from('doctor_bank_accounts')
        .update({ is_primary: false })
        .eq('doctor_user_id', params.doctorUserId)
        .eq('is_primary', true))(),
    8000
  );

  if (unsetResult.error) {
    throw new Error(unsetResult.error.message || 'Failed to update primary bank account.');
  }

  const setResult = await withTimeout(
    (async () =>
      supabaseServer
        .from('doctor_bank_accounts')
        .update({ is_primary: true })
        .eq('doctor_user_id', params.doctorUserId)
        .eq('id', params.accountId))(),
    8000
  );

  if (setResult.error) {
    throw new Error(setResult.error.message || 'Failed to update primary bank account.');
  }
}

export async function deleteDoctorBankAccount(params: {
  doctorUserId: string;
  accountId: string;
  replacementPrimaryAccountId?: string | null;
}): Promise<void> {
  const existing = await listDoctorBankAccounts(params.doctorUserId);
  const account = existing.accounts.find((entry) => entry.id === params.accountId);

  if (!account) {
    throw new Error('Doctor bank account not found.');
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

    await setPrimaryDoctorBankAccount({
      doctorUserId: params.doctorUserId,
      accountId: replacementPrimaryAccountId,
    });
  }

  const { error } = await withTimeout(
    (async () =>
      supabaseServer
        .from('doctor_bank_accounts')
        .delete()
        .eq('doctor_user_id', params.doctorUserId)
        .eq('id', params.accountId))(),
    8000
  );

  if (error) {
    throw new Error(error.message || 'Failed to delete doctor bank account.');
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
        .select('id, patient_user_id, starts_at, ends_at, mode')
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
    throw new Error(error.message || 'Failed to load earnings patient profiles.');
  }

  return new Map(((data ?? []) as ProfileRow[]).map((profile) => [profile.id, profile]));
}

function buildDoctorBankAccountRecord(row: DoctorBankAccountRow): DoctorBankAccountRecord {
  const decryptedAccountNumber = decryptDoctorBankAccountNumber(row.account_number_encrypted);

  return {
    id: row.id,
    account_holder_name: row.account_holder_name,
    account_number_masked: maskDoctorBankAccountNumber(decryptedAccountNumber),
    account_number_last4: row.account_number_last4,
    ifsc_code: row.ifsc_code,
    bank_name: row.bank_name,
    account_type: row.account_type,
    is_primary: Boolean(row.is_primary),
    updated_at: row.updated_at,
  };
}

function buildDoctorBankAccountSummary(row: DoctorBankAccountRow): DoctorBankAccountSummary {
  return {
    saved: true,
    ...buildDoctorBankAccountRecord(row),
  };
}

const DOCTOR_PAYOUT_BATCH_SELECT = [
  'id',
  'doctor_user_id',
  'period_from',
  'period_to',
  'status',
  'currency',
  'gross_collected_subunits',
  'service_charge_subunits',
  'doctor_payout_subunits',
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

function emptyDoctorEarningsResponse(window: DoctorEarningsWindow): DoctorEarningsResponse {
  return {
    ...window,
    currency: DEFAULT_EARNINGS_CURRENCY,
    summary: buildDoctorEarningsSummary([]),
    consultations: [],
  };
}

function getDoctorEarningsSplitForPayment(
  payment: Pick<
    EarningsPaymentRow,
    'amount_subunits' | 'service_charge_subunits' | 'doctor_share_subunits'
  >
) {
  if (
    Number.isInteger(payment.service_charge_subunits) &&
    Number.isInteger(payment.doctor_share_subunits)
  ) {
    return {
      service_charge_subunits: Math.max(0, payment.service_charge_subunits ?? 0),
      doctor_share_subunits: Math.max(0, payment.doctor_share_subunits ?? 0),
    };
  }

  const split = calculateDoctorEarningsSplit(payment.amount_subunits);

  return {
    service_charge_subunits: split.service_charge_subunits,
    doctor_share_subunits: split.doctor_share_subunits,
  };
}

function getTrimmedString(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

function normalizeCurrency(value: string | null | undefined): string {
  return value?.trim().toUpperCase() || DEFAULT_EARNINGS_CURRENCY;
}

function getBankAccountEncryptionKeyBuffer(): Buffer {
  const key = process.env.DOCTOR_BANK_ACCOUNT_ENCRYPTION_KEY?.trim();

  if (!key) {
    throw new Error('Missing env var: DOCTOR_BANK_ACCOUNT_ENCRYPTION_KEY');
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
