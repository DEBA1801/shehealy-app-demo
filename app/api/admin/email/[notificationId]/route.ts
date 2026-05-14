import { NextRequest, NextResponse } from 'next/server';

import { AdminAuthError, requireAdminUserFromRequest } from '@/src/features/admin/lib/adminAuth';
import { getEmailNotificationDetailForAdmin } from '@/src/shared/lib/notifications';

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ notificationId: string }> },
): Promise<NextResponse> {
  try {
    await requireAdminUserFromRequest(request);
    const { notificationId } = await context.params;
    const detail = await getEmailNotificationDetailForAdmin(notificationId);
    return NextResponse.json(detail, { status: 200 });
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
