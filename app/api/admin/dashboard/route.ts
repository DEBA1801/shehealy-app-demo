import { NextRequest, NextResponse } from 'next/server';

import { AdminAuthError, requireAdminUserFromRequest } from '@/src/features/admin/lib/adminAuth';
import { getAdminDashboard } from '@/src/features/admin/lib/adminPortal';
import type { AdminDashboardResponse } from '@/src/features/admin/lib/adminDoctors';

type AdminDashboardApiResponse = AdminDashboardResponse | { error: string };

export async function GET(
  request: NextRequest
): Promise<NextResponse<AdminDashboardApiResponse>> {
  try {
    await requireAdminUserFromRequest(request);
    const dashboard = await getAdminDashboard();

    return NextResponse.json(dashboard, { status: 200 });
  } catch (error) {
    console.error('Unexpected error while loading admin dashboard:', error);

    if (error instanceof AdminAuthError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode });
    }

    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Internal server error.' },
      { status: 500 }
    );
  }
}
