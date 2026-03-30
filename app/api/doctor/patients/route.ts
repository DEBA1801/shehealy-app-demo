import { NextRequest, NextResponse } from 'next/server';

import { DoctorAuthError, requireAuthenticatedDoctorFromRequest } from '@/src/features/doctor/lib/doctorAuth';
import { listAssignedPatients, type DoctorAssignedPatient } from '@/src/features/doctor/lib/doctorPortal';

type DoctorPatientsResponse =
  | { patients: DoctorAssignedPatient[] }
  | { error: string };

export async function GET(
  request: NextRequest
): Promise<NextResponse<DoctorPatientsResponse>> {
  try {
    const user = await requireAuthenticatedDoctorFromRequest(request);
    const patients = await listAssignedPatients(user.id);

    return NextResponse.json({ patients }, { status: 200 });
  } catch (error) {
    console.error('Unexpected error while loading assigned patients:', error);

    if (error instanceof DoctorAuthError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode });
    }

    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Internal server error.' },
      { status: 500 }
    );
  }
}
