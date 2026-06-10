import {
  RazorpayApiError,
  createRazorpayRefund,
  fetchRazorpayPayment,
  fetchRazorpayPaymentRefunds,
  type RazorpayPayment,
  type RazorpayRefund,
} from "./razorpay.ts";
import type {
  AdminAppointmentRefundRecord,
  AdminAppointmentRefundStatus,
} from "@/src/features/admin/lib/adminAppointments";

export const RAZORPAY_MIN_REFUND_AMOUNT_SUBUNITS = 100;

const REFUND_BALANCE_STATUSES: AdminAppointmentRefundStatus[] = [
  "pending",
  "initiated",
  "completed",
];

async function getServerDeps() {
  const [{ supabaseServer }, { withTimeout }] = await Promise.all([
    import("../../../../lib/supabase-server.ts"),
    import("../../../../lib/withTimeout.ts"),
  ]);

  return { supabaseServer, withTimeout };
}

type RefundBalanceRecord = {
  refund_status: AdminAppointmentRefundStatus;
  amount_subunits: number | null;
};

type PaymentRecord = {
  id: string;
  appointment_id: string;
  healie_user_id: string;
  healer_user_id: string;
  status: string;
  amount_subunits: number;
  currency: string;
  razorpay_order_id: string;
  razorpay_payment_id: string | null;
};

type AppointmentLookup = {
  id: string;
  healie_user_id: string;
  doctor_user_id: string;
  starts_at: string;
  mode: string;
};

type CancellationRequestLookup = {
  id: string;
};

type RefundRecordRow = AdminAppointmentRefundRecord & {
  processed_by_admin_user_id?: string | null;
  provider_payload?: Record<string, unknown> | null;
};

type RazorpayRefundFailureContext = {
  providerPaymentId: string;
  requestAmountSubunits: number;
  providerRequestAmountSubunits: number | null;
  idempotencyKey: string;
  providerPayment: RazorpayPayment | null;
  providerRefunds: RazorpayRefund[];
  providerRemainingAmountSubunits: number | null;
};

export type NormalizedAdminRefundRequest = {
  refundMode: "full" | "partial";
  amountSubunits: number;
  reason: string;
  idempotencyKey: string;
};

export type AppointmentRefundEmailStatus = {
  queued: boolean;
  dispatched: boolean;
  notificationId: string | null;
  error: string | null;
};

export type AppointmentRefundResult = {
  refund: AdminAppointmentRefundRecord;
  refundEmail: AppointmentRefundEmailStatus;
  payment: PaymentRecord;
  providerRefund: RazorpayRefund | null;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value && typeof value === "object" && !Array.isArray(value));
}

function getErrorText(error: unknown): string {
  if (!isRecord(error)) {
    return error instanceof Error ? error.message : "";
  }

  return [
    typeof error.message === "string" ? error.message : "",
    typeof error.details === "string" ? error.details : "",
    typeof error.hint === "string" ? error.hint : "",
    typeof error.code === "string" ? error.code : "",
  ]
    .join(" ")
    .toLowerCase();
}

function isDuplicateKeyError(error: unknown): boolean {
  const message = getErrorText(error);
  return message.includes("23505") || message.includes("duplicate key");
}

function isRefundProviderSchemaMissingError(error: unknown): boolean {
  const message = getErrorText(error);
  return (
    message.includes("appointment_refund_records") &&
    (message.includes("idempotency_key") ||
      message.includes("provider_payment_id") ||
      message.includes("provider_status") ||
      message.includes("speed_requested") ||
      message.includes("speed_processed"))
  );
}

function isRefundRequestRequiredError(error: unknown): boolean {
  const message = getErrorText(error);
  return (
    message.includes("request_id") &&
    (message.includes("null value") ||
      message.includes("not-null") ||
      message.includes("not null"))
  );
}

function getSafeErrorMessage(error: unknown): string {
  return error instanceof Error ? error.message : "Unknown refund error.";
}

export function formatAppointmentRefundStageError(
  stage: string,
  error: unknown,
): string {
  return `Refund failed while ${stage}: ${getSafeErrorMessage(error)}`;
}

async function withRefundStage<T>(
  stage: string,
  action: () => Promise<T>,
): Promise<T> {
  try {
    return await action();
  } catch (error) {
    const message = getSafeErrorMessage(error);

    if (message.startsWith("Refund failed while ")) {
      throw error;
    }

    throw new Error(formatAppointmentRefundStageError(stage, error));
  }
}

function getRefundSchemaMigrationMessage(): string {
  return "Refund setup is not fully updated yet. Please apply supabase/migrations/20260428130000_upgrade_appointment_refund_records_for_provider_refunds.sql before creating provider refunds.";
}

function normalizeCurrency(currency: string | null | undefined): string {
  return currency?.trim().toUpperCase() || "INR";
}

function normalizeReason(reason: string): string {
  const normalizedReason = reason.trim();

  if (!normalizedReason) {
    throw new Error("A refund reason is required.");
  }

  return normalizedReason;
}

function normalizeIdempotencyKey(idempotencyKey: string): string {
  const normalizedKey = idempotencyKey.trim();

  if (!/^[A-Za-z0-9_-]{10,}$/.test(normalizedKey)) {
    throw new Error(
      "idempotency_key must be at least 10 characters and use only letters, numbers, hyphens, or underscores.",
    );
  }

  return normalizedKey;
}

export function normalizeRazorpayRefundPaymentId(
  paymentId: string | null | undefined,
): string {
  const normalizedPaymentId = paymentId?.trim() ?? "";

  if (!normalizedPaymentId) {
    throw new Error(
      "This captured payment does not have a Razorpay payment ID.",
    );
  }

  if (!/^pay_[A-Za-z0-9]+$/.test(normalizedPaymentId)) {
    throw new Error(
      "Stored Razorpay payment ID must start with pay_. Check the appointment payment record before refunding.",
    );
  }

  return normalizedPaymentId;
}

export function assertRazorpayPaymentEligibleForRefund(params: {
  storedPaymentId: string;
  storedOrderId: string;
  providerPayment: RazorpayPayment;
  refundAmountSubunits: number;
}): void {
  if (
    params.providerPayment.id &&
    params.providerPayment.id !== params.storedPaymentId
  ) {
    throw new Error(
      "Razorpay returned a different payment ID than the appointment record.",
    );
  }

  if (
    params.providerPayment.order_id &&
    params.providerPayment.order_id !== params.storedOrderId
  ) {
    throw new Error(
      "Stored Razorpay payment ID does not belong to this appointment's Razorpay order.",
    );
  }

  if (
    params.providerPayment.status &&
    params.providerPayment.status !== "captured"
  ) {
    throw new Error(
      `Razorpay payment ${params.storedPaymentId} is not captured yet (current status: ${params.providerPayment.status}).`,
    );
  }

  if (
    Number.isInteger(params.providerPayment.amount) &&
    params.refundAmountSubunits > (params.providerPayment.amount ?? 0)
  ) {
    throw new Error(
      "Refund amount is greater than the amount captured by Razorpay for this payment.",
    );
  }
}

export function calculateRazorpayRemainingRefundableAmountSubunits(params: {
  providerPayment: RazorpayPayment;
  providerRefunds: RazorpayRefund[];
}): number {
  const capturedAmount = Number.isInteger(params.providerPayment.amount)
    ? Math.max(0, params.providerPayment.amount ?? 0)
    : 0;
  const refundedAmount = params.providerRefunds.reduce((total, refund) => {
    if (refund.status === "failed") {
      return total;
    }

    return total + Math.max(0, refund.amount);
  }, 0);

  return Math.max(0, capturedAmount - refundedAmount);
}

export function resolveRazorpayRefundAmountSubunits(params: {
  refundMode: "full" | "partial";
  requestedAmountSubunits: number;
  providerRemainingAmountSubunits: number;
}): number {
  if (params.providerRemainingAmountSubunits <= 0) {
    throw new Error("Razorpay shows this payment is already fully refunded.");
  }

  if (
    params.providerRemainingAmountSubunits < RAZORPAY_MIN_REFUND_AMOUNT_SUBUNITS
  ) {
    throw new Error(
      `Razorpay's remaining refundable balance is below the minimum refund amount of ${RAZORPAY_MIN_REFUND_AMOUNT_SUBUNITS} subunits.`,
    );
  }

  if (
    params.requestedAmountSubunits <= params.providerRemainingAmountSubunits
  ) {
    return params.requestedAmountSubunits;
  }

  if (params.refundMode === "full") {
    return params.providerRemainingAmountSubunits;
  }

  throw new Error(
    `Razorpay has only ${params.providerRemainingAmountSubunits} subunits remaining for this payment.`,
  );
}

function getActiveProviderRefundedAmountSubunits(
  providerRefunds: RazorpayRefund[],
): number {
  return providerRefunds.reduce((total, refund) => {
    if (refund.status === "failed") {
      return total;
    }

    return total + Math.max(0, refund.amount);
  }, 0);
}

function formatSubunitDiagnostic(
  amountSubunits: number | null | undefined,
  currency: string | null | undefined,
): string {
  if (typeof amountSubunits !== "number" || !Number.isFinite(amountSubunits)) {
    return "unknown subunits";
  }

  const majorAmount = amountSubunits / 100;
  const normalizedCurrency = normalizeCurrency(currency);
  const formattedAmount = new Intl.NumberFormat("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(majorAmount);

  return `${amountSubunits} subunits (${normalizedCurrency} ${formattedAmount})`;
}

function formatRazorpayAmountParameterDiagnostic(
  amountSubunits: number | null,
  currency: string | null | undefined,
): string {
  return amountSubunits === null
    ? "amount parameter omitted"
    : `amount parameter ${formatSubunitDiagnostic(amountSubunits, currency)}`;
}

function formatRazorpayPaymentMethodDiagnostic(
  providerPayment: RazorpayPayment,
): string {
  const method = providerPayment.method?.trim();

  if (!method) {
    return "method unknown";
  }

  const details: string[] = [];

  if (providerPayment.card) {
    const cardParts = [
      providerPayment.card.network,
      providerPayment.card.type,
    ].filter((part): part is string => Boolean(part?.trim()));
    const cardDescription = cardParts.join(" ");

    if (providerPayment.card.issuer?.trim()) {
      details.push(
        cardDescription
          ? `${cardDescription}, issuer ${providerPayment.card.issuer.trim()}`
          : `issuer ${providerPayment.card.issuer.trim()}`,
      );
    } else if (cardDescription) {
      details.push(cardDescription);
    }
  }

  if (providerPayment.bank?.trim()) {
    details.push(`bank ${providerPayment.bank.trim()}`);
  }

  if (providerPayment.wallet?.trim()) {
    details.push(`wallet ${providerPayment.wallet.trim()}`);
  }

  if (providerPayment.vpa?.trim()) {
    details.push("vpa present");
  }

  return details.length > 0
    ? `method ${method} (${details.join(", ")})`
    : `method ${method}`;
}

function getRazorpayProviderErrorPayload(error: unknown): unknown {
  if (!(error instanceof RazorpayApiError) || !isRecord(error.payload)) {
    return null;
  }

  return isRecord(error.payload.error) ? error.payload.error : null;
}

export function buildRazorpayRefundFailurePayload(params: {
  error: unknown;
  context: RazorpayRefundFailureContext | null;
}): Record<string, unknown> {
  const providerError = getRazorpayProviderErrorPayload(params.error);
  const providerErrorStatus =
    params.error instanceof RazorpayApiError ? params.error.status : null;
  const context = params.context;

  return {
    error: getSafeErrorMessage(params.error),
    provider_error_status: providerErrorStatus,
    provider_error: providerError,
    request: context
      ? {
          provider_payment_id: context.providerPaymentId,
          amount_subunits: context.requestAmountSubunits,
          provider_amount_parameter_subunits:
            context.providerRequestAmountSubunits,
          idempotency_key: context.idempotencyKey,
        }
      : null,
    provider_payment: context?.providerPayment
      ? {
          id: context.providerPayment.id ?? null,
          order_id: context.providerPayment.order_id ?? null,
          status: context.providerPayment.status ?? null,
          amount_subunits: context.providerPayment.amount ?? null,
          method: context.providerPayment.method ?? null,
          bank: context.providerPayment.bank ?? null,
          wallet: context.providerPayment.wallet ?? null,
          vpa_present: Boolean(context.providerPayment.vpa),
          card: context.providerPayment.card
            ? {
                network: context.providerPayment.card.network ?? null,
                type: context.providerPayment.card.type ?? null,
                issuer: context.providerPayment.card.issuer ?? null,
              }
            : null,
        }
      : null,
    provider_refunds: context
      ? {
          count: context.providerRefunds.length,
          active_refunded_amount_subunits:
            getActiveProviderRefundedAmountSubunits(context.providerRefunds),
          remaining_amount_subunits: context.providerRemainingAmountSubunits,
          items: context.providerRefunds.slice(0, 20).map((refund) => ({
            id: refund.id,
            amount_subunits: refund.amount,
            status: refund.status,
          })),
        }
      : null,
  };
}

export function formatRazorpayRefundFailureMessage(params: {
  error: unknown;
  context: RazorpayRefundFailureContext | null;
}): string {
  const baseMessage = getSafeErrorMessage(params.error);

  if (!params.context?.providerPayment) {
    return baseMessage;
  }

  const providerPayment = params.context.providerPayment;
  const activeProviderRefundedAmount = getActiveProviderRefundedAmountSubunits(
    params.context.providerRefunds,
  );
  const currency = providerPayment.currency;

  return `${baseMessage}. Razorpay preflight: payment ${params.context.providerPaymentId}, status ${
    providerPayment.status ?? "unknown"
  }, ${formatRazorpayPaymentMethodDiagnostic(
    providerPayment,
  )}, captured ${formatSubunitDiagnostic(
    providerPayment.amount,
    currency,
  )}, active provider refunds ${formatSubunitDiagnostic(
    activeProviderRefundedAmount,
    currency,
  )}, remaining ${formatSubunitDiagnostic(
    params.context.providerRemainingAmountSubunits,
    currency,
  )}, requested ${formatSubunitDiagnostic(
    params.context.requestAmountSubunits,
    currency,
  )}, ${formatRazorpayAmountParameterDiagnostic(
    params.context.providerRequestAmountSubunits,
    currency,
  )}.`;
}

function mapRefundRecord(row: RefundRecordRow): AdminAppointmentRefundRecord {
  return {
    id: row.id,
    request_id: row.request_id ?? null,
    appointment_id: row.appointment_id,
    payment_id: row.payment_id ?? null,
    refund_status: row.refund_status,
    amount_subunits: row.amount_subunits ?? null,
    currency: row.currency,
    provider: row.provider,
    provider_payment_id: row.provider_payment_id ?? null,
    provider_status: row.provider_status ?? null,
    provider_refund_id: row.provider_refund_id ?? null,
    idempotency_key: row.idempotency_key,
    speed_requested: row.speed_requested ?? null,
    speed_processed: row.speed_processed ?? null,
    admin_notes: row.admin_notes ?? null,
    processed_at: row.processed_at ?? null,
    created_at: row.created_at,
    updated_at: row.updated_at,
  };
}

function toProviderPayload(value: unknown): Record<string, unknown> {
  return isRecord(value) ? value : { value };
}

export function calculateRefundableAmountSubunits(params: {
  capturedAmountSubunits: number;
  refunds: RefundBalanceRecord[];
}): number {
  const activeRefundedAmount = params.refunds.reduce((total, refund) => {
    if (!REFUND_BALANCE_STATUSES.includes(refund.refund_status)) {
      return total;
    }

    return total + Math.max(0, refund.amount_subunits ?? 0);
  }, 0);

  return Math.max(0, params.capturedAmountSubunits - activeRefundedAmount);
}

export function normalizeAdminRefundRequest(params: {
  refundMode: unknown;
  capturedAmountSubunits: number;
  refundedAmountSubunits: number;
  amountSubunits: unknown;
  reason: string;
  idempotencyKey: string;
}): NormalizedAdminRefundRequest {
  if (params.refundMode !== "full" && params.refundMode !== "partial") {
    throw new Error("refund_mode must be either full or partial.");
  }

  const reason = normalizeReason(params.reason);
  const idempotencyKey = normalizeIdempotencyKey(params.idempotencyKey);
  const remainingAmount = Math.max(
    0,
    params.capturedAmountSubunits - params.refundedAmountSubunits,
  );

  if (remainingAmount <= 0) {
    throw new Error(
      "There is no remaining refundable balance for this payment.",
    );
  }

  if (params.refundMode === "full") {
    return {
      refundMode: "full",
      amountSubunits: remainingAmount,
      reason,
      idempotencyKey,
    };
  }

  if (
    typeof params.amountSubunits !== "number" ||
    !Number.isInteger(params.amountSubunits)
  ) {
    throw new Error("amount_subunits is required for a partial refund.");
  }

  if (params.amountSubunits < RAZORPAY_MIN_REFUND_AMOUNT_SUBUNITS) {
    throw new Error(
      `The minimum refund amount is ${RAZORPAY_MIN_REFUND_AMOUNT_SUBUNITS} subunits.`,
    );
  }

  if (params.amountSubunits > remainingAmount) {
    throw new Error(
      "The partial refund is greater than the remaining refundable balance.",
    );
  }

  return {
    refundMode: "partial",
    amountSubunits: params.amountSubunits,
    reason,
    idempotencyKey,
  };
}

export function mapRazorpayRefundStatusToAppointmentRefundStatus(
  status: string | null | undefined,
): AdminAppointmentRefundStatus {
  switch (status) {
    case "processed":
      return "completed";
    case "failed":
      return "failed";
    case "pending":
    default:
      return "initiated";
  }
}

async function getLatestPaymentByAppointment(
  appointmentId: string,
): Promise<PaymentRecord | null> {
  const { supabaseServer, withTimeout } = await getServerDeps();
  const { data, error } = await withTimeout(
    (async () =>
      supabaseServer
        .from("appointment_payments")
        .select(
          "id, appointment_id, healie_user_id, healer_user_id, status, amount_subunits, currency, razorpay_order_id, razorpay_payment_id",
        )
        .eq("appointment_id", appointmentId)
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle<PaymentRecord>())(),
    8000,
  );

  if (error) {
    throw new Error(error.message || "Failed to load appointment payment.");
  }

  return data ?? null;
}

async function getAppointmentLookup(
  appointmentId: string,
): Promise<AppointmentLookup | null> {
  const { supabaseServer, withTimeout } = await getServerDeps();
  const { data, error } = await withTimeout(
    (async () =>
      supabaseServer
        .from("appointments")
        .select("id, healie_user_id, doctor_user_id:healer_user_id, starts_at, mode")
        .eq("id", appointmentId)
        .maybeSingle<AppointmentLookup>())(),
    8000,
  );

  if (error) {
    throw new Error(
      error.message || "Failed to load appointment refund context.",
    );
  }

  return data ?? null;
}

async function getLatestCancellationRequestIdForAppointment(
  appointmentId: string,
): Promise<string | null> {
  const { supabaseServer, withTimeout } = await getServerDeps();
  const { data, error } = await withTimeout(
    (async () =>
      supabaseServer
        .from("appointment_cancellation_requests")
        .select("id")
        .eq("appointment_id", appointmentId)
        .order("requested_at", { ascending: false })
        .limit(1)
        .maybeSingle<CancellationRequestLookup>())(),
    8000,
  );

  if (error) {
    throw new Error(
      error.message || "Failed to load the cancellation request.",
    );
  }

  return data?.id ?? null;
}

async function selectRefundsByAppointment(
  appointmentId: string,
): Promise<AdminAppointmentRefundRecord[]> {
  const { supabaseServer, withTimeout } = await getServerDeps();
  const { data, error } = await withTimeout(
    (async () =>
      supabaseServer
        .from("appointment_refund_records")
        .select(
          "id, request_id, appointment_id, payment_id, refund_status, amount_subunits, currency, provider, provider_payment_id, provider_status, provider_refund_id, idempotency_key, speed_requested, speed_processed, admin_notes, processed_at, created_at, updated_at",
        )
        .eq("appointment_id", appointmentId)
        .order("created_at", { ascending: false }))(),
    8000,
  );

  if (error) {
    if (isRefundProviderSchemaMissingError(error)) {
      throw new Error(getRefundSchemaMigrationMessage());
    }

    throw new Error(
      error.message || "Failed to load appointment refund records.",
    );
  }

  return ((data ?? []) as RefundRecordRow[]).map(mapRefundRecord);
}

async function selectRefundByIdempotencyKey(
  idempotencyKey: string,
): Promise<AdminAppointmentRefundRecord | null> {
  const { supabaseServer, withTimeout } = await getServerDeps();
  const { data, error } = await withTimeout(
    (async () =>
      supabaseServer
        .from("appointment_refund_records")
        .select(
          "id, request_id, appointment_id, payment_id, refund_status, amount_subunits, currency, provider, provider_payment_id, provider_status, provider_refund_id, idempotency_key, speed_requested, speed_processed, admin_notes, processed_at, created_at, updated_at",
        )
        .eq("idempotency_key", idempotencyKey)
        .maybeSingle<RefundRecordRow>())(),
    8000,
  );

  if (error) {
    if (isRefundProviderSchemaMissingError(error)) {
      throw new Error(getRefundSchemaMigrationMessage());
    }

    throw new Error(
      error.message || "Failed to load the existing refund request.",
    );
  }

  return data ? mapRefundRecord(data) : null;
}

async function selectRefundByProviderRefundId(
  providerRefundId: string,
): Promise<AdminAppointmentRefundRecord | null> {
  const { supabaseServer, withTimeout } = await getServerDeps();
  const { data, error } = await withTimeout(
    (async () =>
      supabaseServer
        .from("appointment_refund_records")
        .select(
          "id, request_id, appointment_id, payment_id, refund_status, amount_subunits, currency, provider, provider_payment_id, provider_status, provider_refund_id, idempotency_key, speed_requested, speed_processed, admin_notes, processed_at, created_at, updated_at",
        )
        .eq("provider", "razorpay")
        .eq("provider_refund_id", providerRefundId)
        .maybeSingle<RefundRecordRow>())(),
    8000,
  );

  if (error) {
    throw new Error(
      error.message || "Failed to match the Razorpay refund record.",
    );
  }

  return data ? mapRefundRecord(data) : null;
}

async function insertPendingRefundRecord(params: {
  appointmentId: string;
  payment: PaymentRecord;
  adminUserId: string;
  amountSubunits: number;
  reason: string;
  idempotencyKey: string;
  requestId: string | null;
}): Promise<AdminAppointmentRefundRecord> {
  const { supabaseServer, withTimeout } = await getServerDeps();
  const nowIso = new Date().toISOString();
  const { data, error } = await withTimeout(
    (async () =>
      supabaseServer
        .from("appointment_refund_records")
        .insert({
          request_id: params.requestId,
          appointment_id: params.appointmentId,
          payment_id: params.payment.id,
          refund_status: "pending",
          amount_subunits: params.amountSubunits,
          currency: normalizeCurrency(params.payment.currency),
          provider: "razorpay",
          provider_payment_id: params.payment.razorpay_payment_id,
          idempotency_key: params.idempotencyKey,
          admin_notes: params.reason,
          processed_by_admin_user_id: params.adminUserId,
          processed_at: nowIso,
        })
        .select(
          "id, request_id, appointment_id, payment_id, refund_status, amount_subunits, currency, provider, provider_payment_id, provider_status, provider_refund_id, idempotency_key, speed_requested, speed_processed, admin_notes, processed_at, created_at, updated_at",
        )
        .single<RefundRecordRow>())(),
    8000,
  );

  if (error) {
    if (isDuplicateKeyError(error)) {
      const existing = await selectRefundByIdempotencyKey(
        params.idempotencyKey,
      );

      if (existing) {
        return existing;
      }
    }

    if (
      isRefundProviderSchemaMissingError(error) ||
      isRefundRequestRequiredError(error)
    ) {
      throw new Error(getRefundSchemaMigrationMessage());
    }

    throw new Error(error.message || "Failed to create the refund request.");
  }

  return mapRefundRecord(data);
}

async function updateRefundRecordFromProvider(params: {
  refundRecordId: string;
  providerRefund: RazorpayRefund;
}): Promise<AdminAppointmentRefundRecord> {
  const { supabaseServer, withTimeout } = await getServerDeps();
  const status = mapRazorpayRefundStatusToAppointmentRefundStatus(
    params.providerRefund.status,
  );
  const { data, error } = await withTimeout(
    (async () =>
      supabaseServer
        .from("appointment_refund_records")
        .update({
          refund_status: status,
          amount_subunits: params.providerRefund.amount,
          currency: normalizeCurrency(params.providerRefund.currency),
          provider_payment_id: params.providerRefund.payment_id,
          provider_status: params.providerRefund.status,
          provider_refund_id: params.providerRefund.id,
          speed_requested: params.providerRefund.speed_requested ?? null,
          speed_processed: params.providerRefund.speed_processed ?? null,
          provider_payload: params.providerRefund,
          processed_at: new Date().toISOString(),
        })
        .eq("id", params.refundRecordId)
        .select(
          "id, request_id, appointment_id, payment_id, refund_status, amount_subunits, currency, provider, provider_payment_id, provider_status, provider_refund_id, idempotency_key, speed_requested, speed_processed, admin_notes, processed_at, created_at, updated_at",
        )
        .single<RefundRecordRow>())(),
    8000,
  );

  if (error) {
    throw new Error(error.message || "Failed to update the refund record.");
  }

  return mapRefundRecord(data);
}

async function updateRefundRecordFailure(params: {
  refundRecordId: string;
  providerPaymentId: string;
  errorMessage: string;
  failurePayload?: Record<string, unknown>;
}): Promise<AdminAppointmentRefundRecord> {
  const { supabaseServer, withTimeout } = await getServerDeps();
  const { data, error } = await withTimeout(
    (async () =>
      supabaseServer
        .from("appointment_refund_records")
        .update({
          refund_status: "failed",
          provider_payment_id: params.providerPaymentId,
          provider_status: "request_failed",
          provider_payload: params.failurePayload ?? {
            error: params.errorMessage,
          },
          processed_at: new Date().toISOString(),
        })
        .eq("id", params.refundRecordId)
        .select(
          "id, request_id, appointment_id, payment_id, refund_status, amount_subunits, currency, provider, provider_payment_id, provider_status, provider_refund_id, idempotency_key, speed_requested, speed_processed, admin_notes, processed_at, created_at, updated_at",
        )
        .single<RefundRecordRow>())(),
    8000,
  );

  if (error) {
    throw new Error(
      error.message || "Failed to mark the refund request failed.",
    );
  }

  return mapRefundRecord(data);
}

async function sendRefundEmail(params: {
  appointmentId: string;
  payment: PaymentRecord;
  refund: AdminAppointmentRefundRecord;
}): Promise<AppointmentRefundEmailStatus> {
  if (
    !params.refund.provider_refund_id ||
    !["initiated", "completed"].includes(params.refund.refund_status)
  ) {
    return {
      queued: false,
      dispatched: false,
      notificationId: null,
      error: null,
    };
  }

  try {
    const {
      dispatchEmailNotificationsByIds,
      queueAppointmentRefundInitiatedNotification,
    } = await import("../notifications/index.ts");
    const appointment = await getAppointmentLookup(params.appointmentId);

    if (!appointment) {
      throw new Error("appointment_id was not found.");
    }

    const queued = await queueAppointmentRefundInitiatedNotification({
      appointmentId: params.appointmentId,
      healieUserId: params.payment.healie_user_id,
      doctorUserId: params.payment.healer_user_id,
      startsAt: appointment.starts_at,
      consultationMode: appointment.mode,
      refundAmountSubunits: params.refund.amount_subunits ?? 0,
      currency: params.refund.currency,
      refundStatus:
        params.refund.refund_status === "completed" ? "completed" : "initiated",
      providerRefundId: params.refund.provider_refund_id,
    });

    if (!queued?.recordId) {
      return {
        queued: Boolean(queued?.duplicate),
        dispatched: false,
        notificationId: null,
        error: queued?.duplicate
          ? null
          : "No patient email address was available.",
      };
    }

    const dispatchResult = await dispatchEmailNotificationsByIds([
      queued.recordId,
    ]);

    return {
      queued: true,
      dispatched: dispatchResult.sent > 0,
      notificationId: queued.recordId,
      error:
        dispatchResult.failed > 0
          ? "Refund email was queued, but delivery failed and will be retried."
          : null,
    };
  } catch (error) {
    return {
      queued: false,
      dispatched: false,
      notificationId: null,
      error: getSafeErrorMessage(error),
    };
  }
}

export async function getAppointmentRefundRecordsForAppointment(
  appointmentId: string,
): Promise<AdminAppointmentRefundRecord[]> {
  if (!appointmentId.trim()) {
    return [];
  }

  return selectRefundsByAppointment(appointmentId.trim());
}

export async function issueAppointmentRefund(params: {
  appointmentId: string;
  adminUserId: string;
  refundMode: unknown;
  amountSubunits?: unknown;
  reason: string;
  idempotencyKey: string;
}): Promise<AppointmentRefundResult> {
  const appointmentId = params.appointmentId.trim();

  if (!appointmentId) {
    throw new Error("appointment_id is required.");
  }

  const payment = await withRefundStage("loading the captured payment", () =>
    getLatestPaymentByAppointment(appointmentId),
  );

  if (!payment) {
    throw new Error("No payment record was found for this appointment.");
  }

  if (payment.status !== "captured") {
    throw new Error(
      "Refunds are available only for captured appointment payments.",
    );
  }

  const providerPaymentId = normalizeRazorpayRefundPaymentId(
    payment.razorpay_payment_id,
  );
  const existingByKey = await withRefundStage(
    "checking the refund idempotency key",
    () =>
      selectRefundByIdempotencyKey(
        normalizeIdempotencyKey(params.idempotencyKey),
      ),
  );

  if (existingByKey && existingByKey.appointment_id !== appointmentId) {
    throw new Error(
      "idempotency_key has already been used for another appointment.",
    );
  }

  if (existingByKey?.provider_refund_id) {
    return {
      refund: existingByKey,
      refundEmail: {
        queued: false,
        dispatched: false,
        notificationId: null,
        error: null,
      },
      payment,
      providerRefund: null,
    };
  }

  const refunds = await withRefundStage("checking previous refunds", () =>
    selectRefundsByAppointment(appointmentId),
  );
  const refundableAmountSubunits = calculateRefundableAmountSubunits({
    capturedAmountSubunits: payment.amount_subunits,
    refunds,
  });
  const normalizedRequest: NormalizedAdminRefundRequest = existingByKey
    ? {
        refundMode: params.refundMode === "partial" ? "partial" : "full",
        amountSubunits: existingByKey.amount_subunits ?? 0,
        reason: existingByKey.admin_notes ?? normalizeReason(params.reason),
        idempotencyKey:
          existingByKey.idempotency_key ??
          normalizeIdempotencyKey(params.idempotencyKey),
      }
    : normalizeAdminRefundRequest({
        refundMode: params.refundMode,
        capturedAmountSubunits: payment.amount_subunits,
        refundedAmountSubunits:
          payment.amount_subunits - refundableAmountSubunits,
        amountSubunits: params.amountSubunits ?? null,
        reason: params.reason,
        idempotencyKey: params.idempotencyKey,
      });

  if (normalizedRequest.amountSubunits <= 0) {
    throw new Error(
      "There is no remaining refundable balance for this payment.",
    );
  }

  let providerRefundAmountSubunits = normalizedRequest.amountSubunits;
  let shouldOmitProviderRefundAmount = false;
  let providerRefundFailureContext: RazorpayRefundFailureContext | null = null;

  await withRefundStage("checking Razorpay payment eligibility", async () => {
    const [providerPayment, providerRefunds] = await Promise.all([
      fetchRazorpayPayment(providerPaymentId),
      fetchRazorpayPaymentRefunds(providerPaymentId),
    ]);
    const providerRemainingAmountSubunits =
      calculateRazorpayRemainingRefundableAmountSubunits({
        providerPayment,
        providerRefunds,
      });

    providerRefundFailureContext = {
      providerPaymentId,
      requestAmountSubunits: providerRefundAmountSubunits,
      providerRequestAmountSubunits: providerRefundAmountSubunits,
      idempotencyKey: normalizedRequest.idempotencyKey,
      providerPayment,
      providerRefunds,
      providerRemainingAmountSubunits,
    };

    assertRazorpayPaymentEligibleForRefund({
      storedPaymentId: providerPaymentId,
      storedOrderId: payment.razorpay_order_id,
      providerPayment,
      refundAmountSubunits: normalizedRequest.amountSubunits,
    });
    providerRefundAmountSubunits = resolveRazorpayRefundAmountSubunits({
      refundMode: normalizedRequest.refundMode,
      requestedAmountSubunits: normalizedRequest.amountSubunits,
      providerRemainingAmountSubunits,
    });
    shouldOmitProviderRefundAmount =
      normalizedRequest.refundMode === "full" &&
      providerRefundAmountSubunits === providerRemainingAmountSubunits;
    providerRefundFailureContext.requestAmountSubunits =
      providerRefundAmountSubunits;
    providerRefundFailureContext.providerRequestAmountSubunits =
      shouldOmitProviderRefundAmount ? null : providerRefundAmountSubunits;
  });

  const cancellationRequestId = await withRefundStage(
    "linking the cancellation case",
    () => getLatestCancellationRequestIdForAppointment(appointmentId),
  );
  const pendingRecord =
    existingByKey ??
    (await withRefundStage("recording the refund request", () =>
      insertPendingRefundRecord({
        appointmentId,
        payment,
        adminUserId: params.adminUserId,
        amountSubunits: providerRefundAmountSubunits,
        reason: normalizedRequest.reason,
        idempotencyKey: normalizedRequest.idempotencyKey,
        requestId: cancellationRequestId,
      }),
    ));

  let providerRefund: RazorpayRefund;

  try {
    providerRefund = await createRazorpayRefund({
      paymentId: providerPaymentId,
      amount: shouldOmitProviderRefundAmount
        ? null
        : providerRefundAmountSubunits,
      idempotencyKey: normalizedRequest.idempotencyKey,
    });
  } catch (error) {
    const providerErrorMessage = formatRazorpayRefundFailureMessage({
      error,
      context: providerRefundFailureContext,
    });
    const errorMessage = formatAppointmentRefundStageError(
      "sending the refund to Razorpay",
      new Error(providerErrorMessage),
    );
    await withRefundStage("saving the failed Razorpay refund attempt", () =>
      updateRefundRecordFailure({
        refundRecordId: pendingRecord.id,
        providerPaymentId,
        errorMessage,
        failurePayload: buildRazorpayRefundFailurePayload({
          error,
          context: providerRefundFailureContext,
        }),
      }),
    );
    throw new Error(errorMessage);
  }

  const refund = await withRefundStage(
    "saving the Razorpay refund response",
    () =>
      updateRefundRecordFromProvider({
        refundRecordId: pendingRecord.id,
        providerRefund,
      }),
  );
  const refundEmail = await sendRefundEmail({
    appointmentId,
    payment,
    refund,
  });

  return {
    refund,
    refundEmail,
    payment,
    providerRefund,
  };
}

export async function recordRazorpayRefundWebhookEvent(params: {
  refundEntity: RazorpayRefund;
  paymentEntity?: RazorpayPayment | null;
}): Promise<AdminAppointmentRefundRecord | null> {
  const providerPaymentId =
    params.refundEntity.payment_id || params.paymentEntity?.id || null;

  if (!providerPaymentId) {
    return null;
  }

  const existing = params.refundEntity.id
    ? await selectRefundByProviderRefundId(params.refundEntity.id)
    : null;
  const { supabaseServer, withTimeout } = await getServerDeps();
  const { data: payment, error: paymentError } = await withTimeout(
    (async () =>
      supabaseServer
        .from("appointment_payments")
        .select(
          "id, appointment_id, healie_user_id, healer_user_id, status, amount_subunits, currency, razorpay_order_id, razorpay_payment_id",
        )
        .eq("razorpay_payment_id", providerPaymentId)
        .maybeSingle<PaymentRecord>())(),
    8000,
  );

  if (paymentError) {
    throw new Error(
      paymentError.message || "Failed to match the refund payment.",
    );
  }

  if (!payment) {
    return existing;
  }

  if (existing) {
    return updateRefundRecordFromProvider({
      refundRecordId: existing.id,
      providerRefund: params.refundEntity,
    });
  }

  const status = mapRazorpayRefundStatusToAppointmentRefundStatus(
    params.refundEntity.status,
  );
  const nowIso = new Date().toISOString();
  const cancellationRequestId =
    await getLatestCancellationRequestIdForAppointment(payment.appointment_id);
  const { data, error } = await withTimeout(
    (async () =>
      supabaseServer
        .from("appointment_refund_records")
        .insert({
          request_id: cancellationRequestId,
          appointment_id: payment.appointment_id,
          payment_id: payment.id,
          refund_status: status,
          amount_subunits: params.refundEntity.amount,
          currency: normalizeCurrency(
            params.refundEntity.currency || payment.currency,
          ),
          provider: "razorpay",
          provider_payment_id: providerPaymentId,
          provider_status: params.refundEntity.status,
          provider_refund_id: params.refundEntity.id,
          provider_payload: toProviderPayload(params.refundEntity),
          idempotency_key: `webhook_${params.refundEntity.id}`,
          speed_requested: params.refundEntity.speed_requested ?? null,
          speed_processed: params.refundEntity.speed_processed ?? null,
          admin_notes: "Refund recorded from Razorpay.",
          processed_at: nowIso,
        })
        .select(
          "id, request_id, appointment_id, payment_id, refund_status, amount_subunits, currency, provider, provider_payment_id, provider_status, provider_refund_id, idempotency_key, speed_requested, speed_processed, admin_notes, processed_at, created_at, updated_at",
        )
        .single<RefundRecordRow>())(),
    8000,
  );

  if (error) {
    if (isDuplicateKeyError(error)) {
      return params.refundEntity.id
        ? selectRefundByProviderRefundId(params.refundEntity.id)
        : null;
    }

    if (
      isRefundProviderSchemaMissingError(error) ||
      isRefundRequestRequiredError(error)
    ) {
      throw new Error(getRefundSchemaMigrationMessage());
    }

    throw new Error(error.message || "Failed to store the Razorpay refund.");
  }

  return mapRefundRecord(data);
}
