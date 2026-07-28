import { NextRequest, NextResponse } from 'next/server';

import {
  AdminAuthError,
  requireAdminUserFromRequest,
} from '@/src/features/admin/lib/adminAuth';
import type { AdminAppointmentDetail } from '@/src/features/admin/lib/adminAppointments';
import {
  approveAdminAppointmentCancellationRequest,
  cancelAdminAppointment,
  cancelAdminLegacyFreeAppointment,
  confirmAdminLegacyFreeAppointment,
  declineAdminAppointmentCancellationRequest,
  getAdminAppointmentDetail,
  recordAdminAppointmentCancellationRefund,
  rescheduleAdminAppointment,
} from '@/src/features/admin/lib/adminAppointmentsData';
import type { AdminAppointmentRefundStatus } from '@/src/features/admin/lib/adminAppointments';

type RouteContext = {
  params: Promise<{
    appointmentId: string;
  }>;
};

type AdminAppointmentDetailResponse = AdminAppointmentDetail | { error: string };
type AdminAppointmentMutationResponse =
  | {
      success: true;
      detail: AdminAppointmentDetail;
    }
  | { error: string };

type AdminAppointmentMutationBody = {
  action?: unknown;
  request_id?: unknown;
  reason?: unknown;
  refund_status?: unknown;
  amount_subunits?: unknown;
  currency?: unknown;
  provider_refund_id?: unknown;
  notes?: unknown;
  starts_at?: unknown;
  ends_at?: unknown;
  notify_healie?: unknown;
  notify_healer?: unknown;
};

const REFUND_STATUSES: AdminAppointmentRefundStatus[] = [
  'not_required',
  'pending',
  'initiated',
  'completed',
  'failed',
];

function getAppointmentMutationErrorStatus(error: unknown): number {
  if (!(error instanceof Error)) {
    return 500;
  }

  if (error.message === 'appointment_id was not found.') {
    return 404;
  }

  if (
    error.message ===
    'No pending cancellation request was found for this appointment.'
  ) {
    return 400;
  }

  if (
    error.message ===
      'Admin legacy actions are available only for unpaid zero-cost requested appointments.' ||
    error.message ===
      'This appointment has already started and can no longer be changed.' ||
    error.message ===
      'The appointment status changed before it could be confirmed.'
  ) {
    return 400;
  }

  if (error.message === 'The selected time overlaps with another booked appointment.') {
    return 409;
  }

  if (
    error.message === 'Only future requested or confirmed appointments can be rescheduled.' ||
    error.message === 'Please choose a valid future start and end time.' ||
    error.message === 'Appointments can only be rescheduled to a future time.' ||
    error.message === 'A reason is required to reschedule this appointment.' ||
    error.message ===
      'Resolve the pending cancellation request before rescheduling this appointment.' ||
    error.message === 'Choose a new time before rescheduling the appointment.'
  ) {
    return 400;
  }

  if (
    error.message === 'A reason is required to cancel this appointment.' ||
    error.message ===
      'Review the pending cancellation request before cancelling this appointment.' ||
    error.message ===
      'Only pending, requested, or confirmed consultations can be cancelled.' ||
    error.message ===
      'This consultation cannot be cancelled because it has already started.'
  ) {
    return 400;
  }

  return 500;
}

export async function GET(
  request: NextRequest,
  context: RouteContext
): Promise<NextResponse<AdminAppointmentDetailResponse>> {
  try {
    await requireAdminUserFromRequest(request);
    const { appointmentId } = await context.params;

    if (!appointmentId?.trim()) {
      return NextResponse.json(
        { error: 'appointmentId is required.' },
        { status: 400 }
      );
    }

    const detail = await getAdminAppointmentDetail(appointmentId.trim());

    return NextResponse.json(detail, { status: 200 });
  } catch (error) {
    console.error('Unexpected error while loading admin appointment detail:', error);

    if (error instanceof AdminAuthError) {
      return NextResponse.json(
        { error: error.message },
        { status: error.statusCode }
      );
    }

    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Internal server error.' },
      { status: getAppointmentMutationErrorStatus(error) }
    );
  }
}

export async function PATCH(
  request: NextRequest,
  context: RouteContext
): Promise<NextResponse<AdminAppointmentMutationResponse>> {
  let body: AdminAppointmentMutationBody;

  try {
    body = (await request.json()) as AdminAppointmentMutationBody;
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body.' }, { status: 400 });
  }

  try {
    const adminUser = await requireAdminUserFromRequest(request);
    const { appointmentId } = await context.params;
    const normalizedAppointmentId = appointmentId?.trim();

    if (!normalizedAppointmentId) {
      return NextResponse.json(
        { error: 'appointmentId is required.' },
        { status: 400 }
      );
    }

    if (typeof body.action !== 'string') {
      return NextResponse.json({ error: 'A valid action is required.' }, { status: 400 });
    }

    if (body.action === 'confirm_legacy_free_appointment') {
      const detail = await confirmAdminLegacyFreeAppointment({
        adminUserId: adminUser.id,
        appointmentId: normalizedAppointmentId,
      });

      return NextResponse.json({ success: true, detail }, { status: 200 });
    }

    if (body.action === 'cancel_legacy_free_appointment') {
      const detail = await cancelAdminLegacyFreeAppointment({
        adminUserId: adminUser.id,
        appointmentId: normalizedAppointmentId,
      });

      return NextResponse.json({ success: true, detail }, { status: 200 });
    }

    if (body.action === 'reschedule_appointment') {
      if (typeof body.starts_at !== 'string' || typeof body.ends_at !== 'string') {
        return NextResponse.json(
          { error: 'Please specify both start and end times.' },
          { status: 400 }
        );
      }

      if (typeof body.reason !== 'string' || !body.reason.trim()) {
        return NextResponse.json(
          { error: 'A reason is required to reschedule this appointment.' },
          { status: 400 }
        );
      }

      const detail = await rescheduleAdminAppointment({
        adminUserId: adminUser.id,
        appointmentId: normalizedAppointmentId,
        startsAt: body.starts_at,
        endsAt: body.ends_at,
        reason: body.reason,
        notifyHealie: body.notify_healie !== false,
        notifyHealer: body.notify_healer !== false,
      });

      return NextResponse.json({ success: true, detail }, { status: 200 });
    }

    if (body.action === 'cancel_appointment') {
      if (typeof body.reason !== 'string' || !body.reason.trim()) {
        return NextResponse.json(
          { error: 'A reason is required to cancel this appointment.' },
          { status: 400 }
        );
      }

      const detail = await cancelAdminAppointment({
        adminUserId: adminUser.id,
        appointmentId: normalizedAppointmentId,
        reason: body.reason,
      });

      return NextResponse.json({ success: true, detail }, { status: 200 });
    }

    if (body.action === 'approve_cancellation_request') {
      if (typeof body.reason !== 'string' || !body.reason.trim()) {
        return NextResponse.json(
          { error: 'A reason is required to approve this cancellation request.' },
          { status: 400 }
        );
      }

      const detail = await approveAdminAppointmentCancellationRequest({
        adminUserId: adminUser.id,
        appointmentId: normalizedAppointmentId,
        reason: body.reason,
      });

      return NextResponse.json({ success: true, detail }, { status: 200 });
    }

    if (body.action === 'decline_cancellation_request') {
      if (typeof body.request_id !== 'string' || !body.request_id.trim()) {
        return NextResponse.json(
          { error: 'request_id is required.' },
          { status: 400 }
        );
      }

      if (typeof body.reason !== 'string' || !body.reason.trim()) {
        return NextResponse.json(
          { error: 'A reason is required to decline this cancellation request.' },
          { status: 400 }
        );
      }

      const detail = await declineAdminAppointmentCancellationRequest({
        adminUserId: adminUser.id,
        appointmentId: normalizedAppointmentId,
        requestId: body.request_id.trim(),
        reason: body.reason,
      });

      return NextResponse.json({ success: true, detail }, { status: 200 });
    }

    if (body.action === 'record_refund_status') {
      if (typeof body.request_id !== 'string' || !body.request_id.trim()) {
        return NextResponse.json(
          { error: 'request_id is required.' },
          { status: 400 }
        );
      }

      if (
        typeof body.refund_status !== 'string' ||
        !REFUND_STATUSES.includes(body.refund_status as AdminAppointmentRefundStatus)
      ) {
        return NextResponse.json(
          { error: 'A valid refund_status is required.' },
          { status: 400 }
        );
      }

      if (
        body.amount_subunits !== undefined &&
        body.amount_subunits !== null &&
        (typeof body.amount_subunits !== 'number' ||
          !Number.isFinite(body.amount_subunits) ||
          body.amount_subunits < 0)
      ) {
        return NextResponse.json(
          { error: 'amount_subunits must be a non-negative number.' },
          { status: 400 }
        );
      }

      const detail = await recordAdminAppointmentCancellationRefund({
        adminUserId: adminUser.id,
        appointmentId: normalizedAppointmentId,
        requestId: body.request_id.trim(),
        refundStatus: body.refund_status as AdminAppointmentRefundStatus,
        amountSubunits:
          typeof body.amount_subunits === 'number' ? body.amount_subunits : null,
        currency: typeof body.currency === 'string' ? body.currency : null,
        providerRefundId:
          typeof body.provider_refund_id === 'string'
            ? body.provider_refund_id
            : null,
        notes: typeof body.notes === 'string' ? body.notes : null,
      });

      return NextResponse.json({ success: true, detail }, { status: 200 });
    }

    return NextResponse.json({ error: 'A valid action is required.' }, { status: 400 });
  } catch (error) {
    console.error('Unexpected error while updating admin appointment:', error);

    if (error instanceof AdminAuthError) {
      return NextResponse.json(
        { error: error.message },
        { status: error.statusCode }
      );
    }

    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Internal server error.' },
      { status: getAppointmentMutationErrorStatus(error) }
    );
  }
}
