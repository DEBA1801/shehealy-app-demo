import { NextRequest, NextResponse } from 'next/server';

import { requireAdminUserFromRequest, AdminAuthError } from '@/src/features/admin/lib/adminAuth';
import { getAdminNotifications } from '@/src/features/admin/lib/adminNotifications';

const DEFAULT_NOTIFICATIONS_LIMIT = 5;
const MAX_NOTIFICATIONS_LIMIT = 25;
const MAX_NOTIFICATIONS_OFFSET = 200;

function getNotificationsLimit(request: NextRequest): number {
  const limitParam = Number.parseInt(request.nextUrl.searchParams.get('limit') ?? '', 10);

  if (!Number.isFinite(limitParam)) {
    return DEFAULT_NOTIFICATIONS_LIMIT;
  }

  return Math.min(Math.max(limitParam, 1), MAX_NOTIFICATIONS_LIMIT);
}

function getNotificationsOffset(request: NextRequest): number {
  const offsetParam = Number.parseInt(request.nextUrl.searchParams.get('offset') ?? '', 10);

  if (!Number.isFinite(offsetParam)) {
    return 0;
  }

  return Math.min(Math.max(offsetParam, 0), MAX_NOTIFICATIONS_OFFSET);
}

function getUnreadOnly(request: NextRequest): boolean {
  return request.nextUrl.searchParams.get('unread') === '1';
}

type AdminNotificationsResponse =
  | Awaited<ReturnType<typeof getAdminNotifications>>
  | { error: string };

export async function GET(
  request: NextRequest,
): Promise<NextResponse<AdminNotificationsResponse>> {
  try {
    const user = await requireAdminUserFromRequest(request);
    const notifications = await getAdminNotifications({
      adminUserId: user.id,
      limit: getNotificationsLimit(request),
      offset: getNotificationsOffset(request),
      unreadOnly: getUnreadOnly(request),
    });

    return NextResponse.json(notifications, { status: 200 });
  } catch (error) {
    if (error instanceof AdminAuthError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode });
    }

    if (error instanceof Error && error.message === 'Supabase request timed out.') {
      return NextResponse.json(
        { error: 'Timed out while loading admin notifications.' },
        { status: 504 },
      );
    }

    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Internal server error.' },
      { status: 500 },
    );
  }
}
