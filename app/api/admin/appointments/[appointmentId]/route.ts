import { NextRequest, NextResponse } from 'next/server';

import {
  AdminAuthError,
  requireAdminUserFromRequest,
} from '@/src/features/admin/lib/adminAuth';
import type { AdminAppointmentDetail } from '@/src/features/admin/lib/adminAppointments';
import { getAdminAppointmentDetail } from '@/src/features/admin/lib/adminAppointmentsData';

type RouteContext = {
  params: Promise<{
    appointmentId: string;
  }>;
};

type AdminAppointmentDetailResponse = AdminAppointmentDetail | { error: string };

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
      {
        status:
          error instanceof Error && error.message === 'appointment_id was not found.'
            ? 404
            : 500,
      }
    );
  }
}
