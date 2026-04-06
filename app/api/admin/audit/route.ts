import { NextRequest, NextResponse } from 'next/server';

import { AdminAuthError, requireAdminUserFromRequest } from '@/src/features/admin/lib/adminAuth';
import { listAdminAuditLogs } from '@/src/features/admin/lib/adminPortal';
import type { AdminAuditLogListResponse, AdminEntityType } from '@/src/features/admin/lib/adminDoctors';

type AdminAuditResponse = AdminAuditLogListResponse | { error: string };

export async function GET(
  request: NextRequest
): Promise<NextResponse<AdminAuditResponse>> {
  try {
    await requireAdminUserFromRequest(request);
    const searchParams = request.nextUrl.searchParams;
    const entityType = searchParams.get('entity_type');
    const audit = await listAdminAuditLogs({
      actor: searchParams.get('actor'),
      action_type: searchParams.get('action_type'),
      entity_type:
        entityType && ['doctor', 'patient', 'appointment', 'all'].includes(entityType)
          ? (entityType as AdminEntityType | 'all')
          : 'all',
      open_only: searchParams.get('open_only') === 'true',
    });

    return NextResponse.json(audit, { status: 200 });
  } catch (error) {
    console.error('Unexpected error while loading admin audit logs:', error);

    if (error instanceof AdminAuthError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode });
    }

    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Internal server error.' },
      { status: 500 }
    );
  }
}
