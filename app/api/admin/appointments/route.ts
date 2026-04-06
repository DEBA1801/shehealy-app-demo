import { NextRequest, NextResponse } from 'next/server';

import { AdminAuthError, requireAdminUserFromRequest } from '@/src/features/admin/lib/adminAuth';
import { listAdminAppointments } from '@/src/features/admin/lib/adminPortal';
import type { AdminAppointmentQueueItem } from '@/src/features/admin/lib/adminDoctors';

type AdminAppointmentsResponse = { items: AdminAppointmentQueueItem[] } | { error: string };

export async function GET(
  request: NextRequest
): Promise<NextResponse<AdminAppointmentsResponse>> {
  try {
    await requireAdminUserFromRequest(request);
    const items = await listAdminAppointments();

    return NextResponse.json({ items }, { status: 200 });
  } catch (error) {
    console.error('Unexpected error while loading admin appointment queue:', error);

    if (error instanceof AdminAuthError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode });
    }

    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Internal server error.' },
      { status: 500 }
    );
  }
}
