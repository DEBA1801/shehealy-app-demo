import { NextRequest, NextResponse } from 'next/server';

import {
  PatientAuthError,
  requireAuthenticatedUserFromRequest,
} from '@/src/features/healie/lib/healieAuth';
import { listHealers } from '@/src/shared/lib/doctors';

type PatientHealerSummaryResponse =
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
): Promise<NextResponse<PatientHealerSummaryResponse>> {
  try {
    await requireAuthenticatedUserFromRequest(request);

    const doctors = await listHealers();
    const availableHealers = doctors.filter((doctor) => doctor.slots.length > 0);
    const previewHealer = availableHealers[0] ?? null;

    return NextResponse.json(
      {
        authenticated: true,
        available_count: availableHealers.length,
        preview_doctor: previewHealer
          ? {
              name: previewHealer.name,
              photo_url: previewHealer.photoUrl,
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
