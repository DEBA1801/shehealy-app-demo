import { NextRequest, NextResponse } from 'next/server';

import { AdminAuthError, requireAdminUserFromRequest } from '@/src/features/admin/lib/adminAuth';
import {
  listDoctorsForAdmin,
  restoreDoctorProfile,
  terminateDoctorProfile,
  updateDoctorVerificationStatus,
} from '@/src/features/doctor/lib/doctorPortal';

type AdminDoctorsResponse =
  | { doctors: Awaited<ReturnType<typeof listDoctorsForAdmin>> }
  | { success: true }
  | { error: string };

export async function GET(
  request: NextRequest
): Promise<NextResponse<AdminDoctorsResponse>> {
  try {
    await requireAdminUserFromRequest(request);
    const doctors = await listDoctorsForAdmin();

    return NextResponse.json({ doctors }, { status: 200 });
  } catch (error) {
    console.error('Unexpected error while loading admin doctor review:', error);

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
): Promise<NextResponse<AdminDoctorsResponse>> {
  let body: {
    doctor_user_id?: unknown;
    verification_status?: unknown;
    action?: unknown;
  };

  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body.' }, { status: 400 });
  }

  if (typeof body.doctor_user_id !== 'string' || !body.doctor_user_id.trim()) {
    return NextResponse.json({ error: 'doctor_user_id is required.' }, { status: 400 });
  }

  try {
    await requireAdminUserFromRequest(request);

    if (body.action === 'terminate') {
      await terminateDoctorProfile({
        doctorUserId: body.doctor_user_id.trim(),
      });

      return NextResponse.json({ success: true }, { status: 200 });
    }

    if (body.action === 'restore') {
      await restoreDoctorProfile({
        doctorUserId: body.doctor_user_id.trim(),
      });

      return NextResponse.json({ success: true }, { status: 200 });
    }

    if (
      typeof body.verification_status !== 'string' ||
      !['pending', 'verified', 'rejected'].includes(body.verification_status)
    ) {
      return NextResponse.json(
        { error: 'A valid verification_status is required.' },
        { status: 400 }
      );
    }

    await updateDoctorVerificationStatus({
      doctorUserId: body.doctor_user_id.trim(),
      verificationStatus: body.verification_status as 'pending' | 'verified' | 'rejected',
    });

    return NextResponse.json({ success: true }, { status: 200 });
  } catch (error) {
    console.error('Unexpected error while updating doctor verification:', error);

    if (error instanceof AdminAuthError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode });
    }

    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Internal server error.' },
      { status: 500 }
    );
  }
}
