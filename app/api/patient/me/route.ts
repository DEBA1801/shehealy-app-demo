import { NextRequest, NextResponse } from 'next/server';

import {
  PatientAuthError,
  getPatientProfileByUserId,
  requireAuthenticatedUserFromRequest,
} from '@/src/features/patient/lib/patientAuth';

type PatientMeResponse =
  | {
      authenticated: true;
      user: {
        id: string;
        email: string | null;
        full_name: string | null;
      };
      profile_complete: boolean;
      profile: {
        consent_to_ai: boolean;
        consent_to_data_processing: boolean;
      } | null;
    }
  | {
      authenticated: false;
      error: string;
    };

export async function GET(
  request: NextRequest
): Promise<NextResponse<PatientMeResponse>> {
  try {
    const user = await requireAuthenticatedUserFromRequest(request);
    const profile = await getPatientProfileByUserId(user.id);

    return NextResponse.json(
      {
        authenticated: true,
        user: {
          id: user.id,
          email: user.email ?? null,
          full_name:
            typeof user.user_metadata?.full_name === 'string'
              ? user.user_metadata.full_name
              : null,
        },
        profile_complete: Boolean(profile),
        profile: profile
          ? {
              consent_to_ai: profile.consent_to_ai,
              consent_to_data_processing: profile.consent_to_data_processing,
            }
          : null,
      },
      { status: 200 }
    );
  } catch (error) {
    console.error('Unexpected error while loading patient session:', error);

    if (error instanceof PatientAuthError) {
      return NextResponse.json(
        { authenticated: false, error: error.message },
        { status: error.statusCode }
      );
    }

    if (
      error instanceof Error &&
      error.message === 'Supabase request timed out.'
    ) {
      return NextResponse.json(
        { authenticated: false, error: 'Timed out while loading your patient profile.' },
        { status: 504 }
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
