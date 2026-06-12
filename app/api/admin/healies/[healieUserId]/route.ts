import { NextRequest, NextResponse } from 'next/server';

import {
  AdminAuthError,
  requireAdminUserFromRequest,
} from '@/src/features/admin/lib/adminAuth';
import { getAdminHealieDetail } from '@/src/features/admin/lib/adminHealiesData';
import type { AdminHealieDetail } from '@/src/features/admin/lib/adminHealies';

type RouteContext = {
  params: Promise<{
    healieUserId: string;
  }>;
};

type AdminHealieDetailResponse = AdminHealieDetail | { error: string };

export async function GET(
  request: NextRequest,
  context: RouteContext
): Promise<NextResponse<AdminHealieDetailResponse>> {
  try {
    await requireAdminUserFromRequest(request);
    const { healieUserId } = await context.params;

    if (!healieUserId?.trim()) {
      return NextResponse.json(
        { error: 'healieUserId is required.' },
        { status: 400 }
      );
    }

    const detail = await getAdminHealieDetail(healieUserId.trim());

    return NextResponse.json(detail, { status: 200 });
  } catch (error) {
    console.error('Unexpected error while loading admin healie detail:', error);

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
