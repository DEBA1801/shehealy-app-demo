import { NextRequest, NextResponse } from 'next/server';

import { AdminAuthError, requireAdminUserFromRequest } from '@/src/features/admin/lib/adminAuth';
import { reassignAdminAppointment } from '@/src/features/admin/lib/adminPortal';

type RouteContext = {
  params: Promise<{
    appointmentId: string;
  }>;
};

export async function POST(
  request: NextRequest,
  context: RouteContext
): Promise<NextResponse<{ success: true } | { error: string }>> {
  let body: {
    doctor_user_id?: unknown;
    slot_id?: unknown;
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

    if (typeof body.doctor_user_id !== 'string' || !body.doctor_user_id.trim()) {
      return NextResponse.json({ error: 'doctor_user_id is required.' }, { status: 400 });
    }

    if (typeof body.slot_id !== 'string' || !body.slot_id.trim()) {
      return NextResponse.json({ error: 'slot_id is required.' }, { status: 400 });
    }

    if (typeof body.reason !== 'string' || !body.reason.trim()) {
      return NextResponse.json({ error: 'reason is required.' }, { status: 400 });
    }

    await reassignAdminAppointment({
      adminUserId: adminUser.id,
      appointmentId: appointmentId.trim(),
      doctorUserId: body.doctor_user_id.trim(),
      slotId: body.slot_id.trim(),
      reason: body.reason.trim(),
    });

    return NextResponse.json({ success: true }, { status: 200 });
  } catch (error) {
    console.error('Unexpected error while reassigning admin appointment:', error);

    if (error instanceof AdminAuthError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode });
    }

    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Internal server error.' },
      { status: 500 }
    );
  }
}
