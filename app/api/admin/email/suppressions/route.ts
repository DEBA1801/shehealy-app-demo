import { NextRequest, NextResponse } from 'next/server';

import {
  AdminAuthError,
  requireAdminUserFromRequest,
} from '@/src/features/admin/lib/adminAuth';
import type { AdminEmailSuppressionsResponse } from '@/src/features/admin/lib/adminDoctors';
import { listEmailRecipientSuppressionsForAdmin } from '@/src/shared/lib/notifications';

type AdminEmailSuppressionsApiResponse = AdminEmailSuppressionsResponse | { error: string };

export async function GET(
  request: NextRequest
): Promise<NextResponse<AdminEmailSuppressionsApiResponse>> {
  try {
    await requireAdminUserFromRequest(request);
    const items = await listEmailRecipientSuppressionsForAdmin();

    return NextResponse.json({ items }, { status: 200 });
  } catch (error) {
    console.error('Unexpected error while loading email suppressions:', error);

    if (error instanceof AdminAuthError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode });
    }

    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Internal server error.' },
      { status: 500 }
    );
  }
}
