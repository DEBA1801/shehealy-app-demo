import { NextRequest, NextResponse } from 'next/server';

import {
  PatientAuthError,
  requireAuthenticatedUserFromRequest,
} from '@/src/features/patient/lib/patientAuth';
import { listDoctors } from '@/src/shared/lib/doctors';

type PatientDoctorSummaryResponse =
  | {
      authenticated: true;
      available_count: number;
      preview_doctor: {
        name: string;
        photo_url: string | null;
      } | null;
    }
  | {
      authenticated: false;
      error: string;
    };

export async function GET(
  request: NextRequest
): Promise<NextResponse<PatientDoctorSummaryResponse>> {
  try {
    await requireAuthenticatedUserFromRequest(request);

    const doctors = await listDoctors();
    const availableDoctors = doctors.filter((doctor) => doctor.slots.length > 0);
    const previewDoctor = availableDoctors[0] ?? null;

    return NextResponse.json(
      {
        authenticated: true,
        available_count: availableDoctors.length,
        preview_doctor: previewDoctor
          ? {
              name: previewDoctor.name,
              photo_url: previewDoctor.photoUrl,
            }
          : null,
      },
      { status: 200 }
    );
  } catch (error) {
    console.error('Unexpected error while loading patient doctor summary:', error);

    if (error instanceof PatientAuthError) {
      return NextResponse.json(
        { authenticated: false, error: error.message },
        { status: error.statusCode }
      );
    }

    return NextResponse.json(
      {
        authenticated: false,
        error: error instanceof Error ? error.message : 'Internal server error.',
      },
      { status: 500 }
    );
  }
}
