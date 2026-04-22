import { NextRequest, NextResponse } from 'next/server';

import {
  AdminAuthError,
  requireAdminUserFromRequest,
} from '@/src/features/admin/lib/adminAuth';
import {
  getAdminSystemHealthSummary,
  type SystemHealthSummary,
} from '@/src/features/admin/lib/dashboard';

type AdminSystemHealthResponse = SystemHealthSummary | { error: string };

export async function GET(
  request: NextRequest
): Promise<NextResponse<AdminSystemHealthResponse>> {
  try {
    await requireAdminUserFromRequest(request);

    const systemHealth = await getAdminSystemHealthSummary();

    return NextResponse.json(systemHealth, { status: 200 });
  } catch (error) {
    console.error('Unexpected error while loading admin system health:', error);

    if (error instanceof AdminAuthError) {
      return NextResponse.json(
        { error: error.message },
        { status: error.statusCode }
      );
    }

    if (
      error instanceof Error &&
      error.message === 'Supabase request timed out.'
    ) {
      return NextResponse.json(
        { error: 'Timed out while loading admin system health.' },
        { status: 504 }
      );
    }

    return NextResponse.json(
      {
        error: error instanceof Error ? error.message : 'Internal server error.',
      },
      { status: 500 }
    );
  }
}
