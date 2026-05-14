import { NextRequest, NextResponse } from 'next/server';

import { AdminAuthError, requireAdminUserFromRequest } from '@/src/features/admin/lib/adminAuth';
import { clearEmailRecipientSuppressionForAdmin } from '@/src/shared/lib/notifications';

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ email: string }> },
): Promise<NextResponse> {
  try {
    const user = await requireAdminUserFromRequest(request);
    const { email } = await context.params;
    const suppression = await clearEmailRecipientSuppressionForAdmin({
      adminUserId: user.id,
      email: decodeURIComponent(email),
    });

    return NextResponse.json(suppression, { status: 200 });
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
