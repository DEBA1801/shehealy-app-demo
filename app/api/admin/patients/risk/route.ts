import { NextRequest, NextResponse } from 'next/server';

import { AdminAuthError, requireAdminUserFromRequest } from '@/src/features/admin/lib/adminAuth';
import { listAdminPatientRiskItems } from '@/src/features/admin/lib/adminPortal';
import type { AdminPatientRiskItem } from '@/src/features/admin/lib/adminDoctors';

type AdminPatientRiskResponse =
  | { items: AdminPatientRiskItem[]; admin_user_id: string }
  | { error: string };

export async function GET(
  request: NextRequest
): Promise<NextResponse<AdminPatientRiskResponse>> {
  try {
    const adminUser = await requireAdminUserFromRequest(request);
    const items = await listAdminPatientRiskItems();

    return NextResponse.json({ items, admin_user_id: adminUser.id }, { status: 200 });
  } catch (error) {
    console.error('Unexpected error while loading admin patient risk queue:', error);

    if (error instanceof AdminAuthError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode });
    }

    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Internal server error.' },
      { status: 500 }
    );
  }
}
