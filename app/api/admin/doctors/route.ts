import { NextRequest, NextResponse } from 'next/server';

import { AdminAuthError, requireAdminUserFromRequest } from '@/src/features/admin/lib/adminAuth';
import { listAdminDoctors, mutateAdminDoctor } from '@/src/features/admin/lib/adminPortal';
import type { AdminDoctorsResponse } from '@/src/features/admin/lib/adminDoctors';

export async function GET(
  request: NextRequest
): Promise<NextResponse<AdminDoctorsResponse>> {
  try {
    await requireAdminUserFromRequest(request);
    const doctors = await listAdminDoctors();

    return NextResponse.json({ doctors }, { status: 200 });
  } catch (error) {
    console.error('Unexpected error while loading admin doctor operations:', error);

    if (error instanceof AdminAuthError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode });
    }

    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Internal server error.' },
      { status: 500 }
    );
  }
}

export async function PATCH(
  request: NextRequest
): Promise<NextResponse<{ success: true } | { error: string }>> {
  let body: {
    doctor_user_id?: unknown;
    verification_status?: unknown;
    action?: unknown;
    reason?: unknown;
  };

  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body.' }, { status: 400 });
  }

  if (typeof body.doctor_user_id !== 'string' || !body.doctor_user_id.trim()) {
    return NextResponse.json({ error: 'doctor_user_id is required.' }, { status: 400 });
  }

  if (
    body.verification_status !== undefined &&
    (typeof body.verification_status !== 'string' ||
      !['pending', 'verified', 'rejected'].includes(body.verification_status))
  ) {
    return NextResponse.json(
      { error: 'A valid verification_status is required.' },
      { status: 400 }
    );
  }

  if (
    body.action !== undefined &&
    (typeof body.action !== 'string' || !['terminate', 'restore'].includes(body.action))
  ) {
    return NextResponse.json({ error: 'A valid action is required.' }, { status: 400 });
  }

  if (
    body.reason !== undefined &&
    body.reason !== null &&
    typeof body.reason !== 'string'
  ) {
    return NextResponse.json({ error: 'reason must be a string.' }, { status: 400 });
  }

  try {
    const adminUser = await requireAdminUserFromRequest(request);

    await mutateAdminDoctor({
      adminUserId: adminUser.id,
      doctorUserId: body.doctor_user_id.trim(),
      verificationStatus: body.verification_status as 'pending' | 'verified' | 'rejected' | undefined,
      action: body.action as 'terminate' | 'restore' | undefined,
      reason: typeof body.reason === 'string' ? body.reason : null,
    });

    return NextResponse.json({ success: true }, { status: 200 });
  } catch (error) {
    console.error('Unexpected error while updating admin doctor review:', error);

    if (error instanceof AdminAuthError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode });
    }

    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Internal server error.' },
      { status: 500 }
    );
  }
}
