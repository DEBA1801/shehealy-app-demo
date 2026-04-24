import { NextRequest, NextResponse } from 'next/server';

import {
  AdminAuthError,
  requireAdminUserFromRequest,
} from '@/src/features/admin/lib/adminAuth';
import {
  normalizeAdminAppointmentStatusFilter,
  type AdminAppointmentsResponse,
} from '@/src/features/admin/lib/adminAppointments';
import { listAdminAppointments } from '@/src/features/admin/lib/adminAppointmentsData';

function parsePageParam(value: string | null, fallback: number): number {
  const parsed = Number.parseInt(value ?? String(fallback), 10);

  if (!Number.isFinite(parsed) || parsed < 1) {
    return fallback;
  }

  return parsed;
}

export async function GET(
  request: NextRequest
): Promise<NextResponse<AdminAppointmentsResponse>> {
  try {
    await requireAdminUserFromRequest(request);
    const status = normalizeAdminAppointmentStatusFilter(
      request.nextUrl.searchParams.get('status')
    );
    const page = parsePageParam(request.nextUrl.searchParams.get('page'), 1);
    const limit = parsePageParam(request.nextUrl.searchParams.get('limit'), 20);
    const appointments = await listAdminAppointments({
      status,
      page,
      limit,
    });

    return NextResponse.json(appointments, { status: 200 });
  } catch (error) {
    console.error('Unexpected error while loading admin appointments:', error);

    if (error instanceof AdminAuthError) {
      return NextResponse.json(
        { error: error.message },
        { status: error.statusCode }
      );
    }

    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Internal server error.' },
      { status: 500 }
    );
  }
}
