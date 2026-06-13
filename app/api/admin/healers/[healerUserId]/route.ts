import { NextRequest, NextResponse } from 'next/server';

import {
  AdminAuthError,
  requireAdminUserFromRequest,
} from '@/src/features/admin/lib/adminAuth';
import { getAdminHealerDetail } from '@/src/features/admin/lib/adminPortal';
import type { AdminHealerDetail } from '@/src/features/admin/lib/adminHealers';

type RouteContext = {
  params: Promise<{
    healerUserId: string;
  }>;
};

type AdminHealerDetailResponse = AdminHealerDetail | { error: string };

export async function GET(
  request: NextRequest,
  context: RouteContext
): Promise<NextResponse<AdminHealerDetailResponse>> {
  try {
    await requireAdminUserFromRequest(request);
    const { healerUserId } = await context.params;

    if (!healerUserId?.trim()) {
      return NextResponse.json(
        { error: 'healerUserId is required.' },
        { status: 400 }
      );
    }

    const detail = await getAdminHealerDetail(healerUserId.trim());

    return NextResponse.json(detail, { status: 200 });
  } catch (error) {
    console.error('Unexpected error while loading admin healer detail:', error);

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
