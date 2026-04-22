import { NextRequest, NextResponse } from 'next/server';

import {
  AdminAuthError,
  requireAdminUserFromRequest,
} from '@/src/features/admin/lib/adminAuth';
import { getAdminPatientDetail } from '@/src/features/admin/lib/adminPatientsData';
import type { AdminPatientDetail } from '@/src/features/admin/lib/adminPatients';

type RouteContext = {
  params: Promise<{
    patientUserId: string;
  }>;
};

type AdminPatientDetailResponse = AdminPatientDetail | { error: string };

export async function GET(
  request: NextRequest,
  context: RouteContext
): Promise<NextResponse<AdminPatientDetailResponse>> {
  try {
    await requireAdminUserFromRequest(request);
    const { patientUserId } = await context.params;

    if (!patientUserId?.trim()) {
      return NextResponse.json(
        { error: 'patientUserId is required.' },
        { status: 400 }
      );
    }

    const detail = await getAdminPatientDetail(patientUserId.trim());

    return NextResponse.json(detail, { status: 200 });
  } catch (error) {
    console.error('Unexpected error while loading admin patient detail:', error);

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
