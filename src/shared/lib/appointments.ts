import { supabaseServer } from '@/lib/supabase-server';
import { withTimeout } from '@/lib/withTimeout';
import {
  queueAppointmentExceptionOpenedNotification,
  queueAppointmentRequestedNotification,
  queueAppointmentStatusChangedNotification,
  queueHealerHealieCancellationRequestedNotification,
  queueHealerAppointmentRequestedNotification,
  queueHealerAppointmentStatusChangedNotification,
  sendAdminWebhookNotification,
} from '@/src/shared/lib/notifications';
import { getUserDirectoryEntry } from '@/src/shared/lib/userDirectory';
import {
  canHealieRequestAppointmentCancellation,
  hasPendingHealieCancellationRequest,
  type AppointmentCancellationActor,
} from '@/src/shared/lib/appointmentCancellation';
import {
  createHealieAppointmentCancellationRequest,
  getPendingAppointmentCancellationRequest,
} from '@/src/shared/lib/appointmentCancellationRequests';
import {
  createHealerProfilePhotoProxyUrl,
  getHealerAppointmentDetailByUserId,
  invalidateHealerDirectoryCache,
  type HealerConsultationMode,
  type HealerEducationEntry,
} from '@/src/shared/lib/healers';
import {
  formatHealerDisplayName,
  type HealerSalutation,
} from '@/src/shared/lib/healerName';
import { invalidateAdminWorkspaceCache } from '@/src/features/admin/lib/adminPortal';
import { invalidateHealerWorkspaceCache } from '@/src/features/healer/lib/healerWorkspaceCache';
import { previewAppointmentCoupon } from '@/src/shared/lib/discountCoupons';
import { isMissingAppointmentsPricingColumnError } from '@/src/shared/lib/appointmentPricingSchema';
import type {
  BookingIntake,
  BookingPersonalSnapshot,
} from '@/src/features/healie/lib/healerBookingFlow';
import {
  createAppointmentPayment,
  expirePendingPaymentHolds,
  getLatestAppointmentPaymentSummary,
  type AppointmentPaymentSummary,
  type AppointmentPaymentCheckout,
} from '@/src/shared/lib/payments/appointmentPayments';
import { normalizeAppointmentPaymentCurrency } from '@/src/shared/lib/payments/currency';
import { enqueueAppointmentGoogleCalendarSyncFromStatusChange } from '@/src/shared/lib/googleCalendarSync';
import {
  ensureAppointmentVideoRoom,
  getConsultationUrlPathForAppointment,
  getVideoAccessStateForAppointment,
  shouldAttemptVideoRoomCreationForAppointment,
  type AppointmentVideoAccessState,
  type VideoConsultationAppointment,
} from '@/src/shared/lib/videoConsultations';

export type AppointmentStatus =
  | 'payment_pending'
  | 'requested'
  | 'confirmed'
  | 'completed'
  | 'cancelled'
  | 'no_show'
  | 'payment_failed'
  | 'payment_expired';

export type ConsultationChargeType = 'free' | 'paid';
export type AppointmentHistoryBucket = 'all' | 'upcoming' | 'past';

type AppointmentQueryOptions = {
  normalizeStatuses?: boolean;
};

export type AppointmentRecord = {
  id: string;
  healie_user_id: string;
  healer_user_id: string;
  healer_slug: string | null;
  healer_name: string;
  healer_photo_url: string | null;
  healer_title: string;
  slot_id: string | null;
  consultation_mode: HealerConsultationMode;
  price_amount: number | null;
  base_price_amount: number | null;
  discount_coupon_id: string | null;
  discount_coupon_code: string | null;
  discount_type: 'percentage' | 'flat' | null;
  discount_value: number | null;
  discount_amount: number | null;
  final_price_amount: number | null;
  currency: string | null;
  consultation_charge_type: ConsultationChargeType | null;
  starts_at: string;
  ends_at: string | null;
  status: AppointmentStatus;
  cancelled_by_role: AppointmentCancellationActor | null;
  healie_cancellation_requested_at: string | null;
  booking_notes: string | null;
  booking_intake: BookingIntake | null;
  personal_snapshot: BookingPersonalSnapshot | null;
  booked_at: string | null;
  created_at: string;
  updated_at: string;
};

export type CreateAppointmentResult = {
  appointment: AppointmentRecord;
  payment: AppointmentPaymentCheckout | null;
};

export type AppointmentDetail = {
  appointment: AppointmentRecord;
  payment: AppointmentPaymentSummary | null;
  video_access: AppointmentVideoAccessState;
  healer: {
    user_id: string;
    slug: string | null;
    name: string;
    title: string;
    specialization: string | null;
    experience_years: number | null;
    languages: string[];
    education: HealerEducationEntry[];
    consultation_modes: HealerConsultationMode[];
    city: string | null;
    bio: string | null;
    fee_amount: number | null;
    fee_currency: string | null;
  };
  consultation_note: {
    note_text: string | null;
    prescription_text: string | null;
    follow_up_plan: string | null;
    presenting_concern: string | null;
    clinical_observations: string | null;
    care_plan: string | null;
    follow_up_at: string | null;
    updated_at: string | null;
  } | null;
};

type RawAppointmentRecord = {
  id: string;
  healie_user_id: string;
  healer_user_id: string;
  slot_id: string | null;
  starts_at: string;
  ends_at: string | null;
  mode: HealerConsultationMode;
  price_amount: number | null;
  base_price_amount: number | null;
  discount_coupon_id: string | null;
  discount_coupon_code: string | null;
  discount_type: 'percentage' | 'flat' | null;
  discount_value: number | null;
  discount_amount: number | null;
  final_price_amount: number | null;
  currency: string | null;
  consultation_charge_type: ConsultationChargeType | null;
  status: AppointmentStatus;
  cancelled_by_role: AppointmentCancellationActor | null;
  healie_cancellation_requested_at: string | null;
  booking_notes: string | null;
  booking_intake: BookingIntake | null;
  personal_snapshot: BookingPersonalSnapshot | null;
  booked_at: string | null;
  created_at: string;
  updated_at: string;
};

type HealerProfileLookup = {
  user_id: string;
  slug: string;
  photo_path: string | null;
  salutation: HealerSalutation;
  years_experience: number | null;
  fee_amount: number | null;
  fee_currency: string | null;
};

type ProfileLookup = {
  id: string;
  full_name: string | null;
};

type SlotLookup = {
  id: string;
  healer_user_id: string;
  starts_at: string;
  ends_at: string;
  mode: HealerConsultationMode;
  status: string | null;
};

type RawAppointmentRecordWithoutPricing = Omit<
  RawAppointmentRecord,
  | 'price_amount'
  | 'base_price_amount'
  | 'discount_coupon_id'
  | 'discount_coupon_code'
  | 'discount_type'
  | 'discount_value'
  | 'discount_amount'
  | 'final_price_amount'
  | 'currency'
  | 'consultation_charge_type'
>;

type ConsultationNoteLookup = {
  appointment_id: string;
  note_text: string | null;
  prescription_text: string | null;
  follow_up_plan: string | null;
  presenting_concern: string | null;
  clinical_observations: string | null;
  care_plan: string | null;
  follow_up_at: string | null;
  prescription_status: 'draft' | 'finalized';
  finalized_at: string | null;
  prescription_sent_at: string | null;
  updated_at: string;
};

type PrescriptionEmailNotificationLookup = {
  payload: Record<string, unknown> | null;
  status: string | null;
  queue_status: string | null;
  sent_at: string | null;
  created_at: string;
  updated_at: string | null;
};

type OverdueAppointmentScope = {
  healieUserId?: string;
  healerUserId?: string;
  appointmentId?: string;
};

let appointmentsSupportPricingColumns = true;

function baseAppointmentsSelect(): string {
  return 'id, healie_user_id, healer_user_id:healer_user_id, slot_id, starts_at, ends_at, mode, status, cancelled_by_role, healie_cancellation_requested_at, booking_notes, booking_intake, personal_snapshot, booked_at, created_at, updated_at';
}

function pricingAppointmentsSelect(): string {
  return `${baseAppointmentsSelect()}, price_amount, base_price_amount, discount_coupon_id, discount_coupon_code, discount_type, discount_value, discount_amount, final_price_amount, currency, consultation_charge_type`;
}

function normalizeRawAppointmentRecord(
  entry: Omit<
    RawAppointmentRecord,
    | 'price_amount'
    | 'base_price_amount'
    | 'discount_coupon_id'
    | 'discount_coupon_code'
    | 'discount_type'
    | 'discount_value'
    | 'discount_amount'
    | 'final_price_amount'
    | 'currency'
    | 'consultation_charge_type'
  > &
    Partial<
      Pick<
        RawAppointmentRecord,
        | 'price_amount'
        | 'base_price_amount'
        | 'discount_coupon_id'
        | 'discount_coupon_code'
        | 'discount_type'
        | 'discount_value'
        | 'discount_amount'
        | 'final_price_amount'
        | 'currency'
        | 'consultation_charge_type'
      >
    >
): RawAppointmentRecord {
  return {
    ...entry,
    price_amount: entry.price_amount ?? null,
    base_price_amount: entry.base_price_amount ?? null,
    discount_coupon_id: entry.discount_coupon_id ?? null,
    discount_coupon_code: entry.discount_coupon_code ?? null,
    discount_type: entry.discount_type ?? null,
    discount_value: entry.discount_value ?? null,
    discount_amount: entry.discount_amount ?? null,
    final_price_amount: entry.final_price_amount ?? null,
    currency: entry.currency ?? null,
    consultation_charge_type: entry.consultation_charge_type ?? null,
    cancelled_by_role: entry.cancelled_by_role ?? null,
    healie_cancellation_requested_at:
      entry.healie_cancellation_requested_at ?? null,
    booking_intake: entry.booking_intake ?? null,
    personal_snapshot: entry.personal_snapshot ?? null,
  };
}

function appointmentRecordToVideoConsultationAppointment(
  appointment: AppointmentRecord
): VideoConsultationAppointment {
  return {
    id: appointment.id,
    healie_user_id: appointment.healie_user_id,
    healer_user_id: appointment.healer_user_id,
    mode: appointment.consultation_mode,
    status: appointment.status,
    starts_at: appointment.starts_at,
    ends_at: appointment.ends_at,
  };
}

function hasAppointmentPassed(params: {
  startsAt: string;
  endsAt: string | null;
  referenceTimeMs?: number;
}): boolean {
  const referenceTimeMs = params.referenceTimeMs ?? Date.now();
  const endsAtMs = params.endsAt ? new Date(params.endsAt).getTime() : Number.NaN;
  const startsAtMs = new Date(params.startsAt).getTime();

  if (Number.isFinite(endsAtMs)) {
    return endsAtMs < referenceTimeMs;
  }

  return Number.isFinite(startsAtMs) ? startsAtMs < referenceTimeMs : false;
}

async function markOverdueAppointmentsAsNoShowForScope(
  scope: OverdueAppointmentScope
): Promise<void> {
  let query = supabaseServer
    .from('appointments')
    .select(baseAppointmentsSelect())
    .in('status', ['requested', 'confirmed'])
    .lt('starts_at', new Date().toISOString());

  if (scope.healieUserId) {
    query = query.eq('healie_user_id', scope.healieUserId);
  }

  const providerUserId = scope.healerUserId ?? scope.healerUserId;

  if (providerUserId) {
    query = query.eq('healer_user_id', providerUserId);
  }

  if (scope.appointmentId) {
    query = query.eq('id', scope.appointmentId);
  }

  const { data, error } = await withTimeout((async () => query)(), 8000);

  if (error) {
    throw new Error(error.message || 'Failed to review overdue appointments.');
  }

  const overdueAppointments = ((data ?? []) as unknown as RawAppointmentRecordWithoutPricing[]).filter(
    (appointment) =>
      hasAppointmentPassed({
        startsAt: appointment.starts_at,
        endsAt: appointment.ends_at,
      })
  );

  if (overdueAppointments.length === 0) {
    return;
  }

  for (const appointment of overdueAppointments) {
    const { error: updateError } = await withTimeout(
      (async () =>
        supabaseServer
          .from('appointments')
          .update({
            status: 'no_show',
            updated_at: new Date().toISOString(),
          })
          .eq('id', appointment.id)
          .eq('status', appointment.status))(),
      8000
    );

    if (updateError) {
      throw new Error(updateError.message || 'Failed to update overdue appointment status.');
    }

    invalidateHealerWorkspaceCache(appointment.healer_user_id);
    invalidateAdminWorkspaceCache();
  }
}

export async function normalizeOverdueAppointmentsStatus(
  scope: OverdueAppointmentScope
): Promise<void> {
  const expiredPaymentHolds = await expirePendingPaymentHolds({
    appointmentId: scope.appointmentId,
  });

  if (expiredPaymentHolds.releasedHealerUserIds.length > 0) {
    invalidateHealerDirectoryCache();
  }

  await markOverdueAppointmentsAsNoShowForScope(scope);
}

function isMissingConsultationNotesTableError(error: {
  message?: string | null;
  details?: string | null;
} | null): boolean {
  const combinedMessage = `${error?.message ?? ''} ${error?.details ?? ''}`.toLowerCase();

  return combinedMessage.includes("could not find the table 'public.healer_consultation_notes'");
}

function isMissingEmailNotificationsTableError(error: {
  message?: string | null;
  details?: string | null;
} | null): boolean {
  const combinedMessage = `${error?.message ?? ''} ${error?.details ?? ''}`.toLowerCase();

  return combinedMessage.includes("could not find the table 'public.email_notifications'");
}

function getTrimmedString(value: unknown): string | null {
  return typeof value === 'string' && value.trim() ? value.trim() : null;
}

function hasText(value: string | null | undefined): boolean {
  return Boolean(value?.trim());
}

function formatPrescriptionTextFromMedicationPayload(medications: unknown): string | null {
  if (!Array.isArray(medications)) {
    return null;
  }

  const rows = medications
    .map((entry) => {
      if (!entry || typeof entry !== 'object') {
        return null;
      }

      const candidate = entry as Record<string, unknown>;
      const medicine = getTrimmedString(candidate.medicine) ?? '';
      const dosage = getTrimmedString(candidate.dosage) ?? '';
      const frequency = getTrimmedString(candidate.frequency) ?? '';
      const duration = getTrimmedString(candidate.duration) ?? '';

      if (![medicine, dosage, frequency, duration].some(Boolean)) {
        return null;
      }

      return [medicine, dosage, frequency, duration].join(' | ');
    })
    .filter((row): row is string => Boolean(row));

  return rows.length > 0 ? rows.join('\n') : null;
}

function getLatestTimestamp(values: Array<string | null | undefined>): string | null {
  const latestMs = values
    .map((value) => (value ? new Date(value).getTime() : Number.NaN))
    .filter(Number.isFinite)
    .sort((a, b) => b - a)[0];

  return latestMs === undefined ? null : new Date(latestMs).toISOString();
}

function getTimestampMs(value: string | null | undefined): number {
  if (!value) {
    return Number.NaN;
  }

  return new Date(value).getTime();
}

function preferText(
  primary: string | null | undefined,
  fallback: string | null | undefined
): string | null {
  return hasText(primary) ? primary ?? null : fallback ?? null;
}

function isDisplayableConsultationNote(
  note: AppointmentDetail['consultation_note']
): boolean {
  return Boolean(
    note &&
      [
        note.note_text,
        note.prescription_text,
        note.follow_up_plan,
        note.presenting_concern,
        note.clinical_observations,
        note.care_plan,
        note.follow_up_at,
      ].some(hasText)
  );
}

function consultationNoteFromPrescriptionEmail(
  entry: PrescriptionEmailNotificationLookup
): AppointmentDetail['consultation_note'] {
  const payload = entry.payload;

  if (!payload) {
    return null;
  }

  const consultationNote: AppointmentDetail['consultation_note'] = {
    note_text: getTrimmedString(payload.additional_notes),
    prescription_text: formatPrescriptionTextFromMedicationPayload(payload.medications),
    follow_up_plan: null,
    presenting_concern: getTrimmedString(payload.presenting_concern),
    clinical_observations: getTrimmedString(payload.clinical_observations),
    care_plan: getTrimmedString(payload.care_plan),
    follow_up_at: getTrimmedString(payload.follow_up_at),
    updated_at:
      getLatestTimestamp([entry.sent_at, entry.updated_at, entry.created_at]) ??
      entry.created_at,
  };

  return isDisplayableConsultationNote(consultationNote) ? consultationNote : null;
}

function mergeConsultationNotes(params: {
  consultationNote: ConsultationNoteLookup | null;
  prescriptionEmailNote: AppointmentDetail['consultation_note'];
}): AppointmentDetail['consultation_note'] {
  const current = params.consultationNote
    ? {
        note_text: params.consultationNote.note_text,
        prescription_text: params.consultationNote.prescription_text,
        follow_up_plan: params.consultationNote.follow_up_plan,
        presenting_concern: params.consultationNote.presenting_concern,
        clinical_observations: params.consultationNote.clinical_observations,
        care_plan: params.consultationNote.care_plan,
        follow_up_at: params.consultationNote.follow_up_at,
        updated_at: params.consultationNote.updated_at,
      }
    : null;

  if (!params.prescriptionEmailNote) {
    return current;
  }

  if (!current) {
    return params.prescriptionEmailNote;
  }

  const emailIsNewer =
    getTimestampMs(params.prescriptionEmailNote.updated_at) >
    getTimestampMs(current.updated_at);
  const primaryNote = emailIsNewer ? params.prescriptionEmailNote : current;
  const fallbackNote = emailIsNewer ? current : params.prescriptionEmailNote;

  return {
    note_text: preferText(primaryNote.note_text, fallbackNote.note_text),
    prescription_text: preferText(
      primaryNote.prescription_text,
      fallbackNote.prescription_text
    ),
    follow_up_plan: preferText(
      primaryNote.follow_up_plan,
      fallbackNote.follow_up_plan
    ),
    presenting_concern: preferText(
      primaryNote.presenting_concern,
      fallbackNote.presenting_concern
    ),
    clinical_observations: preferText(
      primaryNote.clinical_observations,
      fallbackNote.clinical_observations
    ),
    care_plan: preferText(primaryNote.care_plan, fallbackNote.care_plan),
    follow_up_at: primaryNote.follow_up_at ?? fallbackNote.follow_up_at,
    updated_at:
      getLatestTimestamp([current.updated_at, params.prescriptionEmailNote.updated_at]) ??
      current.updated_at,
  };
}

async function getConsultationNoteByAppointmentId(
  appointmentId: string
): Promise<ConsultationNoteLookup | null> {
  const { data, error } = await withTimeout(
    (async () =>
      supabaseServer
        .from('healer_consultation_notes')
        .select(
          'appointment_id, note_text, prescription_text, follow_up_plan, presenting_concern, clinical_observations, care_plan, follow_up_at, prescription_status, finalized_at, prescription_sent_at, updated_at'
        )
        .eq('appointment_id', appointmentId)
        .eq('prescription_status', 'finalized')
        .maybeSingle<ConsultationNoteLookup>())(),
    8000
  );

  if (error) {
    if (isMissingConsultationNotesTableError(error)) {
      return null;
    }

    throw new Error(error.message || 'Failed to load consultation notes.');
  }

  return data ?? null;
}

async function getLatestPrescriptionEmailNote(params: {
  appointmentId: string;
  healieUserId: string;
}): Promise<AppointmentDetail['consultation_note']> {
  const { data, error } = await withTimeout(
    (async () =>
      supabaseServer
        .from('email_notifications')
        .select('payload, status, queue_status, sent_at, created_at, updated_at')
        .eq('template_key', 'healie_prescription_pdf')
        .eq('recipient_user_id', params.healieUserId)
        .contains('payload', { appointment_id: params.appointmentId })
        .order('created_at', { ascending: false })
        .limit(10))(),
    8000
  );

  if (error) {
    if (isMissingEmailNotificationsTableError(error)) {
      return null;
    }

    throw new Error(error.message || 'Failed to load prescription history.');
  }

  const latestUsableNotification = (
    (data ?? []) as PrescriptionEmailNotificationLookup[]
  ).find((entry) => {
    const status = entry.queue_status ?? entry.status;

    return !status || !['cancelled', 'failed'].includes(status);
  });

  return latestUsableNotification
    ? consultationNoteFromPrescriptionEmail(latestUsableNotification)
    : null;
}

async function selectAppointmentsByUserId(userId: string): Promise<RawAppointmentRecord[]> {
  await normalizeOverdueAppointmentsStatus({ healieUserId: userId });

  if (appointmentsSupportPricingColumns) {
    const { data, error } = await withTimeout(
      (async () =>
        supabaseServer
          .from('appointments')
          .select(pricingAppointmentsSelect())
          .eq('healie_user_id', userId)
          .order('starts_at', { ascending: true }))(),
      8000
    );

    if (!error) {
      return ((data ?? []) as unknown as RawAppointmentRecord[]).map(
        normalizeRawAppointmentRecord
      );
    }

    if (!isMissingAppointmentsPricingColumnError(error)) {
      throw new Error(error.message || 'Failed to load appointments.');
    }

    appointmentsSupportPricingColumns = false;
  }

  const { data, error } = await withTimeout(
    (async () =>
      supabaseServer
        .from('appointments')
        .select(baseAppointmentsSelect())
        .eq('healie_user_id', userId)
        .order('starts_at', { ascending: true }))(),
    8000
  );

  if (error) {
    throw new Error(error.message || 'Failed to load appointments.');
  }

  return ((data ?? []) as unknown as RawAppointmentRecordWithoutPricing[]).map(
    normalizeRawAppointmentRecord
  );
}

function applyAppointmentHistoryBucket(
  query: any,
  bucket: AppointmentHistoryBucket,
  nowIso: string
) {
  if (bucket === 'upcoming') {
    return query
      .gte('starts_at', nowIso)
      .not('status', 'in', '(completed,cancelled,no_show,payment_failed,payment_expired)');
  }

  if (bucket === 'past') {
    return query.or(
      `status.in.(completed,cancelled,no_show,payment_failed,payment_expired),starts_at.lt.${nowIso}`
    );
  }

  return query;
}

async function selectAppointmentsPageByUserId(params: {
  userId: string;
  limit: number;
  offset?: number;
  bucket?: AppointmentHistoryBucket;
  normalizeStatuses?: boolean;
}): Promise<RawAppointmentRecord[]> {
  if (params.normalizeStatuses !== false) {
    await normalizeOverdueAppointmentsStatus({ healieUserId: params.userId });
  }

  const offset = params.offset ?? 0;
  const bucket = params.bucket ?? 'all';
  const nowIso = new Date().toISOString();
  const ascending = bucket === 'upcoming';

  if (appointmentsSupportPricingColumns) {
    let query = supabaseServer
      .from('appointments')
      .select(pricingAppointmentsSelect())
      .eq('healie_user_id', params.userId);

    query = applyAppointmentHistoryBucket(query, bucket, nowIso)
      .order('starts_at', { ascending })
      .range(offset, offset + params.limit - 1);

    const { data, error } = await withTimeout((async () => query)(), 8000);

    if (!error) {
      return ((data ?? []) as unknown as RawAppointmentRecord[]).map(
        normalizeRawAppointmentRecord
      );
    }

    if (!isMissingAppointmentsPricingColumnError(error)) {
      throw new Error(error.message || 'Failed to load appointments.');
    }

    appointmentsSupportPricingColumns = false;
  }

  let query = supabaseServer
    .from('appointments')
    .select(baseAppointmentsSelect())
    .eq('healie_user_id', params.userId);

  query = applyAppointmentHistoryBucket(query, bucket, nowIso)
    .order('starts_at', { ascending })
    .range(offset, offset + params.limit - 1);

  const { data, error } = await withTimeout((async () => query)(), 8000);

  if (error) {
    throw new Error(error.message || 'Failed to load appointments.');
  }

  return ((data ?? []) as unknown as RawAppointmentRecordWithoutPricing[]).map(
    normalizeRawAppointmentRecord
  );
}

export async function countAppointmentsByUserId(params: {
  userId: string;
  bucket?: AppointmentHistoryBucket;
  normalizeStatuses?: boolean;
}): Promise<number> {
  if (params.normalizeStatuses !== false) {
    await normalizeOverdueAppointmentsStatus({ healieUserId: params.userId });
  }

  const bucket = params.bucket ?? 'all';
  const nowIso = new Date().toISOString();

  let query = supabaseServer
    .from('appointments')
    .select('id', { count: 'exact', head: true })
    .eq('healie_user_id', params.userId);

  query = applyAppointmentHistoryBucket(query, bucket, nowIso);

  const { count, error } = await withTimeout((async () => query)(), 8000);

  if (error) {
    throw new Error(error.message || 'Failed to count appointments.');
  }

  return count ?? 0;
}

async function selectAppointmentById(params: {
  userId: string;
  appointmentId: string;
}): Promise<RawAppointmentRecord | null> {
  await normalizeOverdueAppointmentsStatus({
    healieUserId: params.userId,
    appointmentId: params.appointmentId,
  });

  if (appointmentsSupportPricingColumns) {
    const { data, error } = await withTimeout(
      (async () =>
        supabaseServer
          .from('appointments')
          .select(pricingAppointmentsSelect())
          .eq('id', params.appointmentId)
          .eq('healie_user_id', params.userId)
          .maybeSingle<RawAppointmentRecord>())(),
      8000
    );

    if (!error) {
      return data ? normalizeRawAppointmentRecord(data) : null;
    }

    if (!isMissingAppointmentsPricingColumnError(error)) {
      throw new Error(error.message || 'Failed to load the consultation.');
    }

    appointmentsSupportPricingColumns = false;
  }

  const { data, error } = await withTimeout(
    (async () =>
      supabaseServer
        .from('appointments')
        .select(baseAppointmentsSelect())
        .eq('id', params.appointmentId)
        .eq('healie_user_id', params.userId)
        .maybeSingle<RawAppointmentRecordWithoutPricing>())(),
    8000
  );

  if (error) {
    throw new Error(error.message || 'Failed to load the consultation.');
  }

  return data ? normalizeRawAppointmentRecord(data) : null;
}

async function insertAppointment(
  insertPayload: {
    slot_id: string;
    healer_user_id: string;
    healie_user_id: string;
    starts_at: string;
    ends_at: string;
    mode: HealerConsultationMode;
    price_amount: number | null;
    base_price_amount: number | null;
    discount_coupon_id: string | null;
    discount_coupon_code: string | null;
    discount_type: 'percentage' | 'flat' | null;
    discount_value: number | null;
    discount_amount: number | null;
    final_price_amount: number | null;
    currency: string | null;
    consultation_charge_type: ConsultationChargeType;
    status: AppointmentStatus;
    booking_notes: string | null;
    booking_intake: BookingIntake | null;
    personal_snapshot: BookingPersonalSnapshot | null;
    booked_at: string;
    created_by_user_id: string;
  }
): Promise<RawAppointmentRecord> {
  const { healer_user_id: healerUserId, ...appointmentInsertBasePayload } = insertPayload;
  const appointmentInsertPayload = {
    ...appointmentInsertBasePayload,
    healer_user_id: healerUserId,
  };

  if (appointmentsSupportPricingColumns) {
    const { data, error } = await withTimeout(
      (async () =>
        supabaseServer
          .from('appointments')
          .insert(appointmentInsertPayload)
          .select(pricingAppointmentsSelect())
          .single<RawAppointmentRecord>())(),
      8000
    );

    if (!error && data) {
      return normalizeRawAppointmentRecord(data);
    }

    if (error && !isMissingAppointmentsPricingColumnError(error)) {
      if (error.code === '23505') {
        throw new Error('This slot has already been booked. Please choose another slot.');
      }

      throw new Error(error.message || 'Failed to create the appointment.');
    }

    appointmentsSupportPricingColumns = false;
  }

  const fallbackPayload = {
    slot_id: insertPayload.slot_id,
    healer_user_id: insertPayload.healer_user_id,
    healie_user_id: insertPayload.healie_user_id,
    starts_at: insertPayload.starts_at,
    ends_at: insertPayload.ends_at,
    mode: insertPayload.mode,
    status: insertPayload.status,
    booking_notes: insertPayload.booking_notes,
    booking_intake: insertPayload.booking_intake,
    personal_snapshot: insertPayload.personal_snapshot,
    booked_at: insertPayload.booked_at,
    created_by_user_id: insertPayload.created_by_user_id,
  };

  const { data, error } = await withTimeout(
    (async () =>
      supabaseServer
        .from('appointments')
        .insert(fallbackPayload)
        .select(baseAppointmentsSelect())
        .single<RawAppointmentRecordWithoutPricing>())(),
    8000
  );

  if (error) {
    if (error.code === '23505') {
      throw new Error('This slot has already been booked. Please choose another slot.');
    }

    throw new Error(error.message || 'Failed to create the appointment.');
  }

  return normalizeRawAppointmentRecord(data);
}

async function updateAppointmentStatusRecord(params: {
  appointmentId: string;
  userId: string;
  status: AppointmentStatus;
  cancelledByRole?: AppointmentCancellationActor | null;
  healieCancellationRequestedAt?: string | null;
}): Promise<RawAppointmentRecord> {
  const updatePayload: Record<string, string | null> = {
    status: params.status,
    updated_at: new Date().toISOString(),
  };

  if (params.cancelledByRole !== undefined) {
    updatePayload.cancelled_by_role = params.cancelledByRole;
  }

  if (params.healieCancellationRequestedAt !== undefined) {
    updatePayload.healie_cancellation_requested_at =
      params.healieCancellationRequestedAt;
  }

  if (appointmentsSupportPricingColumns) {
    const { data, error } = await withTimeout(
      (async () =>
        supabaseServer
          .from('appointments')
          .update(updatePayload)
          .eq('id', params.appointmentId)
          .eq('healie_user_id', params.userId)
          .select(pricingAppointmentsSelect())
          .single<RawAppointmentRecord>())(),
      8000
    );

    if (!error && data) {
      return normalizeRawAppointmentRecord(data);
    }

    if (error && !isMissingAppointmentsPricingColumnError(error)) {
      throw new Error(error.message || 'Failed to update the appointment.');
    }

    appointmentsSupportPricingColumns = false;
  }

  const { data, error } = await withTimeout(
    (async () =>
      supabaseServer
        .from('appointments')
        .update(updatePayload)
        .eq('id', params.appointmentId)
        .eq('healie_user_id', params.userId)
        .select(baseAppointmentsSelect())
        .single<RawAppointmentRecordWithoutPricing>())(),
    8000
  );

  if (error) {
    throw new Error(error.message || 'Failed to update the appointment.');
  }

  return normalizeRawAppointmentRecord(data);
}

async function enrichAppointments(
  rawAppointments: RawAppointmentRecord[]
): Promise<AppointmentRecord[]> {
  const healerIds = [...new Set(rawAppointments.map((entry) => entry.healer_user_id))];

  const [healerProfilesResult, profilesResult] = await Promise.all([
    healerIds.length > 0
      ? withTimeout(
          (async () =>
            supabaseServer
              .from('healer_profiles')
              .select('user_id, slug, photo_path, salutation, years_experience, fee_amount, fee_currency')
              .in('user_id', healerIds))(),
          8000
        )
      : Promise.resolve({ data: [], error: null }),
    healerIds.length > 0
      ? withTimeout(
          (async () =>
            supabaseServer.from('profiles').select('id, full_name').in('id', healerIds))(),
          8000
        )
      : Promise.resolve({ data: [], error: null }),
  ]);

  if (healerProfilesResult.error) {
    throw new Error(healerProfilesResult.error.message || 'Failed to load healer profiles.');
  }

  if (profilesResult.error) {
    throw new Error(profilesResult.error.message || 'Failed to load healer names.');
  }

  const healerProfileMap = new Map(
    ((healerProfilesResult.data ?? []) as HealerProfileLookup[]).map((entry) => [
      entry.user_id,
      entry,
    ])
  );

  const profileMap = new Map(
    ((profilesResult.data ?? []) as ProfileLookup[]).map((entry) => [entry.id, entry])
  );

  return rawAppointments.map<AppointmentRecord>((entry) => {
    const healerProfile = healerProfileMap.get(entry.healer_user_id);
    const profile = profileMap.get(entry.healer_user_id);

    return {
      id: entry.id,
      healie_user_id: entry.healie_user_id,
      healer_user_id: entry.healer_user_id,
      healer_slug: healerProfile?.slug ?? null,
      healer_name: formatHealerDisplayName(
        profile?.full_name,
        undefined,
        healerProfile?.salutation,
      ),
      healer_photo_url: healerProfile
        ? createHealerProfilePhotoProxyUrl(healerProfile.slug, healerProfile.photo_path)
        : null,
      healer_title: healerProfile?.years_experience
        ? `Verified healer • ${healerProfile.years_experience} years`
        : 'Verified healer',
      slot_id: entry.slot_id,
      consultation_mode: entry.mode,
      price_amount: entry.price_amount,
      base_price_amount: entry.base_price_amount,
      discount_coupon_id: entry.discount_coupon_id,
      discount_coupon_code: entry.discount_coupon_code,
      discount_type: entry.discount_type,
      discount_value: entry.discount_value,
      discount_amount: entry.discount_amount,
      final_price_amount: entry.final_price_amount,
      currency: entry.currency,
      consultation_charge_type: entry.consultation_charge_type,
      starts_at: entry.starts_at,
      ends_at: entry.ends_at,
      status: entry.status,
      cancelled_by_role: entry.cancelled_by_role,
      healie_cancellation_requested_at:
        entry.healie_cancellation_requested_at,
      booking_notes: entry.booking_notes,
      booking_intake: entry.booking_intake,
      personal_snapshot: entry.personal_snapshot,
      booked_at: entry.booked_at,
      created_at: entry.created_at,
      updated_at: entry.updated_at,
    };
  });
}

export async function listAppointmentsByUserId(
  userId: string
): Promise<AppointmentRecord[]> {
  const data = await selectAppointmentsByUserId(userId);
  return enrichAppointments(data);
}

export async function listAppointmentsPageByUserId(params: {
  userId: string;
  limit: number;
  offset?: number;
  bucket?: AppointmentHistoryBucket;
  options?: AppointmentQueryOptions;
}): Promise<AppointmentRecord[]> {
  const data = await selectAppointmentsPageByUserId({
    ...params,
    normalizeStatuses: params.options?.normalizeStatuses,
  });
  return enrichAppointments(data);
}

export async function getAppointmentById(params: {
  userId: string;
  appointmentId: string;
}): Promise<AppointmentDetail> {
  const data = await selectAppointmentById(params);

  if (!data) {
    throw new Error('The requested appointment could not be found.');
  }

  const [appointment] = await enrichAppointments([data]);
  const [healer, consultationNote, prescriptionEmailNote, payment] = await Promise.all([
    getHealerAppointmentDetailByUserId(appointment.healer_user_id),
    getConsultationNoteByAppointmentId(appointment.id),
    getLatestPrescriptionEmailNote({
      appointmentId: appointment.id,
      healieUserId: appointment.healie_user_id,
    }),
    getLatestAppointmentPaymentSummary({
      appointmentId: appointment.id,
      healieUserId: appointment.healie_user_id,
    }),
  ]);
  const mergedConsultationNote = mergeConsultationNotes({
    consultationNote,
    prescriptionEmailNote,
  });

  return {
    appointment,
    payment,
    video_access: getVideoAccessStateForAppointment({
      appointment: appointmentRecordToVideoConsultationAppointment(appointment),
      role: 'healie',
    }),
    healer: {
      user_id: appointment.healer_user_id,
      slug: healer?.slug ?? appointment.healer_slug,
      name: appointment.healer_name,
      title: healer?.title ?? appointment.healer_title,
      specialization: healer?.specialization ?? null,
      experience_years: healer?.experienceYears ?? null,
      languages: healer?.languages ?? [],
      education: healer?.education ?? [],
      consultation_modes: healer?.consultationModes ?? [appointment.consultation_mode],
      city: healer?.city ?? null,
      bio: healer?.bio ?? null,
      fee_amount:
        appointment.base_price_amount ?? appointment.price_amount ?? healer?.feeAmount ?? null,
      fee_currency:
        appointment.currency ?? healer?.feeCurrency ?? null,
    },
    consultation_note: mergedConsultationNote,
  };
}

export async function createAppointment(params: {
  userId: string;
  healerUserId: string;
  slotId: string;
  bookingNotes?: string | null;
  bookingIntake: BookingIntake;
  personalSnapshot: BookingPersonalSnapshot;
  couponCode?: string | null;
  healieName: string;
  healieEmail?: string | null;
  healiePhone?: string | null;
}): Promise<CreateAppointmentResult> {
  const expiredPaymentHolds = await expirePendingPaymentHolds();

  if (expiredPaymentHolds.releasedHealerUserIds.length > 0) {
    invalidateHealerDirectoryCache();
  }

  const { data: slot, error: slotError } = await withTimeout(
    (async () =>
      supabaseServer
        .from('healer_availability_slots')
        .select('id, healer_user_id:healer_user_id, starts_at, ends_at, mode, status')
        .eq('id', params.slotId)
        .eq('healer_user_id', params.healerUserId)
        .maybeSingle<SlotLookup>())(),
    8000
  );

  if (slotError) {
    throw new Error(slotError.message || 'Failed to load the selected slot.');
  }

  if (!slot) {
    throw new Error('The selected slot was not found for this healer.');
  }

  if (slot.status !== 'available') {
    throw new Error('The selected slot is no longer available.');
  }

  const { data: conflictingHealieBooking, error: conflictingHealieBookingError } =
    await withTimeout(
      (async () =>
        supabaseServer
          .from('appointments')
          .select('id')
          .eq('healie_user_id', params.userId)
          .eq('starts_at', slot.starts_at)
          .in('status', ['payment_pending', 'requested', 'confirmed'])
          .limit(1)
          .maybeSingle<{ id: string }>())(),
      8000
    );

  if (conflictingHealieBookingError) {
    throw new Error(
      conflictingHealieBookingError.message || 'Failed to validate your booking.'
    );
  }

  if (conflictingHealieBooking?.id) {
    throw new Error('You already have a consultation booked at this time.');
  }

  const { data: healerProfile, error: healerProfileError } = await withTimeout(
    (async () =>
      supabaseServer
        .from('healer_profiles')
        .select('user_id, fee_amount, fee_currency')
        .eq('user_id', params.healerUserId)
        .maybeSingle<Pick<HealerProfileLookup, 'user_id' | 'fee_amount' | 'fee_currency'>>())(),
    8000
  );

  if (healerProfileError) {
    throw new Error(healerProfileError.message || 'Failed to load healer pricing.');
  }

  const normalizedPriceAmount = healerProfile?.fee_amount ?? null;
  const normalizedCurrency = normalizeAppointmentPaymentCurrency(
    healerProfile?.fee_currency
  );
  const couponPreview =
    params.couponCode && normalizedPriceAmount && normalizedPriceAmount > 0
      ? await previewAppointmentCoupon({
          healieUserId: params.userId,
          healerUserId: params.healerUserId,
          slotId: params.slotId,
          couponCode: params.couponCode,
        })
      : null;

  if (couponPreview && !couponPreview.valid) {
    throw new Error(couponPreview.error);
  }

  const finalPriceAmount =
    couponPreview?.valid ? couponPreview.finalAmount : normalizedPriceAmount;
  const consultationChargeType: ConsultationChargeType =
    finalPriceAmount && finalPriceAmount > 0 ? 'paid' : 'free';

  const insertPayload = {
    slot_id: slot.id,
    healer_user_id: slot.healer_user_id,
    healie_user_id: params.userId,
    starts_at: slot.starts_at,
    ends_at: slot.ends_at,
    mode: slot.mode,
    price_amount: finalPriceAmount,
    base_price_amount: normalizedPriceAmount,
    discount_coupon_id: couponPreview?.valid ? couponPreview.couponId : null,
    discount_coupon_code: couponPreview?.valid ? couponPreview.couponCode : null,
    discount_type: couponPreview?.valid ? couponPreview.discountType : null,
    discount_value: couponPreview?.valid ? couponPreview.discountValue : null,
    discount_amount: couponPreview?.valid ? couponPreview.discountAmount : null,
    final_price_amount: finalPriceAmount,
    currency: normalizedCurrency,
    consultation_charge_type: consultationChargeType,
    status: consultationChargeType === 'paid' ? 'payment_pending' as const : 'confirmed' as const,
    booking_notes: params.bookingNotes?.trim() || null,
    booking_intake: params.bookingIntake,
    personal_snapshot: params.personalSnapshot,
    booked_at: new Date().toISOString(),
    created_by_user_id: params.userId,
  };

  const data = await insertAppointment(insertPayload);

  const { error: slotUpdateError } = await withTimeout(
    (async () =>
      supabaseServer
        .from('healer_availability_slots')
        .update({ status: 'booked' })
        .eq('id', slot.id)
        .eq('healer_user_id', slot.healer_user_id)
        .eq('status', 'available'))(),
    8000
  );

  if (slotUpdateError) {
    throw new Error(
      slotUpdateError.message || 'Appointment was created, but the slot could not be updated.'
    );
  }

  invalidateHealerDirectoryCache();
  const enriched = await enrichAppointments([data]);
  const createdAppointment = enriched[0];
  invalidateHealerWorkspaceCache(createdAppointment.healer_user_id);
  invalidateAdminWorkspaceCache();

  if (consultationChargeType === 'paid') {
    try {
      const payment = await createAppointmentPayment({
        appointmentId: createdAppointment.id,
        healieUserId: createdAppointment.healie_user_id,
        healerUserId: createdAppointment.healer_user_id,
        healieName: params.healieName,
        healieEmail: params.healieEmail ?? null,
        healiePhone: params.healiePhone ?? null,
        healerName: createdAppointment.healer_name,
        amount: finalPriceAmount ?? 0,
        baseAmount: normalizedPriceAmount,
        discountAmount: couponPreview?.valid ? couponPreview.discountAmount : null,
        discountCouponId: couponPreview?.valid ? couponPreview.couponId : null,
        discountCouponCode: couponPreview?.valid ? couponPreview.couponCode : null,
        currency: normalizedCurrency,
      });

      return {
        appointment: createdAppointment,
        payment,
      };
    } catch (paymentError) {
      const { error: appointmentCleanupError } = await withTimeout(
        (async () =>
          supabaseServer
            .from('appointments')
            .update({
              status: 'payment_failed',
              updated_at: new Date().toISOString(),
            })
            .eq('id', createdAppointment.id)
            .eq('status', 'payment_pending'))(),
        8000
      );
      const { error: slotCleanupError } = await withTimeout(
        (async () =>
          supabaseServer
            .from('healer_availability_slots')
            .update({ status: 'available' })
            .eq('id', slot.id)
            .eq('healer_user_id', slot.healer_user_id))(),
        8000
      );

      if (appointmentCleanupError) {
        console.error('Failed to mark appointment payment setup as failed.', {
          appointmentId: createdAppointment.id,
          error: appointmentCleanupError.message,
        });
      }

      if (slotCleanupError) {
        console.error('Failed to release slot after payment setup failed.', {
          appointmentId: createdAppointment.id,
          slotId: slot.id,
          error: slotCleanupError.message,
        });
      }

      invalidateHealerDirectoryCache();
      invalidateHealerWorkspaceCache(createdAppointment.healer_user_id);
      invalidateAdminWorkspaceCache();

      throw paymentError;
    }
  }

  if (couponPreview?.valid) {
    const redemptionInsert = await withTimeout(
      (async () =>
        supabaseServer.from('discount_coupon_redemptions').insert({
          coupon_id: couponPreview.couponId,
          healie_user_id: params.userId,
          appointment_id: createdAppointment.id,
          coupon_code: couponPreview.couponCode,
          discount_type: couponPreview.discountType,
          discount_value: couponPreview.discountValue,
          base_amount: couponPreview.baseAmount,
          discount_amount: couponPreview.discountAmount,
          final_amount: couponPreview.finalAmount,
          currency: couponPreview.currency,
        }))(),
      8000
    );

    if (redemptionInsert.error && redemptionInsert.error.code !== '23505') {
      throw new Error(
        redemptionInsert.error.message || 'Failed to record coupon redemption.'
      );
    }
  }

  const videoAppointment = appointmentRecordToVideoConsultationAppointment(
    createdAppointment
  );

  if (shouldAttemptVideoRoomCreationForAppointment(videoAppointment)) {
    try {
      await ensureAppointmentVideoRoom(createdAppointment.id);
    } catch (videoRoomError) {
      console.error('Failed to prepare appointment video room.', {
        appointmentId: createdAppointment.id,
        error:
          videoRoomError instanceof Error
            ? videoRoomError.message
            : 'Unknown video room error.',
      });
    }
  }

  if (createdAppointment.status === 'confirmed') {
    try {
      await queueAppointmentStatusChangedNotification({
        appointmentId: createdAppointment.id,
        healieUserId: createdAppointment.healie_user_id,
        healerName: createdAppointment.healer_name,
        startsAt: createdAppointment.starts_at,
        consultationMode: createdAppointment.consultation_mode,
        previousStatus: 'requested',
        nextStatus: 'confirmed',
      });
      await queueHealerAppointmentStatusChangedNotification({
        appointmentId: createdAppointment.id,
        healerUserId: createdAppointment.healer_user_id,
        healieUserId: createdAppointment.healie_user_id,
        healerName: createdAppointment.healer_name,
        healieName: params.healieName,
        startsAt: createdAppointment.starts_at,
        consultationMode: createdAppointment.consultation_mode,
        previousStatus: 'requested',
        nextStatus: 'confirmed',
      });
      await enqueueAppointmentGoogleCalendarSyncFromStatusChange({
        appointmentId: createdAppointment.id,
        healerUserId: createdAppointment.healer_user_id,
        previousStatus: 'requested',
        nextStatus: 'confirmed',
      });
      await sendAdminWebhookNotification({
        appointmentId: createdAppointment.id,
        healieUserId: createdAppointment.healie_user_id,
        healerUserId: createdAppointment.healer_user_id,
        healerName: createdAppointment.healer_name,
        startsAt: createdAppointment.starts_at,
        consultationMode: createdAppointment.consultation_mode,
      });
    } catch (notificationError) {
      console.error('Failed to queue appointment confirmed notifications and sync.', {
        appointmentId: createdAppointment.id,
        error:
          notificationError instanceof Error
            ? notificationError.message
            : 'Unknown notification error.',
      });
    }
  } else if (createdAppointment.status !== 'payment_pending') {
    try {
      await queueAppointmentRequestedNotification({
        appointmentId: createdAppointment.id,
        healieUserId: createdAppointment.healie_user_id,
        healerUserId: createdAppointment.healer_user_id,
        healerName: createdAppointment.healer_name,
        startsAt: createdAppointment.starts_at,
        consultationMode: createdAppointment.consultation_mode,
        appointmentStatus: createdAppointment.status,
        consultationUrlPath: getConsultationUrlPathForAppointment({
          appointment: videoAppointment,
          role: 'healie',
        }),
      });
      await queueHealerAppointmentRequestedNotification({
        appointmentId: createdAppointment.id,
        healerUserId: createdAppointment.healer_user_id,
        healieUserId: createdAppointment.healie_user_id,
        healerName: createdAppointment.healer_name,
        healieName: null,
        startsAt: createdAppointment.starts_at,
        consultationMode: createdAppointment.consultation_mode,
        appointmentStatus: createdAppointment.status,
        consultationUrlPath: getConsultationUrlPathForAppointment({
          appointment: videoAppointment,
          role: 'healer',
        }),
      });
    } catch (notificationError) {
      console.error('Failed to queue appointment requested notification.', {
        appointmentId: createdAppointment.id,
        error:
          notificationError instanceof Error
            ? notificationError.message
            : 'Unknown notification error.',
      });
    }
  }

  return {
    appointment: createdAppointment,
    payment: null,
  };
}

export async function cancelAppointment(params: {
  userId: string;
  appointmentId: string;
  cancelledByRole?: AppointmentCancellationActor;
}): Promise<AppointmentRecord> {
  const appointment = await selectAppointmentById({
    userId: params.userId,
    appointmentId: params.appointmentId,
  });

  if (!appointment) {
    throw new Error('The requested appointment could not be found.');
  }

  if (!['payment_pending', 'requested', 'confirmed'].includes(appointment.status)) {
    throw new Error('Only pending, requested, or confirmed consultations can be cancelled.');
  }

  if (new Date(appointment.starts_at).getTime() <= Date.now()) {
    throw new Error('This consultation cannot be cancelled because it has already started.');
  }

  const updatedAppointment = await updateAppointmentStatusRecord({
    appointmentId: appointment.id,
    userId: params.userId,
    status: 'cancelled',
    cancelledByRole: params.cancelledByRole ?? 'healie',
    healieCancellationRequestedAt: null,
  });

  if (appointment.slot_id) {
    const { error: slotUpdateError } = await withTimeout(
      (async () =>
        supabaseServer
          .from('healer_availability_slots')
          .update({ status: 'available' })
          .eq('id', appointment.slot_id)
          .eq('healer_user_id', appointment.healer_user_id))(),
      8000
    );

    if (slotUpdateError) {
      throw new Error(
        slotUpdateError.message ||
          'Consultation was cancelled, but the slot could not be reopened.'
      );
    }
  }

  invalidateHealerDirectoryCache();
  const enriched = await enrichAppointments([updatedAppointment]);
  const cancelledAppointment = enriched[0];
  invalidateHealerWorkspaceCache(cancelledAppointment.healer_user_id);
  invalidateAdminWorkspaceCache();

  try {
    await queueAppointmentStatusChangedNotification({
      appointmentId: cancelledAppointment.id,
      healieUserId: cancelledAppointment.healie_user_id,
      healerName: cancelledAppointment.healer_name,
      startsAt: cancelledAppointment.starts_at,
      consultationMode: cancelledAppointment.consultation_mode,
      previousStatus: appointment.status,
      nextStatus: cancelledAppointment.status,
    });
    await queueHealerAppointmentStatusChangedNotification({
      appointmentId: cancelledAppointment.id,
      healerUserId: cancelledAppointment.healer_user_id,
      healieUserId: cancelledAppointment.healie_user_id,
      healerName: cancelledAppointment.healer_name,
      startsAt: cancelledAppointment.starts_at,
      consultationMode: cancelledAppointment.consultation_mode,
      previousStatus: appointment.status,
      nextStatus: cancelledAppointment.status,
    });
  } catch (notificationError) {
    console.error('Failed to queue appointment status notification.', {
      appointmentId: cancelledAppointment.id,
      error:
        notificationError instanceof Error
          ? notificationError.message
          : 'Unknown notification error.',
    });
  }

  try {
    await enqueueAppointmentGoogleCalendarSyncFromStatusChange({
      appointmentId: cancelledAppointment.id,
      healerUserId: cancelledAppointment.healer_user_id,
      previousStatus: appointment.status,
      nextStatus: cancelledAppointment.status,
    });
  } catch (calendarSyncError) {
    console.error('Failed to queue Google Calendar cancellation sync.', {
      appointmentId: cancelledAppointment.id,
      error:
        calendarSyncError instanceof Error
          ? calendarSyncError.message
          : 'Unknown Google Calendar sync error.',
    });
  }

  return cancelledAppointment;
}

export async function requestAppointmentCancellation(params: {
  userId: string;
  appointmentId: string;
}): Promise<AppointmentRecord> {
  const appointment = await selectAppointmentById({
    userId: params.userId,
    appointmentId: params.appointmentId,
  });

  if (!appointment) {
    throw new Error('The requested appointment could not be found.');
  }

  if (
    hasPendingHealieCancellationRequest({
      status: appointment.status,
      healie_cancellation_requested_at:
        appointment.healie_cancellation_requested_at,
    })
  ) {
    await createHealieAppointmentCancellationRequest({
      appointment,
      requestedAt:
        appointment.healie_cancellation_requested_at ?? new Date().toISOString(),
    });
    const enrichedAppointment = await enrichAppointments([appointment]);
    return enrichedAppointment[0];
  }

  const pendingRequest = await getPendingAppointmentCancellationRequest(
    appointment.id
  );

  if (pendingRequest) {
    const updatedAppointment = await updateAppointmentStatusRecord({
      appointmentId: appointment.id,
      userId: params.userId,
      status: appointment.status,
      healieCancellationRequestedAt: pendingRequest.requested_at,
    });
    const enrichedAppointment = await enrichAppointments([updatedAppointment]);
    return enrichedAppointment[0];
  }

  if (
    !canHealieRequestAppointmentCancellation({
      status: appointment.status,
      starts_at: appointment.starts_at,
      healie_cancellation_requested_at:
        appointment.healie_cancellation_requested_at,
    })
  ) {
    if (
      !['payment_pending', 'requested', 'confirmed'].includes(appointment.status)
    ) {
      throw new Error(
        'Only pending, requested, or confirmed consultations can be requested for cancellation.'
      );
    }

    throw new Error(
      'This consultation can no longer be requested for cancellation because it has already started.'
    );
  }

  const requestTimestamp = new Date().toISOString();
  const updatedAppointment = await updateAppointmentStatusRecord({
    appointmentId: appointment.id,
    userId: params.userId,
    status: appointment.status,
    healieCancellationRequestedAt: requestTimestamp,
  });
  await createHealieAppointmentCancellationRequest({
    appointment,
    requestedAt: requestTimestamp,
  });

  invalidateAdminWorkspaceCache();
  const enriched = await enrichAppointments([updatedAppointment]);
  const requestedAppointment = enriched[0];
  const healieName =
    (await getUserDirectoryEntry(requestedAppointment.healie_user_id))?.full_name?.trim() ||
    'SheHealy healie';

  try {
    await queueHealerHealieCancellationRequestedNotification({
      appointmentId: requestedAppointment.id,
      healerUserId: requestedAppointment.healer_user_id,
      healieName,
      startsAt: requestedAppointment.starts_at,
      consultationMode: requestedAppointment.consultation_mode,
      requestedAt: requestTimestamp,
    });
    await queueAppointmentExceptionOpenedNotification({
      appointmentId: requestedAppointment.id,
      caseUpdatedAt: requestTimestamp,
      summary:
        'Healie requested cancellation. Review payment and refund handling before cancelling the appointment.',
    });
  } catch (notificationError) {
    console.error('Failed to queue appointment cancellation request alert.', {
      appointmentId: requestedAppointment.id,
      error:
        notificationError instanceof Error
          ? notificationError.message
          : 'Unknown notification error.',
    });
  }

  return requestedAppointment;
}
