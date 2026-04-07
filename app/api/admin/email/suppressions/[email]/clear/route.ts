import { NextRequest, NextResponse } from 'next/server';

import {
  AdminAuthError,
  requireAdminUserFromRequest,
} from '@/src/features/admin/lib/adminAuth';
import { clearEmailRecipientSuppressionForAdmin } from '@/src/shared/lib/notifications';

type ClearEmailSuppressionResponse =
  | {
      success: true;
      email: string;
    }
  | {
      error: string;
    };

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ email: string }> }
): Promise<NextResponse<ClearEmailSuppressionResponse>> {
  try {
    const adminUser = await requireAdminUserFromRequest(request);
    const { email } = await context.params;
    const record = await clearEmailRecipientSuppressionForAdmin({
      adminUserId: adminUser.id,
      email: decodeURIComponent(email),
    });

    return NextResponse.json(
      {
        success: true,
        email: record.email,
      },
      { status: 200 }
    );
  } catch (error) {
    console.error('Unexpected error while clearing email suppression:', error);

    if (error instanceof AdminAuthError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode });
    }

    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Internal server error.' },
      { status: 500 }
    );
  }
}
