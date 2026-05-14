import { NextRequest, NextResponse } from 'next/server';

import { AdminAuthError, requireAdminUserFromRequest } from '@/src/features/admin/lib/adminAuth';
import { markUserNotificationsRead } from '@/src/shared/lib/userNotifications';

type MarkNotificationsReadBody = {
  notificationIds?: unknown;
};

type MarkNotificationsReadResponse = { ok: true } | { error: string };

function parseNotificationIds(body: MarkNotificationsReadBody): string[] {
  if (!Array.isArray(body.notificationIds)) {
    return [];
  }

  return body.notificationIds.filter(
    (entry): entry is string => typeof entry === 'string' && entry.length > 0,
  );
}

export async function POST(
  request: NextRequest,
): Promise<NextResponse<MarkNotificationsReadResponse>> {
  try {
    const user = await requireAdminUserFromRequest(request);
    const body = (await request.json().catch(() => ({}))) as MarkNotificationsReadBody;
    await markUserNotificationsRead({
      recipientUserId: user.id,
      recipientRole: 'admin',
      notificationIds: parseNotificationIds(body),
    });

    return NextResponse.json({ ok: true }, { status: 200 });
  } catch (error) {
    if (error instanceof AdminAuthError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode });
    }

    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Internal server error.' },
      { status: 500 },
    );
  }
}
