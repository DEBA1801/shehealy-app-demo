import { supabaseServer } from '@/lib/supabase-server';
import { withTimeout } from '@/lib/withTimeout';
import type {
  AdminAppointmentCancellationActor,
  AdminAppointmentCancellationRequestDetail,
  AdminAppointmentCancellationRequestEvent,
  AdminAppointmentCancellationRequestStatus,
  AdminAppointmentRefundRecord,
  AdminAppointmentRefundStatus,
} from '@/src/features/admin/lib/adminAppointments';

export type AppointmentCancellationRequestRecord = {
  id: string;
  appointment_id: string;
  patient_user_id: string;
  doctor_user_id: string;
  requested_by_role: Exclude<AdminAppointmentCancellationActor, 'system'>;
  requested_by_user_id: string | null;
  request_reason: string | null;
  status: AdminAppointmentCancellationRequestStatus;
  admin_decision_reason: string | null;
  admin_notes: string | null;
  reviewed_by_admin_user_id: string | null;
  reviewed_at: string | null;
  requested_at: string;
  created_at: string;
  updated_at: string;
};

type AppointmentCancellationRequestInput = {
  id: string;
  patient_user_id: string;
  doctor_user_id: string;
};

type CancellationRequestEventType =
  | 'request_created'
  | 'request_updated'
  | 'admin_viewed'
  | 'admin_note_added'
  | 'request_approved'
  | 'request_declined'
  | 'request_withdrawn'
  | 'refund_marked_not_required'
  | 'refund_initiated'
  | 'refund_completed'
  | 'refund_failed'
  | 'appointment_cancelled'
  | 'patient_notified'
  | 'doctor_notified';

const CANCELLATION_REQUEST_SELECT =
  'id, appointment_id, patient_user_id, doctor_user_id, requested_by_role, requested_by_user_id, request_reason, status, admin_decision_reason, admin_notes, reviewed_by_admin_user_id, reviewed_at, requested_at, created_at, updated_at';

const CANCELLATION_EVENT_SELECT =
  'id, request_id, appointment_id, actor_user_id, actor_role, event_type, event_note, metadata, created_at';

const REFUND_RECORD_SELECT =
  'id, request_id, appointment_id, payment_id, refund_status, amount_subunits, currency, provider, provider_refund_id, admin_notes, processed_at, created_at, updated_at';

function normalizeRequest(row: AppointmentCancellationRequestRecord): AppointmentCancellationRequestRecord {
  return {
    ...row,
    requested_by_user_id: row.requested_by_user_id ?? null,
    request_reason: row.request_reason ?? null,
    admin_decision_reason: row.admin_decision_reason ?? null,
    admin_notes: row.admin_notes ?? null,
    reviewed_by_admin_user_id: row.reviewed_by_admin_user_id ?? null,
    reviewed_at: row.reviewed_at ?? null,
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value && typeof value === 'object');
}

function getErrorText(error: unknown): string {
  if (!isRecord(error)) {
    return error instanceof Error ? error.message : '';
  }

  return [
    typeof error.message === 'string' ? error.message : '',
    typeof error.details === 'string' ? error.details : '',
    typeof error.hint === 'string' ? error.hint : '',
    typeof error.code === 'string' ? error.code : '',
  ]
    .join(' ')
    .toLowerCase();
}

export function isMissingAppointmentCancellationWorkflowTableError(
  error: unknown
): boolean {
  const message = getErrorText(error);

  return (
    message.includes('appointment_cancellation_requests') &&
    (message.includes('could not find') ||
      message.includes('schema cache') ||
      message.includes('does not exist') ||
      message.includes('pgrst205'))
  );
}

function isUniqueConstraintError(error: unknown): boolean {
  const message = getErrorText(error);
  return message.includes('23505') || message.includes('duplicate key');
}

async function insertCancellationRequestEvent(params: {
  requestId: string;
  appointmentId: string;
  actorUserId: string | null;
  actorRole: AdminAppointmentCancellationActor;
  eventType: CancellationRequestEventType;
  eventNote: string | null;
  metadata?: Record<string, unknown>;
}): Promise<void> {
  const { error } = await withTimeout(
    (async () =>
      supabaseServer.from('appointment_cancellation_request_events').insert({
        request_id: params.requestId,
        appointment_id: params.appointmentId,
        actor_user_id: params.actorUserId,
        actor_role: params.actorRole,
        event_type: params.eventType,
        event_note: params.eventNote,
        metadata: params.metadata ?? {},
      }))(),
    8000
  );

  if (error) {
    throw new Error(error.message || 'Failed to record cancellation request event.');
  }
}

export async function getPendingAppointmentCancellationRequest(
  appointmentId: string
): Promise<AppointmentCancellationRequestRecord | null> {
  if (!appointmentId.trim()) {
    return null;
  }

  const { data, error } = await withTimeout(
    (async () =>
      supabaseServer
        .from('appointment_cancellation_requests')
        .select(CANCELLATION_REQUEST_SELECT)
        .eq('appointment_id', appointmentId.trim())
        .eq('status', 'pending_review')
        .order('requested_at', { ascending: false })
        .limit(1)
        .maybeSingle<AppointmentCancellationRequestRecord>())(),
    8000
  );

  if (error) {
    if (isMissingAppointmentCancellationWorkflowTableError(error)) {
      return null;
    }

    throw new Error(error.message || 'Failed to load cancellation request.');
  }

  return data ? normalizeRequest(data) : null;
}

export async function getPendingAppointmentCancellationRequestMap(params: {
  appointmentIds: string[];
}): Promise<Map<string, AppointmentCancellationRequestRecord>> {
  const appointmentIds = [...new Set(params.appointmentIds.filter(Boolean))];

  if (appointmentIds.length === 0) {
    return new Map();
  }

  const { data, error } = await withTimeout(
    (async () =>
      supabaseServer
        .from('appointment_cancellation_requests')
        .select(CANCELLATION_REQUEST_SELECT)
        .in('appointment_id', appointmentIds)
        .eq('status', 'pending_review'))(),
    8000
  );

  if (error) {
    if (isMissingAppointmentCancellationWorkflowTableError(error)) {
      return new Map();
    }

    throw new Error(error.message || 'Failed to load cancellation requests.');
  }

  return new Map(
    ((data ?? []) as AppointmentCancellationRequestRecord[]).map((row) => [
      row.appointment_id,
      normalizeRequest(row),
    ])
  );
}

export async function selectPendingCancellationRequestAppointmentIds(params: {
  page: number;
  limit: number;
}): Promise<{ appointmentIds: string[]; total: number }> {
  const from = (params.page - 1) * params.limit;
  const to = from + params.limit - 1;
  const { data, error, count } = await withTimeout(
    (async () =>
      supabaseServer
        .from('appointment_cancellation_requests')
        .select('appointment_id', { count: 'exact' })
        .eq('status', 'pending_review')
        .order('requested_at', { ascending: true })
        .range(from, to))(),
    8000
  );

  if (error) {
    if (isMissingAppointmentCancellationWorkflowTableError(error)) {
      return { appointmentIds: [], total: 0 };
    }

    throw new Error(error.message || 'Failed to load cancellation request queue.');
  }

  return {
    appointmentIds: ((data ?? []) as Array<{ appointment_id: string }>).map(
      (row) => row.appointment_id
    ),
    total: count ?? 0,
  };
}

export async function countPendingAppointmentCancellationRequests(): Promise<number> {
  const { count, error } = await withTimeout(
    (async () =>
      supabaseServer
        .from('appointment_cancellation_requests')
        .select('id', { count: 'exact', head: true })
        .eq('status', 'pending_review'))(),
    8000
  );

  if (error) {
    if (isMissingAppointmentCancellationWorkflowTableError(error)) {
      return 0;
    }

    throw new Error(error.message || 'Failed to count cancellation requests.');
  }

  return count ?? 0;
}

export async function createPatientAppointmentCancellationRequest(params: {
  appointment: AppointmentCancellationRequestInput;
  requestedAt: string;
  reason?: string | null;
}): Promise<AppointmentCancellationRequestRecord | null> {
  const { data, error } = await withTimeout(
    (async () =>
      supabaseServer
        .from('appointment_cancellation_requests')
        .insert({
          appointment_id: params.appointment.id,
          patient_user_id: params.appointment.patient_user_id,
          doctor_user_id: params.appointment.doctor_user_id,
          requested_by_role: 'patient',
          requested_by_user_id: params.appointment.patient_user_id,
          request_reason: params.reason?.trim() || null,
          status: 'pending_review',
          requested_at: params.requestedAt,
        })
        .select(CANCELLATION_REQUEST_SELECT)
        .single<AppointmentCancellationRequestRecord>())(),
    8000
  );

  if (error) {
    if (isMissingAppointmentCancellationWorkflowTableError(error)) {
      return null;
    }

    if (isUniqueConstraintError(error)) {
      return getPendingAppointmentCancellationRequest(params.appointment.id);
    }

    throw new Error(error.message || 'Failed to create cancellation request.');
  }

  const request = normalizeRequest(data);
  await insertCancellationRequestEvent({
    requestId: request.id,
    appointmentId: request.appointment_id,
    actorUserId: params.appointment.patient_user_id,
    actorRole: 'patient',
    eventType: 'request_created',
    eventNote: params.reason?.trim() || 'Patient requested appointment cancellation.',
    metadata: {
      requested_at: params.requestedAt,
    },
  });

  return request;
}

export async function approvePendingAppointmentCancellationRequestForAppointment(params: {
  appointmentId: string;
  adminUserId: string;
  reason: string;
}): Promise<AppointmentCancellationRequestRecord | null> {
  const request = await getPendingAppointmentCancellationRequest(params.appointmentId);

  if (!request) {
    return null;
  }

  const reviewedAt = new Date().toISOString();
  const { data, error } = await withTimeout(
    (async () =>
      supabaseServer
        .from('appointment_cancellation_requests')
        .update({
          status: 'approved',
          admin_decision_reason: params.reason.trim(),
          admin_notes: params.reason.trim(),
          reviewed_by_admin_user_id: params.adminUserId,
          reviewed_at: reviewedAt,
        })
        .eq('id', request.id)
        .eq('status', 'pending_review')
        .select(CANCELLATION_REQUEST_SELECT)
        .single<AppointmentCancellationRequestRecord>())(),
    8000
  );

  if (error) {
    if (isMissingAppointmentCancellationWorkflowTableError(error)) {
      return null;
    }

    throw new Error(error.message || 'Failed to approve cancellation request.');
  }

  const approvedRequest = normalizeRequest(data);
  await insertCancellationRequestEvent({
    requestId: approvedRequest.id,
    appointmentId: approvedRequest.appointment_id,
    actorUserId: params.adminUserId,
    actorRole: 'admin',
    eventType: 'request_approved',
    eventNote: params.reason.trim(),
    metadata: {
      reviewed_at: reviewedAt,
    },
  });
  await insertCancellationRequestEvent({
    requestId: approvedRequest.id,
    appointmentId: approvedRequest.appointment_id,
    actorUserId: params.adminUserId,
    actorRole: 'admin',
    eventType: 'appointment_cancelled',
    eventNote: 'Admin approved the request and cancelled the appointment.',
    metadata: {
      reviewed_at: reviewedAt,
    },
  });

  return approvedRequest;
}

export async function declineAppointmentCancellationRequest(params: {
  appointmentId: string;
  requestId: string;
  adminUserId: string;
  reason: string;
}): Promise<AppointmentCancellationRequestRecord | null> {
  const normalizedReason = params.reason.trim();

  if (!normalizedReason) {
    throw new Error('A reason is required to decline a cancellation request.');
  }

  const reviewedAt = new Date().toISOString();
  const { data, error } = await withTimeout(
    (async () =>
      supabaseServer
        .from('appointment_cancellation_requests')
        .update({
          status: 'declined',
          admin_decision_reason: normalizedReason,
          admin_notes: normalizedReason,
          reviewed_by_admin_user_id: params.adminUserId,
          reviewed_at: reviewedAt,
        })
        .eq('id', params.requestId)
        .eq('appointment_id', params.appointmentId)
        .eq('status', 'pending_review')
        .select(CANCELLATION_REQUEST_SELECT)
        .single<AppointmentCancellationRequestRecord>())(),
    8000
  );

  if (error) {
    if (isMissingAppointmentCancellationWorkflowTableError(error)) {
      return null;
    }

    throw new Error(error.message || 'Failed to decline cancellation request.');
  }

  const declinedRequest = normalizeRequest(data);
  const { error: appointmentError } = await withTimeout(
    (async () =>
      supabaseServer
        .from('appointments')
        .update({
          patient_cancellation_requested_at: null,
          updated_at: new Date().toISOString(),
        })
        .eq('id', params.appointmentId))(),
    8000
  );

  if (appointmentError) {
    throw new Error(
      appointmentError.message || 'Failed to clear appointment cancellation marker.'
    );
  }

  await insertCancellationRequestEvent({
    requestId: declinedRequest.id,
    appointmentId: declinedRequest.appointment_id,
    actorUserId: params.adminUserId,
    actorRole: 'admin',
    eventType: 'request_declined',
    eventNote: normalizedReason,
    metadata: {
      reviewed_at: reviewedAt,
    },
  });

  return declinedRequest;
}

export async function recordAppointmentCancellationRefund(params: {
  appointmentId: string;
  requestId: string;
  adminUserId: string;
  refundStatus: AdminAppointmentRefundStatus;
  amountSubunits?: number | null;
  currency?: string | null;
  provider?: string | null;
  providerRefundId?: string | null;
  adminNotes?: string | null;
}): Promise<void> {
  const now = new Date().toISOString();
  const eventTypeByStatus: Record<
    AdminAppointmentRefundStatus,
    CancellationRequestEventType
  > = {
    not_required: 'refund_marked_not_required',
    pending: 'request_updated',
    initiated: 'refund_initiated',
    completed: 'refund_completed',
    failed: 'refund_failed',
  };
  const normalizedStatus = params.refundStatus;
  const { error } = await withTimeout(
    (async () =>
      supabaseServer.from('appointment_refund_records').insert({
        request_id: params.requestId,
        appointment_id: params.appointmentId,
        refund_status: normalizedStatus,
        amount_subunits: params.amountSubunits ?? null,
        currency: params.currency?.trim().toUpperCase() || 'INR',
        provider: params.provider?.trim() || 'razorpay',
        provider_refund_id: params.providerRefundId?.trim() || null,
        admin_notes: params.adminNotes?.trim() || null,
        processed_by_admin_user_id: params.adminUserId,
        processed_at: now,
      }))(),
    8000
  );

  if (error) {
    if (isMissingAppointmentCancellationWorkflowTableError(error)) {
      return;
    }

    throw new Error(error.message || 'Failed to record refund audit status.');
  }

  await insertCancellationRequestEvent({
    requestId: params.requestId,
    appointmentId: params.appointmentId,
    actorUserId: params.adminUserId,
    actorRole: 'admin',
    eventType: eventTypeByStatus[normalizedStatus],
    eventNote: params.adminNotes?.trim() || `Refund status recorded as ${normalizedStatus}.`,
    metadata: {
      refund_status: normalizedStatus,
      amount_subunits: params.amountSubunits ?? null,
      currency: params.currency?.trim().toUpperCase() || 'INR',
      provider_refund_id: params.providerRefundId?.trim() || null,
      processed_at: now,
    },
  });
}

export async function getAppointmentCancellationRequestDetails(
  appointmentId: string
): Promise<AdminAppointmentCancellationRequestDetail[]> {
  if (!appointmentId.trim()) {
    return [];
  }

  const { data: requestsData, error: requestsError } = await withTimeout(
    (async () =>
      supabaseServer
        .from('appointment_cancellation_requests')
        .select(CANCELLATION_REQUEST_SELECT)
        .eq('appointment_id', appointmentId.trim())
        .order('requested_at', { ascending: false }))(),
    8000
  );

  if (requestsError) {
    if (isMissingAppointmentCancellationWorkflowTableError(requestsError)) {
      return [];
    }

    throw new Error(
      requestsError.message || 'Failed to load cancellation request history.'
    );
  }

  const requests = ((requestsData ?? []) as AppointmentCancellationRequestRecord[]).map(
    normalizeRequest
  );

  if (requests.length === 0) {
    return [];
  }

  const requestIds = requests.map((request) => request.id);
  const [eventsResponse, refundsResponse] = await Promise.all([
    withTimeout(
      (async () =>
        supabaseServer
          .from('appointment_cancellation_request_events')
          .select(CANCELLATION_EVENT_SELECT)
          .in('request_id', requestIds)
          .order('created_at', { ascending: false }))(),
      8000
    ),
    withTimeout(
      (async () =>
        supabaseServer
          .from('appointment_refund_records')
          .select(REFUND_RECORD_SELECT)
          .in('request_id', requestIds)
          .order('created_at', { ascending: false }))(),
      8000
    ),
  ]);

  if (eventsResponse.error) {
    throw new Error(
      eventsResponse.error.message || 'Failed to load cancellation request events.'
    );
  }

  if (refundsResponse.error) {
    throw new Error(
      refundsResponse.error.message || 'Failed to load cancellation refund records.'
    );
  }

  const eventsByRequest = new Map<string, AdminAppointmentCancellationRequestEvent[]>();
  for (const event of (eventsResponse.data ?? []) as Array<
    AdminAppointmentCancellationRequestEvent & { request_id: string }
  >) {
    const current = eventsByRequest.get(event.request_id) ?? [];
    current.push({
      id: event.id,
      actor_role: event.actor_role,
      event_type: event.event_type,
      event_note: event.event_note ?? null,
      created_at: event.created_at,
    });
    eventsByRequest.set(event.request_id, current);
  }

  const refundsByRequest = new Map<string, AdminAppointmentRefundRecord[]>();
  for (const refund of (refundsResponse.data ?? []) as Array<
    AdminAppointmentRefundRecord & { request_id: string }
  >) {
    const current = refundsByRequest.get(refund.request_id) ?? [];
    current.push({
      id: refund.id,
      request_id: refund.request_id,
      appointment_id: refund.appointment_id,
      payment_id: refund.payment_id ?? null,
      refund_status: refund.refund_status,
      amount_subunits: refund.amount_subunits ?? null,
      currency: refund.currency,
      provider: refund.provider,
      provider_payment_id: refund.provider_payment_id ?? null,
      provider_status: refund.provider_status ?? null,
      provider_refund_id: refund.provider_refund_id ?? null,
      idempotency_key: refund.idempotency_key ?? null,
      speed_requested: refund.speed_requested ?? null,
      speed_processed: refund.speed_processed ?? null,
      admin_notes: refund.admin_notes ?? null,
      processed_at: refund.processed_at ?? null,
      created_at: refund.created_at,
      updated_at: refund.updated_at,
    });
    refundsByRequest.set(refund.request_id, current);
  }

  return requests.map((request) => ({
    id: request.id,
    requested_by_role: request.requested_by_role,
    request_reason: request.request_reason,
    status: request.status,
    requested_at: request.requested_at,
    reviewed_at: request.reviewed_at,
    admin_decision_reason: request.admin_decision_reason,
    events: eventsByRequest.get(request.id) ?? [],
    refunds: refundsByRequest.get(request.id) ?? [],
  }));
}
