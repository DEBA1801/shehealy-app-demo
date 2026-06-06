import { NextRequest, NextResponse } from 'next/server';

import { DoctorAuthError, requireAuthenticatedDoctorFromRequest } from '@/src/features/doctor/lib/doctorAuth';
import {
  getDoctorPatientProfileDetail,
  type DoctorPatientProfileDetail,
} from '@/src/features/doctor/lib/doctorPortal';

type DoctorPatientProfileResponse =
  | DoctorPatientProfileDetail
  | { error: string };

type RouteContext = {
  params: Promise<{
    patientUserId: string;
  }>;
};

export async function GET(
  request: NextRequest,
  context: RouteContext
): Promise<NextResponse<DoctorPatientProfileResponse>> {
  try {
    const user = await requireAuthenticatedDoctorFromRequest(request);
    const { patientUserId } = await context.params;
    const detail = await getDoctorPatientProfileDetail({
      doctorUserId: user.id,
      healieUserId: patientUserId,
    });

    return NextResponse.json(detail, { status: 200 });
  } catch (error) {
    console.error('Unexpected error while loading doctor patient profile:', error);

    if (error instanceof DoctorAuthError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode });
    }

    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Internal server error.' },
      { status: 500 }
    );
  }
}
