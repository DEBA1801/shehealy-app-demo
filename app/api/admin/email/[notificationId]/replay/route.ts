import { NextRequest, NextResponse } from 'next/server';

import {
  AdminAuthError,
  requireAdminUserFromRequest,
} from '@/src/features/admin/lib/adminAuth';
import { replayEmailNotificationForAdmin } from '@/src/shared/lib/notifications';

type ReplayEmailResponse =
  | {
      success: true;
      queued: boolean;
      record_id: string | null;
      duplicate: boolean;
    }
  | {
      error: string;
    };

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ notificationId: string }> }
): Promise<NextResponse<ReplayEmailResponse>> {
  try {
    const adminUser = await requireAdminUserFromRequest(request);
    const { notificationId } = await context.params;
    const result = await replayEmailNotificationForAdmin({
      adminUserId: adminUser.id,
      notificationId,
    });

    return NextResponse.json(
      {
        success: true,
        queued: result.queued,
        record_id: result.recordId,
        duplicate: result.duplicate,
      },
      { status: 200 }
    );
  } catch (error) {
    console.error('Unexpected error while replaying admin email:', error);

    if (error instanceof AdminAuthError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode });
    }

    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Internal server error.' },
      { status: 500 }
    );
  }
}
