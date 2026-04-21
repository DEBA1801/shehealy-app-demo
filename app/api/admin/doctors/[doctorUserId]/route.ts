import { NextRequest, NextResponse } from 'next/server';

import {
  AdminAuthError,
  requireAdminUserFromRequest,
} from '@/src/features/admin/lib/adminAuth';
import { getAdminDoctorDetail } from '@/src/features/admin/lib/adminPortal';
import type { AdminDoctorDetail } from '@/src/features/admin/lib/adminDoctors';

type RouteContext = {
  params: Promise<{
    doctorUserId: string;
  }>;
};

type AdminDoctorDetailResponse = AdminDoctorDetail | { error: string };

export async function GET(
  request: NextRequest,
  context: RouteContext
): Promise<NextResponse<AdminDoctorDetailResponse>> {
  try {
    await requireAdminUserFromRequest(request);
    const { doctorUserId } = await context.params;

    if (!doctorUserId?.trim()) {
      return NextResponse.json(
        { error: 'doctorUserId is required.' },
        { status: 400 }
      );
    }

    const detail = await getAdminDoctorDetail(doctorUserId.trim());

    return NextResponse.json(detail, { status: 200 });
  } catch (error) {
    console.error('Unexpected error while loading admin doctor detail:', error);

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
