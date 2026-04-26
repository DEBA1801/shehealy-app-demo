import { NextRequest, NextResponse } from 'next/server';

import {
  AdminAuthError,
  requireAdminUserFromRequest,
} from '@/src/features/admin/lib/adminAuth';
import type { AdminAppointmentDetail } from '@/src/features/admin/lib/adminAppointments';
import { markAdminAppointmentPaymentPaid } from '@/src/features/admin/lib/adminAppointmentsData';
import { normalizeManualPaymentConfirmationInput } from '@/src/features/admin/lib/adminManualPayment';

type RouteContext = {
  params: Promise<{
    appointmentId: string;
  }>;
};

type MarkPaidResponse =
  | {
      success: true;
      detail: AdminAppointmentDetail;
    }
  | { error: string };

type MarkPaidBody = {
  reason?: unknown;
  razorpay_payment_id?: unknown;
};

function getErrorStatus(error: Error): number {
  if (error.message === 'Supabase request timed out.') {
    return 504;
  }

  if (
    error.message === 'This payment is already marked as captured.' ||
    error.message === 'The provided Razorpay payment ID does not match the existing payment.' ||
    error.message === 'This appointment slot has already been booked by another appointment.'
  ) {
    return 409;
  }

  if (
    error.message === 'appointment_id is required.' ||
    error.message === 'appointment_id was not found.' ||
    error.message === 'No payment record was found for this appointment.' ||
    error.message ===
      'Manual payment confirmation is available only for active or recoverable paid appointments.' ||
    error.message === 'The appointment slot could not be found.' ||
    error.message === 'The appointment slot is not available for manual payment recovery.'
  ) {
    return 400;
  }

  return 500;
}

export async function POST(
  request: NextRequest,
  context: RouteContext
): Promise<NextResponse<MarkPaidResponse>> {
  const { appointmentId } = await context.params;

  if (!appointmentId?.trim()) {
    return NextResponse.json({ error: 'appointmentId is required.' }, { status: 400 });
  }

  let body: MarkPaidBody;

  try {
    body = (await request.json()) as MarkPaidBody;
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body.' }, { status: 400 });
  }

  let normalizedInput: ReturnType<typeof normalizeManualPaymentConfirmationInput>;

  try {
    normalizedInput = normalizeManualPaymentConfirmationInput({
      reason: body.reason,
      razorpayPaymentId: body.razorpay_payment_id,
    });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Invalid request body.' },
      { status: 400 }
    );
  }

  try {
    const adminUser = await requireAdminUserFromRequest(request);
    const detail = await markAdminAppointmentPaymentPaid({
      adminUserId: adminUser.id,
      appointmentId: appointmentId.trim(),
      reason: normalizedInput.reason,
      razorpayPaymentId: normalizedInput.razorpayPaymentId,
    });

    return NextResponse.json({ success: true, detail }, { status: 200 });
  } catch (error) {
    console.error('Unexpected error while manually marking appointment paid:', error);

    if (error instanceof AdminAuthError) {
      return NextResponse.json(
        { error: error.message },
        { status: error.statusCode }
      );
    }

    const message = error instanceof Error ? error.message : 'Internal server error.';

    return NextResponse.json(
      {
        error:
          message === 'Supabase request timed out.'
            ? 'Timed out while marking the appointment paid.'
            : message,
      },
      { status: error instanceof Error ? getErrorStatus(error) : 500 }
    );
  }
}
