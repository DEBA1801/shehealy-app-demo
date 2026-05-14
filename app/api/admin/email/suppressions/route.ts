import { NextRequest, NextResponse } from 'next/server';

import { AdminAuthError, requireAdminUserFromRequest } from '@/src/features/admin/lib/adminAuth';
import { listEmailRecipientSuppressionsForAdmin } from '@/src/shared/lib/notifications';

export async function GET(request: NextRequest): Promise<NextResponse> {
  try {
    await requireAdminUserFromRequest(request);
    const suppressions = await listEmailRecipientSuppressionsForAdmin();
    return NextResponse.json(suppressions, { status: 200 });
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
