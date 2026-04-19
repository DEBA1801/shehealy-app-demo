import { NextRequest, NextResponse } from 'next/server';

import {
  DoctorAuthError,
  requireAuthenticatedDoctorFromRequest,
} from '@/src/features/doctor/lib/doctorAuth';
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
    (entry): entry is string => typeof entry === 'string' && entry.length > 0
  );
}

export async function POST(
  request: NextRequest
): Promise<NextResponse<MarkNotificationsReadResponse>> {
  try {
    const user = await requireAuthenticatedDoctorFromRequest(request);
    const body = (await request.json().catch(() => ({}))) as MarkNotificationsReadBody;
    await markUserNotificationsRead({
      recipientUserId: user.id,
      recipientRole: 'doctor',
      notificationIds: parseNotificationIds(body),
    });

    return NextResponse.json({ ok: true }, { status: 200 });
  } catch (error) {
    console.error('Unexpected error while marking doctor notifications read:', error);

    if (error instanceof DoctorAuthError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode });
    }

    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Internal server error.' },
      { status: 500 }
    );
  }
}
