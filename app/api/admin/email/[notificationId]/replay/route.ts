import { NextRequest, NextResponse } from 'next/server';

import { AdminAuthError, requireAdminUserFromRequest } from '@/src/features/admin/lib/adminAuth';
import { replayEmailNotificationForAdmin } from '@/src/shared/lib/notifications';

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ notificationId: string }> },
): Promise<NextResponse> {
  try {
    const user = await requireAdminUserFromRequest(request);
    const { notificationId } = await context.params;
    const result = await replayEmailNotificationForAdmin({
      adminUserId: user.id,
      notificationId,
    });

    return NextResponse.json(result, { status: 200 });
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
