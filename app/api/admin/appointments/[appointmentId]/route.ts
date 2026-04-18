import { NextRequest, NextResponse } from 'next/server';

import { AdminAuthError, requireAdminUserFromRequest } from '@/src/features/admin/lib/adminAuth';
import { getAdminAppointmentDetail, mutateAdminAppointment } from '@/src/features/admin/lib/adminPortal';
import type { AdminAppointmentDetail } from '@/src/features/admin/lib/adminDoctors';
import type { AppointmentStatus } from '@/src/shared/lib/appointments';

type RouteContext = {
  params: Promise<{
    appointmentId: string;
  }>;
};

type AdminAppointmentResponse = AdminAppointmentDetail | { error: string };

export async function GET(
  request: NextRequest,
  context: RouteContext
): Promise<NextResponse<AdminAppointmentResponse>> {
  try {
    await requireAdminUserFromRequest(request);
    const { appointmentId } = await context.params;

    if (!appointmentId?.trim()) {
      return NextResponse.json({ error: 'appointmentId is required.' }, { status: 400 });
    }

    const detail = await getAdminAppointmentDetail(appointmentId.trim());

    return NextResponse.json(detail, { status: 200 });
  } catch (error) {
    console.error('Unexpected error while loading admin appointment detail:', error);

    if (error instanceof AdminAuthError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode });
    }

    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Internal server error.' },
      { status: 500 }
    );
  }
}

export async function PATCH(
  request: NextRequest,
  context: RouteContext
): Promise<NextResponse<{ success: true } | { error: string }>> {
  let body: {
    status?: unknown;
    reason?: unknown;
  };

  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body.' }, { status: 400 });
  }

  try {
    const adminUser = await requireAdminUserFromRequest(request);
    const { appointmentId } = await context.params;

    if (!appointmentId?.trim()) {
      return NextResponse.json({ error: 'appointmentId is required.' }, { status: 400 });
    }

    if (
      typeof body.status !== 'string' ||
      ![
        'payment_pending',
        'requested',
        'confirmed',
        'completed',
        'cancelled',
        'no_show',
        'payment_failed',
        'payment_expired',
      ].includes(body.status)
    ) {
      return NextResponse.json({ error: 'A valid status is required.' }, { status: 400 });
    }

    if (typeof body.reason !== 'string' || !body.reason.trim()) {
      return NextResponse.json({ error: 'reason is required.' }, { status: 400 });
    }

    await mutateAdminAppointment({
      adminUserId: adminUser.id,
      appointmentId: appointmentId.trim(),
      mutation: {
        status: body.status as AppointmentStatus,
        reason: body.reason,
      },
    });

    return NextResponse.json({ success: true }, { status: 200 });
  } catch (error) {
    console.error('Unexpected error while updating admin appointment:', error);

    if (error instanceof AdminAuthError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode });
    }

    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Internal server error.' },
      { status: 500 }
    );
  }
}
