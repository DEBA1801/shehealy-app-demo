import { supabaseServer } from '@/lib/supabase-server';
import { withTimeout } from '@/lib/withTimeout';
import { isMissingAppointmentsPricingColumnError } from '@/src/shared/lib/appointmentPricingSchema';
import {
  getLatestAppointmentPaymentSummary,
  getLatestAppointmentPaymentSummaryMap,
  captureAppointmentPaymentManually,
} from '@/src/shared/lib/payments/appointmentPayments';
import { getDoctorAppointmentDetailByUserId } from '@/src/shared/lib/doctors';
import { getUserDirectoryEntries } from '@/src/shared/lib/userDirectory';
import { getPatientProfileByUserId } from '@/src/features/patient/lib/patientAuth';
import type { DoctorConsultationMode } from '@/src/shared/lib/doctors';
import type { AppointmentPaymentSummary } from '@/src/shared/lib/payments/appointmentPayments';
import {
  getAdminAppointmentStatusFilterStatuses,
  type AdminAppointmentDetail,
  type AdminAppointmentListItem,
  type AdminAppointmentStatus,
  type AdminAppointmentStatusFilter,
  type AdminAppointmentSummary,
} from '@/src/features/admin/lib/adminAppointments';
import { buildManualPaymentCapturePayload } from '@/src/features/admin/lib/adminManualPayment';
import { logAdminAction } from '@/src/features/admin/lib/adminPortal';

type RawAdminAppointment = {
  id: string;
  patient_user_id: string;
  doctor_user_id: string;
  slot_id: string | null;
  starts_at: string;
  ends_at: string | null;
  mode: DoctorConsultationMode;
  status: AdminAppointmentStatus;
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
];

function baseAppointmentSelect(): string {
  return 'id, patient_user_id, doctor_user_id, slot_id, starts_at, ends_at, mode, status, booking_notes, booked_at, created_at, updated_at';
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
  const from = (params.page - 1) * params.limit;
  const to = from + params.limit - 1;

  let query = supabaseServer
    .from('appointments')
    .select(pricingAppointmentSelect(), { count: 'exact' });
  query = applyAppointmentStatusFilter(query, params.status)
    .order('starts_at', { ascending: false })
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
    .order('starts_at', { ascending: false })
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

async function countAppointmentsForFilter(
  status: AdminAppointmentStatusFilter
): Promise<number> {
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
  const userIds = rows.flatMap((row) => [row.patient_user_id, row.doctor_user_id]);
  const appointmentIds = rows.map((row) => row.id);
  const [directory, paymentsMap, doctorProfiles] = await Promise.all([
    getUserDirectoryEntries(userIds),
    getLatestAppointmentPaymentSummaryMap({ appointmentIds }),
    getDoctorSlugs(rows.map((row) => row.doctor_user_id)),
  ]);

  return rows.map((row) =>
    buildAppointmentListItem({
      row,
      payment: paymentsMap.get(row.id) ?? null,
      patientName: directory.get(row.patient_user_id)?.full_name?.trim() || 'Patient',
      patientEmail: directory.get(row.patient_user_id)?.email ?? null,
      doctorName: directory.get(row.doctor_user_id)?.full_name?.trim() || 'Doctor',
      doctorEmail: directory.get(row.doctor_user_id)?.email ?? null,
      doctorSlug: doctorProfiles.get(row.doctor_user_id)?.slug ?? null,
    })
  );
}

async function getDoctorSlugs(
  doctorUserIds: string[]
): Promise<Map<string, { slug: string | null }>> {
  const uniqueDoctorUserIds = [...new Set(doctorUserIds.filter(Boolean))];

  if (uniqueDoctorUserIds.length === 0) {
    return new Map();
  }

  const { data, error } = await withTimeout(
    (async () =>
      supabaseServer
        .from('doctor_profiles')
        .select('user_id, slug')
        .in('user_id', uniqueDoctorUserIds))(),
    8000
  );

  if (error) {
    throw new Error(error.message || 'Failed to load appointment doctor profiles.');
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
  patientName: string;
  patientEmail: string | null;
  doctorName: string;
  doctorEmail: string | null;
  doctorSlug: string | null;
}): AdminAppointmentListItem {
  return {
    id: params.row.id,
    patient: {
      user_id: params.row.patient_user_id,
      full_name: params.patientName,
      email: params.patientEmail,
    },
    doctor: {
      user_id: params.row.doctor_user_id,
      full_name: params.doctorName,
      email: params.doctorEmail,
      slug: params.doctorSlug,
    },
    starts_at: params.row.starts_at,
    ends_at: params.row.ends_at,
    consultation_mode: params.row.mode,
    status: params.row.status,
    booking_notes: params.row.booking_notes,
    created_at: params.row.created_at,
    updated_at: params.row.updated_at,
    final_price_amount:
      params.row.final_price_amount ?? params.row.price_amount ?? null,
    currency: params.row.currency ?? params.payment?.currency ?? null,
    discount_coupon_code:
      params.row.discount_coupon_code ?? params.payment?.discount_coupon_code ?? null,
    payment_status: params.payment?.status ?? null,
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
        .from('doctor_consultation_notes')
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
      message.includes("could not find the table 'public.doctor_consultation_notes'")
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

  const [directory, doctorDetail, patientProfile, payment, consultationNote, doctorSlugs] =
    await Promise.all([
      getUserDirectoryEntries([row.patient_user_id, row.doctor_user_id]),
      getDoctorAppointmentDetailByUserId(row.doctor_user_id),
      getPatientProfileByUserId(row.patient_user_id),
      getLatestAppointmentPaymentSummary({
        appointmentId: row.id,
        patientUserId: row.patient_user_id,
      }),
      getConsultationNote(row.id),
      getDoctorSlugs([row.doctor_user_id]),
    ]);
  const listItem = buildAppointmentListItem({
    row,
    payment,
    patientName: directory.get(row.patient_user_id)?.full_name?.trim() || 'Patient',
    patientEmail: directory.get(row.patient_user_id)?.email ?? null,
    doctorName:
      doctorDetail?.name ??
      directory.get(row.doctor_user_id)?.full_name?.trim() ??
      'Doctor',
    doctorEmail: directory.get(row.doctor_user_id)?.email ?? null,
    doctorSlug: doctorDetail?.slug ?? doctorSlugs.get(row.doctor_user_id)?.slug ?? null,
  });

  return {
    ...listItem,
    slot_id: row.slot_id,
    booked_at: row.booked_at,
    base_price_amount: row.base_price_amount ?? row.price_amount ?? null,
    discount_amount: row.discount_amount ?? null,
    discount_type: row.discount_type ?? null,
    discount_value: row.discount_value ?? null,
    payment,
    patient: {
      ...listItem.patient,
      created_at: patientProfile?.created_at ?? null,
      phone_number: patientProfile?.phone_number ?? null,
      gender: patientProfile?.gender ?? null,
      date_of_birth: patientProfile?.date_of_birth ?? null,
    },
    doctor: {
      ...listItem.doctor,
      title: doctorDetail?.title ?? null,
      specialization: doctorDetail?.specialization ?? null,
      experience_years: doctorDetail?.experienceYears ?? null,
      city: doctorDetail?.city ?? null,
      fee_amount: doctorDetail?.feeAmount ?? null,
      fee_currency: doctorDetail?.feeCurrency ?? null,
    },
    consultation_note: consultationNote,
  };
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
    targetUserId: captureResult.patientUserId,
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
