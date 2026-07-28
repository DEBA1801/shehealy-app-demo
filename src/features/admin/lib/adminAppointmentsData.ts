import { supabaseServer } from '@/lib/supabase-server';
import { withTimeout } from '@/lib/withTimeout';
import { isMissingAppointmentsPricingColumnError } from '@/src/shared/lib/appointmentPricingSchema';
import {
  getLatestAppointmentPaymentSummary,
  getLatestAppointmentPaymentSummaryMap,
  captureAppointmentPaymentManually,
} from '@/src/shared/lib/payments/appointmentPayments';
import { getHealerAppointmentDetailByUserId } from '@/src/shared/lib/healers';
import { getUserDirectoryEntries } from '@/src/shared/lib/userDirectory';
import { getHealieProfileByUserId } from '@/src/features/healie/lib/healieAuth';
import { createHealieProfilePhotoSignedUrl } from '@/src/features/healie/lib/healiePhotos';
import { cancelAppointment } from '@/src/shared/lib/appointments';
import type { HealerConsultationMode } from '@/src/shared/lib/healers';
import type { AppointmentPaymentSummary } from '@/src/shared/lib/payments/appointmentPayments';
import {
  getAdminAppointmentStatusFilterStatuses,
  type AdminAppointmentCancellationRequestSummary,
  type AdminAppointmentDetail,
  type AdminAppointmentListItem,
  type AdminAppointmentRefundStatus,
  type AdminAppointmentStatus,
  type AdminAppointmentStatusFilter,
  type AdminAppointmentSummary,
  isAdminLegacyFreeRequestedAppointment,
} from '@/src/features/admin/lib/adminAppointments';
import { buildManualPaymentCapturePayload } from '@/src/features/admin/lib/adminManualPayment';
import {
  invalidateAdminWorkspaceCache,
  logAdminAction,
} from '@/src/features/admin/lib/adminPortal';
import { invalidateHealerWorkspaceCache } from '@/src/features/healer/lib/healerWorkspaceCache';
import { rescheduleHealerAppointment } from '@/src/features/healer/lib/healerPortal';
import {
  approvePendingAppointmentCancellationRequestForAppointment,
  countPendingAppointmentCancellationRequests,
  declineAppointmentCancellationRequest,
  getAppointmentCancellationRequestDetails,
  getPendingAppointmentCancellationRequest,
  getPendingAppointmentCancellationRequestMap,
  recordAppointmentCancellationRefund,
  selectPendingCancellationRequestAppointmentIds,
} from '@/src/shared/lib/appointmentCancellationRequests';
import {
  queueAppointmentCancellationRequestDeclinedNotification,
  queueAppointmentStatusChangedNotification,
  queueHealerAppointmentStatusChangedNotification,
} from '@/src/shared/lib/notifications';
import { enqueueAppointmentGoogleCalendarSyncFromStatusChange } from '@/src/shared/lib/googleCalendarSync';
import { ensureAppointmentVideoRoom } from '@/src/shared/lib/videoConsultations';

type RawAdminAppointment = {
  id: string;
  healie_user_id: string;
  healer_user_id: string;
  slot_id: string | null;
  starts_at: string;
  ends_at: string | null;
  mode: HealerConsultationMode;
  status: AdminAppointmentStatus;
  healie_cancellation_requested_at: string | null;
  booking_notes: string | null;
  booked_at: string | null;
  created_at: string;
  updated_at: string;
  price_amount?: number | null;
  base_price_amount?: number | null;
  discount_coupon_code?: string | null;
  discount_type?: 'percentage' | 'flat' | null;
  discount_value?: number | null;
  discount_amount?: number | null;
  final_price_amount?: number | null;
  currency?: string | null;
};

type RawConsultationNote = {
  note_text: string | null;
  prescription_text: string | null;
  follow_up_plan: string | null;
  presenting_concern: string | null;
  clinical_observations: string | null;
  care_plan: string | null;
  follow_up_at: string | null;
  updated_at: string | null;
};

const ADMIN_APPOINTMENTS_LIMIT_MAX = 50;
const APPOINTMENT_FILTERS: AdminAppointmentStatusFilter[] = [
  'all',
  'pending',
  'confirmed',
  'completed',
  'cancelled',
  'cancellation_requests',
];

function baseAppointmentSelect(): string {
  return 'id, healie_user_id, healer_user_id:healer_user_id, slot_id, starts_at, ends_at, mode, status, healie_cancellation_requested_at, booking_notes, booked_at, created_at, updated_at';
}

function pricingAppointmentSelect(): string {
  return `${baseAppointmentSelect()}, price_amount, base_price_amount, discount_coupon_code, discount_type, discount_value, discount_amount, final_price_amount, currency`;
}

function applyAppointmentStatusFilter(query: any, status: AdminAppointmentStatusFilter) {
  const statuses = getAdminAppointmentStatusFilterStatuses(status);
  return statuses ? query.in('status', statuses) : query;
}

function normalizeRawAppointment(row: RawAdminAppointment): RawAdminAppointment {
  return {
    ...row,
    healie_cancellation_requested_at:
      row.healie_cancellation_requested_at ?? null,
    price_amount: row.price_amount ?? null,
    base_price_amount: row.base_price_amount ?? null,
    discount_coupon_code: row.discount_coupon_code ?? null,
    discount_type: row.discount_type ?? null,
    discount_value: row.discount_value ?? null,
    discount_amount: row.discount_amount ?? null,
    final_price_amount: row.final_price_amount ?? null,
    currency: row.currency ?? null,
  };
}

async function selectAppointmentRows(params: {
  status: AdminAppointmentStatusFilter;
  page: number;
  limit: number;
}): Promise<{ rows: RawAdminAppointment[]; total: number }> {
  if (params.status === 'cancellation_requests') {
    return selectCancellationRequestAppointmentRows(params);
  }

  const from = (params.page - 1) * params.limit;
  const to = from + params.limit - 1;

  let query = supabaseServer
    .from('appointments')
    .select(pricingAppointmentSelect(), { count: 'exact' });
  query = applyAppointmentStatusFilter(query, params.status)
    .order('created_at', { ascending: false })
    .order('id', { ascending: false })
    .range(from, to);

  const { data, error, count } = await withTimeout((async () => query)(), 8000);

  if (!error) {
    return {
      rows: ((data ?? []) as unknown as RawAdminAppointment[]).map(
        normalizeRawAppointment
      ),
      total: count ?? 0,
    };
  }

  if (!isMissingAppointmentsPricingColumnError(error)) {
    throw new Error(error.message || 'Failed to load admin appointments.');
  }

  let fallbackQuery = supabaseServer
    .from('appointments')
    .select(baseAppointmentSelect(), { count: 'exact' });
  fallbackQuery = applyAppointmentStatusFilter(fallbackQuery, params.status)
    .order('created_at', { ascending: false })
    .order('id', { ascending: false })
    .range(from, to);

  const fallback = await withTimeout((async () => fallbackQuery)(), 8000);

  if (fallback.error) {
    throw new Error(fallback.error.message || 'Failed to load admin appointments.');
  }

  return {
    rows: ((fallback.data ?? []) as unknown as RawAdminAppointment[]).map(
      normalizeRawAppointment
    ),
    total: fallback.count ?? 0,
  };
}

async function selectAppointmentRowsByIds(
  appointmentIds: string[]
): Promise<RawAdminAppointment[]> {
  if (appointmentIds.length === 0) {
    return [];
  }

  const { data, error } = await withTimeout(
    (async () =>
      supabaseServer
        .from('appointments')
        .select(pricingAppointmentSelect())
        .in('id', appointmentIds))(),
    8000
  );

  if (!error) {
    return sortAppointmentRowsById(
      ((data ?? []) as unknown as RawAdminAppointment[]).map(
        normalizeRawAppointment
      ),
      appointmentIds
    );
  }

  if (!isMissingAppointmentsPricingColumnError(error)) {
    throw new Error(error.message || 'Failed to load admin appointments.');
  }

  const fallback = await withTimeout(
    (async () =>
      supabaseServer
        .from('appointments')
        .select(baseAppointmentSelect())
        .in('id', appointmentIds))(),
    8000
  );

  if (fallback.error) {
    throw new Error(
      fallback.error.message || 'Failed to load admin appointments.'
    );
  }

  return sortAppointmentRowsById(
    ((fallback.data ?? []) as unknown as RawAdminAppointment[]).map(
      normalizeRawAppointment
    ),
    appointmentIds
  );
}

function sortAppointmentRowsById(
  rows: RawAdminAppointment[],
  appointmentIds: string[]
): RawAdminAppointment[] {
  const order = new Map(appointmentIds.map((appointmentId, index) => [
    appointmentId,
    index,
  ]));

  return [...rows].sort(
    (left, right) => (order.get(left.id) ?? 0) - (order.get(right.id) ?? 0)
  );
}

async function selectCancellationRequestAppointmentRows(params: {
  page: number;
  limit: number;
}): Promise<{ rows: RawAdminAppointment[]; total: number }> {
  const { appointmentIds, total } =
    await selectPendingCancellationRequestAppointmentIds(params);
  const rows = await selectAppointmentRowsByIds(appointmentIds);

  return { rows, total };
}

async function countAppointmentsForFilter(
  status: AdminAppointmentStatusFilter
): Promise<number> {
  if (status === 'cancellation_requests') {
    return countPendingAppointmentCancellationRequests();
  }

  let query = supabaseServer
    .from('appointments')
    .select('id', { count: 'exact', head: true });
  query = applyAppointmentStatusFilter(query, status);

  const { count, error } = await withTimeout((async () => query)(), 8000);

  if (error) {
    throw new Error(error.message || 'Failed to count admin appointments.');
  }

  return count ?? 0;
}

async function buildAppointmentSummary(): Promise<AdminAppointmentSummary> {
  const counts = await Promise.all(
    APPOINTMENT_FILTERS.map(async (filter) => [
      filter,
      await countAppointmentsForFilter(filter),
    ] as const)
  );

  return Object.fromEntries(counts) as AdminAppointmentSummary;
}

async function hydrateAppointmentRows(
  rows: RawAdminAppointment[]
): Promise<AdminAppointmentListItem[]> {
  const userIds = rows.flatMap((row) => [row.healie_user_id, row.healer_user_id]);
  const appointmentIds = rows.map((row) => row.id);
  const [
    directory,
    paymentsMap,
    healerProfiles,
    pendingCancellationRequests,
  ] = await Promise.all([
    getUserDirectoryEntries(userIds),
    getLatestAppointmentPaymentSummaryMap({ appointmentIds }),
    getHealerSlugs(rows.map((row) => row.healer_user_id)),
    getPendingAppointmentCancellationRequestMap({ appointmentIds }),
  ]);

  return rows.map((row) =>
    buildAppointmentListItem({
      row,
      payment: paymentsMap.get(row.id) ?? null,
      healieName: directory.get(row.healie_user_id)?.full_name?.trim() || 'Healie',
      healieEmail: directory.get(row.healie_user_id)?.email ?? null,
      healerName: directory.get(row.healer_user_id)?.full_name?.trim() || 'Healer',
      healerEmail: directory.get(row.healer_user_id)?.email ?? null,
      healerSlug: healerProfiles.get(row.healer_user_id)?.slug ?? null,
      pendingCancellationRequest:
        pendingCancellationRequests.get(row.id) ?? null,
    })
  );
}

async function getHealerSlugs(
  healerUserIds: string[]
): Promise<Map<string, { slug: string | null }>> {
  const uniqueHealerUserIds = [...new Set(healerUserIds.filter(Boolean))];

  if (uniqueHealerUserIds.length === 0) {
    return new Map();
  }

  const { data, error } = await withTimeout(
    (async () =>
      supabaseServer
        .from('healer_profiles')
        .select('user_id, slug')
        .in('user_id', uniqueHealerUserIds))(),
    8000
  );

  if (error) {
    throw new Error(error.message || 'Failed to load appointment healer profiles.');
  }

  return new Map(
    ((data ?? []) as Array<{ user_id: string; slug: string | null }>).map((row) => [
      row.user_id,
      { slug: row.slug ?? null },
    ])
  );
}

function buildAppointmentListItem(params: {
  row: RawAdminAppointment;
  payment: AppointmentPaymentSummary | null;
  healieName: string;
  healieEmail: string | null;
  healerName: string;
  healerEmail: string | null;
  healerSlug: string | null;
  pendingCancellationRequest: AdminAppointmentCancellationRequestSummary | null;
}): AdminAppointmentListItem {
  return {
    id: params.row.id,
    healie: {
      user_id: params.row.healie_user_id,
      full_name: params.healieName,
      email: params.healieEmail,
    },
    healer: {
      user_id: params.row.healer_user_id,
      full_name: params.healerName,
      email: params.healerEmail,
      slug: params.healerSlug,
    },
    starts_at: params.row.starts_at,
    ends_at: params.row.ends_at,
    consultation_mode: params.row.mode,
    status: params.row.status,
    healie_cancellation_requested_at:
      params.row.healie_cancellation_requested_at,
    booking_notes: params.row.booking_notes,
    created_at: params.row.created_at,
    updated_at: params.row.updated_at,
    final_price_amount:
      params.row.final_price_amount ?? params.row.price_amount ?? null,
    currency: params.row.currency ?? params.payment?.currency ?? null,
    discount_coupon_code:
      params.row.discount_coupon_code ?? params.payment?.discount_coupon_code ?? null,
    payment_status: params.payment?.status ?? null,
    pending_cancellation_request: params.pendingCancellationRequest,
  };
}

async function getAppointmentRowById(
  appointmentId: string
): Promise<RawAdminAppointment | null> {
  const { data, error } = await withTimeout(
    (async () =>
      supabaseServer
        .from('appointments')
        .select(pricingAppointmentSelect())
        .eq('id', appointmentId)
        .maybeSingle<RawAdminAppointment>())(),
    8000
  );

  if (!error) {
    return data ? normalizeRawAppointment(data) : null;
  }

  if (!isMissingAppointmentsPricingColumnError(error)) {
    throw new Error(error.message || 'Failed to load admin appointment.');
  }

  const fallback = await withTimeout(
    (async () =>
      supabaseServer
        .from('appointments')
        .select(baseAppointmentSelect())
        .eq('id', appointmentId)
        .maybeSingle<RawAdminAppointment>())(),
    8000
  );

  if (fallback.error) {
    throw new Error(fallback.error.message || 'Failed to load admin appointment.');
  }

  return fallback.data ? normalizeRawAppointment(fallback.data) : null;
}

async function getConsultationNote(
  appointmentId: string
): Promise<RawConsultationNote | null> {
  const { data, error } = await withTimeout(
    (async () =>
      supabaseServer
        .from('healer_consultation_notes')
        .select(
          'note_text, prescription_text, follow_up_plan, presenting_concern, clinical_observations, care_plan, follow_up_at, updated_at'
        )
        .eq('appointment_id', appointmentId)
        .order('updated_at', { ascending: false })
        .limit(1)
        .maybeSingle<RawConsultationNote>())(),
    8000
  );

  if (error) {
    const message = `${error.message ?? ''} ${error.details ?? ''}`.toLowerCase();
    if (
      message.includes("could not find the table 'public.healer_consultation_notes'")
    ) {
      return null;
    }

    throw new Error(error.message || 'Failed to load appointment consultation note.');
  }

  return data ?? null;
}

export async function listAdminAppointments(params: {
  status: AdminAppointmentStatusFilter;
  page: number;
  limit: number;
}): Promise<{
  items: AdminAppointmentListItem[];
  summary: AdminAppointmentSummary;
  page: number;
  limit: number;
  total: number;
  has_more: boolean;
  status: AdminAppointmentStatusFilter;
}> {
  const page = Math.max(1, params.page);
  const limit = Math.max(1, Math.min(params.limit, ADMIN_APPOINTMENTS_LIMIT_MAX));
  const [{ rows, total }, summary] = await Promise.all([
    selectAppointmentRows({ status: params.status, page, limit }),
    buildAppointmentSummary(),
  ]);
  const items = await hydrateAppointmentRows(rows);

  return {
    items,
    summary,
    page,
    limit,
    total,
    has_more: page * limit < total,
    status: params.status,
  };
}

export async function getAdminAppointmentDetail(
  appointmentId: string
): Promise<AdminAppointmentDetail> {
  if (!appointmentId.trim()) {
    throw new Error('appointment_id is required.');
  }

  const row = await getAppointmentRowById(appointmentId.trim());

  if (!row) {
    throw new Error('appointment_id was not found.');
  }

  const [
    directory,
    healerDetail,
    healieProfile,
    payment,
    consultationNote,
    healerSlugs,
    cancellationRequests,
  ] = await Promise.all([
    getUserDirectoryEntries([row.healie_user_id, row.healer_user_id]),
    getHealerAppointmentDetailByUserId(row.healer_user_id),
    getHealieProfileByUserId(row.healie_user_id),
    getLatestAppointmentPaymentSummary({
      appointmentId: row.id,
      healieUserId: row.healie_user_id,
    }),
    getConsultationNote(row.id),
    getHealerSlugs([row.healer_user_id]),
    getAppointmentCancellationRequestDetails(row.id),
  ]);
  const pendingCancellationRequest =
    cancellationRequests.find((request) => request.status === 'pending_review') ??
    null;
  const listItem = buildAppointmentListItem({
    row,
    payment,
    healieName: directory.get(row.healie_user_id)?.full_name?.trim() || 'Healie',
    healieEmail: directory.get(row.healie_user_id)?.email ?? null,
    healerName:
      healerDetail?.name ??
      directory.get(row.healer_user_id)?.full_name?.trim() ??
      'Healer',
    healerEmail: directory.get(row.healer_user_id)?.email ?? null,
    healerSlug: healerDetail?.slug ?? healerSlugs.get(row.healer_user_id)?.slug ?? null,
    pendingCancellationRequest,
  });
  const healiePhotoUrl = await createHealieProfilePhotoSignedUrl(
    healieProfile?.photo_path,
  );

  return {
    ...listItem,
    slot_id: row.slot_id,
    booked_at: row.booked_at,
    base_price_amount: row.base_price_amount ?? row.price_amount ?? null,
    discount_amount: row.discount_amount ?? null,
    discount_type: row.discount_type ?? null,
    discount_value: row.discount_value ?? null,
    payment,
    healie: {
      ...listItem.healie,
      photo_url: healiePhotoUrl,
      created_at: healieProfile?.created_at ?? null,
      phone_number: healieProfile?.phone_number ?? null,
      gender: healieProfile?.gender ?? null,
      date_of_birth: healieProfile?.date_of_birth ?? null,
    },
    healer: {
      ...listItem.healer,
      photo_url: healerDetail?.photoUrl ?? null,
      title: healerDetail?.title ?? null,
      specialization: healerDetail?.specialization ?? null,
      experience_years: healerDetail?.experienceYears ?? null,
      city: healerDetail?.city ?? null,
      fee_amount: healerDetail?.feeAmount ?? null,
      fee_currency: healerDetail?.feeCurrency ?? null,
    },
    consultation_note: consultationNote,
    cancellation_requests: cancellationRequests,
  };
}

export async function rescheduleAdminAppointment(params: {
  adminUserId: string;
  appointmentId: string;
  startsAt: string;
  endsAt: string;
  reason: string;
  notifyHealie: boolean;
  notifyHealer: boolean;
}): Promise<AdminAppointmentDetail> {
  const appointmentId = params.appointmentId.trim();
  const reason = params.reason.trim();

  if (!appointmentId) {
    throw new Error('appointment_id is required.');
  }

  if (!reason) {
    throw new Error('A reason is required to reschedule this appointment.');
  }

  const row = await getAppointmentRowById(appointmentId);

  if (!row) {
    throw new Error('appointment_id was not found.');
  }

  if (await getPendingAppointmentCancellationRequest(appointmentId)) {
    throw new Error(
      'Resolve the pending cancellation request before rescheduling this appointment.'
    );
  }

  if (row.starts_at === params.startsAt && row.ends_at === params.endsAt) {
    throw new Error('Choose a new time before rescheduling the appointment.');
  }

  await rescheduleHealerAppointment({
    healerUserId: row.healer_user_id,
    appointmentId,
    startsAt: params.startsAt,
    endsAt: params.endsAt,
    reason,
    notifyHealie: params.notifyHealie,
    notifyHealer: params.notifyHealer,
  });

  const updated = await getAppointmentRowById(appointmentId);

  if (!updated) {
    throw new Error('Failed to load the rescheduled appointment.');
  }

  await logAdminAction({
    adminUserId: params.adminUserId,
    actionType: 'appointment_rescheduled_by_admin',
    entityType: 'appointment',
    entityId: appointmentId,
    targetUserId: row.healie_user_id,
    reason,
    metadata: {
      healer_user_id: row.healer_user_id,
      healie_user_id: row.healie_user_id,
      previous_slot_id: row.slot_id,
      next_slot_id: updated.slot_id,
      previous_starts_at: row.starts_at,
      previous_ends_at: row.ends_at,
      next_starts_at: updated.starts_at,
      next_ends_at: updated.ends_at,
      notify_healie: params.notifyHealie,
      notify_healer: params.notifyHealer,
    },
  });

  return getAdminAppointmentDetail(appointmentId);
}

export async function cancelAdminAppointment(params: {
  adminUserId: string;
  appointmentId: string;
  reason: string;
}): Promise<AdminAppointmentDetail> {
  const appointmentId = params.appointmentId.trim();
  const reason = params.reason.trim();

  if (!appointmentId) {
    throw new Error('appointment_id is required.');
  }

  if (!reason) {
    throw new Error('A reason is required to cancel this appointment.');
  }

  const row = await getAppointmentRowById(appointmentId);

  if (!row) {
    throw new Error('appointment_id was not found.');
  }

  if (await getPendingAppointmentCancellationRequest(appointmentId)) {
    throw new Error(
      'Review the pending cancellation request before cancelling this appointment.'
    );
  }

  await cancelAppointment({
    userId: row.healie_user_id,
    appointmentId,
    cancelledByRole: 'admin',
  });

  await logAdminAction({
    adminUserId: params.adminUserId,
    actionType: 'appointment_cancelled_by_admin',
    entityType: 'appointment',
    entityId: appointmentId,
    targetUserId: row.healie_user_id,
    reason,
    metadata: {
      healer_user_id: row.healer_user_id,
      healie_user_id: row.healie_user_id,
      previous_status: row.status,
      next_status: 'cancelled',
      slot_id: row.slot_id,
      starts_at: row.starts_at,
    },
  });

  return getAdminAppointmentDetail(appointmentId);
}

export async function markAdminAppointmentPaymentPaid(params: {
  adminUserId: string;
  appointmentId: string;
  reason: string;
  razorpayPaymentId: string | null;
}): Promise<AdminAppointmentDetail> {
  const markedPaidAt = new Date().toISOString();
  const captureResult = await captureAppointmentPaymentManually({
    appointmentId: params.appointmentId,
    razorpayPaymentId: params.razorpayPaymentId,
    paymentPayload: buildManualPaymentCapturePayload({
      adminUserId: params.adminUserId,
      reason: params.reason,
      razorpayPaymentId: params.razorpayPaymentId,
      markedPaidAt,
    }),
  });

  await logAdminAction({
    adminUserId: params.adminUserId,
    actionType: 'appointment_payment_marked_paid_manually',
    entityType: 'appointment',
    entityId: captureResult.appointmentId,
    targetUserId: captureResult.healieUserId,
    reason: params.reason,
    metadata: {
      payment_id: captureResult.paymentId,
      razorpay_order_id: captureResult.razorpayOrderId,
      razorpay_payment_id: captureResult.razorpayPaymentId,
      amount_subunits: captureResult.amountSubunits,
      currency: captureResult.currency,
      previous_appointment_status: captureResult.previousAppointmentStatus,
      next_appointment_status: captureResult.nextAppointmentStatus,
      marked_paid_at: markedPaidAt,
    },
  });

  return getAdminAppointmentDetail(captureResult.appointmentId);
}

async function getAdminLegacyFreeRequestedAppointment(
  appointmentId: string
): Promise<{
  row: RawAdminAppointment;
  healerName: string;
  healieName: string;
}> {
  const row = await getAppointmentRowById(appointmentId);

  if (!row) {
    throw new Error('appointment_id was not found.');
  }

  const payment = await getLatestAppointmentPaymentSummary({
    appointmentId: row.id,
    healieUserId: row.healie_user_id,
  });

  if (
    !isAdminLegacyFreeRequestedAppointment({
      status: row.status,
      finalPriceAmount: row.final_price_amount ?? row.price_amount ?? null,
      basePriceAmount: row.base_price_amount ?? row.price_amount ?? null,
      hasPayment: Boolean(payment),
    })
  ) {
    throw new Error(
      'Admin legacy actions are available only for unpaid zero-cost requested appointments.'
    );
  }

  if (new Date(row.starts_at).getTime() <= Date.now()) {
    throw new Error('This appointment has already started and can no longer be changed.');
  }

  const [directory, healerDetail] = await Promise.all([
    getUserDirectoryEntries([row.healie_user_id, row.healer_user_id]),
    getHealerAppointmentDetailByUserId(row.healer_user_id),
  ]);

  return {
    row,
    healerName:
      healerDetail?.name ??
      directory.get(row.healer_user_id)?.full_name?.trim() ??
      'SheHealy healer',
    healieName:
      directory.get(row.healie_user_id)?.full_name?.trim() ??
      'SheHealy healie',
  };
}

export async function confirmAdminLegacyFreeAppointment(params: {
  adminUserId: string;
  appointmentId: string;
}): Promise<AdminAppointmentDetail> {
  const { row, healerName, healieName } =
    await getAdminLegacyFreeRequestedAppointment(params.appointmentId);
  const updatedAt = new Date().toISOString();
  const { data, error } = await withTimeout(
    (async () =>
      supabaseServer
        .from('appointments')
        .update({ status: 'confirmed', updated_at: updatedAt })
        .eq('id', row.id)
        .eq('status', 'requested')
        .select('id')
        .maybeSingle<{ id: string }>())(),
    8000
  );

  if (error) {
    throw new Error(error.message || 'Failed to confirm the appointment.');
  }

  if (!data) {
    throw new Error('The appointment status changed before it could be confirmed.');
  }

  invalidateHealerWorkspaceCache(row.healer_user_id);
  invalidateAdminWorkspaceCache();

  await logAdminAction({
    adminUserId: params.adminUserId,
    actionType: 'legacy_free_appointment_confirmed',
    entityType: 'appointment',
    entityId: row.id,
    targetUserId: row.healie_user_id,
    reason: 'Admin confirmed a legacy zero-cost requested appointment.',
    metadata: {
      healer_user_id: row.healer_user_id,
      previous_status: row.status,
      next_status: 'confirmed',
      confirmed_at: updatedAt,
    },
  });

  if (row.mode === 'video') {
    try {
      await ensureAppointmentVideoRoom(row.id);
    } catch (videoRoomError) {
      console.error('Failed to prepare video room after admin confirmation.', {
        appointmentId: row.id,
        error:
          videoRoomError instanceof Error
            ? videoRoomError.message
            : 'Unknown video room error.',
      });
    }
  }

  try {
    await Promise.all([
      queueAppointmentStatusChangedNotification({
        appointmentId: row.id,
        healieUserId: row.healie_user_id,
        healerName,
        startsAt: row.starts_at,
        consultationMode: row.mode,
        previousStatus: row.status,
        nextStatus: 'confirmed',
      }),
      queueHealerAppointmentStatusChangedNotification({
        appointmentId: row.id,
        healerUserId: row.healer_user_id,
        healieUserId: row.healie_user_id,
        healerName,
        healieName,
        startsAt: row.starts_at,
        consultationMode: row.mode,
        previousStatus: row.status,
        nextStatus: 'confirmed',
      }),
    ]);
  } catch (notificationError) {
    console.error('Failed to queue admin appointment confirmation notifications.', {
      appointmentId: row.id,
      error:
        notificationError instanceof Error
          ? notificationError.message
          : 'Unknown notification error.',
    });
  }

  try {
    await enqueueAppointmentGoogleCalendarSyncFromStatusChange({
      appointmentId: row.id,
      healerUserId: row.healer_user_id,
      previousStatus: row.status,
      nextStatus: 'confirmed',
    });
  } catch (calendarSyncError) {
    console.error('Failed to queue Google Calendar sync after admin confirmation.', {
      appointmentId: row.id,
      error:
        calendarSyncError instanceof Error
          ? calendarSyncError.message
          : 'Unknown Google Calendar sync error.',
    });
  }

  return getAdminAppointmentDetail(row.id);
}

export async function cancelAdminLegacyFreeAppointment(params: {
  adminUserId: string;
  appointmentId: string;
}): Promise<AdminAppointmentDetail> {
  const { row } = await getAdminLegacyFreeRequestedAppointment(
    params.appointmentId
  );

  await cancelAppointment({
    userId: row.healie_user_id,
    appointmentId: row.id,
    cancelledByRole: 'admin',
  });
  await logAdminAction({
    adminUserId: params.adminUserId,
    actionType: 'legacy_free_appointment_cancelled',
    entityType: 'appointment',
    entityId: row.id,
    targetUserId: row.healie_user_id,
    reason: 'Admin cancelled a legacy zero-cost requested appointment.',
    metadata: {
      healer_user_id: row.healer_user_id,
      previous_status: row.status,
      next_status: 'cancelled',
    },
  });

  return getAdminAppointmentDetail(row.id);
}

export async function approveAdminAppointmentCancellationRequest(params: {
  adminUserId: string;
  appointmentId: string;
  reason: string;
}): Promise<AdminAppointmentDetail> {
  const normalizedReason = params.reason.trim();

  if (!normalizedReason) {
    throw new Error('A reason is required to approve a cancellation request.');
  }

  const row = await getAppointmentRowById(params.appointmentId);

  if (!row) {
    throw new Error('appointment_id was not found.');
  }

  const pendingRequest = await getPendingAppointmentCancellationRequest(row.id);

  if (!pendingRequest) {
    throw new Error('No pending cancellation request was found for this appointment.');
  }

  await cancelAppointment({
    userId: row.healie_user_id,
    appointmentId: row.id,
    cancelledByRole: 'admin',
  });
  await approvePendingAppointmentCancellationRequestForAppointment({
    appointmentId: row.id,
    adminUserId: params.adminUserId,
    reason: normalizedReason,
  });
  await logAdminAction({
    adminUserId: params.adminUserId,
    actionType: 'appointment_cancellation_request_approved',
    entityType: 'appointment',
    entityId: row.id,
    targetUserId: row.healie_user_id,
    reason: normalizedReason,
    metadata: {
      healer_user_id: row.healer_user_id,
    },
  });
  invalidateAdminWorkspaceCache();

  return getAdminAppointmentDetail(row.id);
}

export async function declineAdminAppointmentCancellationRequest(params: {
  adminUserId: string;
  appointmentId: string;
  requestId: string;
  reason: string;
}): Promise<AdminAppointmentDetail> {
  const normalizedReason = params.reason.trim();

  if (!normalizedReason) {
    throw new Error('A reason is required to decline a cancellation request.');
  }

  const row = await getAppointmentRowById(params.appointmentId);

  if (!row) {
    throw new Error('appointment_id was not found.');
  }

  const request = await declineAppointmentCancellationRequest({
    appointmentId: params.appointmentId,
    requestId: params.requestId,
    adminUserId: params.adminUserId,
    reason: normalizedReason,
  });
  await logAdminAction({
    adminUserId: params.adminUserId,
    actionType: 'appointment_cancellation_request_declined',
    entityType: 'appointment',
    entityId: params.appointmentId,
    targetUserId: request?.healie_user_id ?? null,
    reason: normalizedReason,
    metadata: {
      request_id: params.requestId,
    },
  });
  invalidateAdminWorkspaceCache();

  try {
    await queueAppointmentCancellationRequestDeclinedNotification({
      appointmentId: row.id,
      healieUserId: row.healie_user_id,
      healerUserId: row.healer_user_id,
      startsAt: row.starts_at,
      consultationMode: row.mode,
      reason: normalizedReason,
      reviewedAt: request?.reviewed_at ?? new Date().toISOString(),
    });
  } catch (notificationError) {
    console.error('Failed to queue cancellation request declined email.', {
      appointmentId: row.id,
      requestId: params.requestId,
      error:
        notificationError instanceof Error
          ? notificationError.message
          : 'Unknown notification error.',
    });
  }

  return getAdminAppointmentDetail(params.appointmentId);
}

export async function recordAdminAppointmentCancellationRefund(params: {
  adminUserId: string;
  appointmentId: string;
  requestId: string;
  refundStatus: AdminAppointmentRefundStatus;
  amountSubunits: number | null;
  currency: string | null;
  providerRefundId: string | null;
  notes: string | null;
}): Promise<AdminAppointmentDetail> {
  await recordAppointmentCancellationRefund({
    appointmentId: params.appointmentId,
    requestId: params.requestId,
    adminUserId: params.adminUserId,
    refundStatus: params.refundStatus,
    amountSubunits: params.amountSubunits,
    currency: params.currency,
    providerRefundId: params.providerRefundId,
    adminNotes: params.notes,
  });
  await logAdminAction({
    adminUserId: params.adminUserId,
    actionType: `appointment_refund_${params.refundStatus}`,
    entityType: 'appointment',
    entityId: params.appointmentId,
    reason: params.notes,
    metadata: {
      request_id: params.requestId,
      refund_status: params.refundStatus,
      amount_subunits: params.amountSubunits,
      currency: params.currency,
      provider_refund_id: params.providerRefundId,
    },
  });
  invalidateAdminWorkspaceCache();

  return getAdminAppointmentDetail(params.appointmentId);
}
