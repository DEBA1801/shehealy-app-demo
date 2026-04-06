import { NextRequest, NextResponse } from 'next/server';

import { AdminAuthError, requireAdminUserFromRequest } from '@/src/features/admin/lib/adminAuth';
import { upsertAdminCase } from '@/src/features/admin/lib/adminPortal';
import type { AdminCasePriority, AdminCaseRecord, AdminCaseStatus } from '@/src/features/admin/lib/adminDoctors';

type RouteContext = {
  params: Promise<{
    patientUserId: string;
  }>;
};

type AdminPatientCaseResponse = { case_record: AdminCaseRecord } | { error: string };

export async function PATCH(
  request: NextRequest,
  context: RouteContext
): Promise<NextResponse<AdminPatientCaseResponse>> {
  let body: {
    status?: unknown;
    priority?: unknown;
    assigned_admin_user_id?: unknown;
    acknowledge?: unknown;
    escalate?: unknown;
  };

  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body.' }, { status: 400 });
  }

  try {
    const adminUser = await requireAdminUserFromRequest(request);
    const { patientUserId } = await context.params;

    if (!patientUserId?.trim()) {
      return NextResponse.json({ error: 'patientUserId is required.' }, { status: 400 });
    }

    if (
      body.status !== undefined &&
      (typeof body.status !== 'string' ||
        !['open', 'in_progress', 'resolved'].includes(body.status))
    ) {
      return NextResponse.json({ error: 'A valid status is required.' }, { status: 400 });
    }

    if (
      body.priority !== undefined &&
      (typeof body.priority !== 'string' ||
        !['low', 'medium', 'high', 'urgent'].includes(body.priority))
    ) {
      return NextResponse.json({ error: 'A valid priority is required.' }, { status: 400 });
    }

    if (
      body.assigned_admin_user_id !== undefined &&
      body.assigned_admin_user_id !== null &&
      typeof body.assigned_admin_user_id !== 'string'
    ) {
      return NextResponse.json(
        { error: 'assigned_admin_user_id must be a string or null.' },
        { status: 400 }
      );
    }

    const caseRecord = await upsertAdminCase({
      adminUserId: adminUser.id,
      entityType: 'patient',
      entityId: patientUserId.trim(),
      queueType: 'patient_risk',
      status: body.status as AdminCaseStatus | undefined,
      priority: body.priority as AdminCasePriority | undefined,
      assignedAdminUserId:
        body.assigned_admin_user_id === undefined
          ? undefined
          : body.assigned_admin_user_id,
      acknowledge: body.acknowledge === true,
      escalate: body.escalate === true,
    });

    return NextResponse.json({ case_record: caseRecord }, { status: 200 });
  } catch (error) {
    console.error('Unexpected error while updating admin patient case:', error);

    if (error instanceof AdminAuthError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode });
    }

    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Internal server error.' },
      { status: 500 }
    );
  }
}
