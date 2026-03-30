import { NextRequest, NextResponse } from 'next/server';

import {
  PatientAuthError,
  requireAuthenticatedUserFromRequest,
  updatePatientUserMetadata,
  upsertPatientProfile,
} from '@/src/features/patient/lib/patientAuth';

type PatientOnboardingRequestBody = {
  full_name?: unknown;
  consent_to_ai?: unknown;
  consent_to_data_processing?: unknown;
};

type PatientOnboardingResponse =
  | {
      success: true;
    }
  | {
      error: string;
    };

function isBoolean(value: unknown): value is boolean {
  return typeof value === 'boolean';
}

export async function POST(
  request: NextRequest
): Promise<NextResponse<PatientOnboardingResponse>> {
  let body: PatientOnboardingRequestBody;

  try {
    body = (await request.json()) as PatientOnboardingRequestBody;
  } catch {
    return NextResponse.json(
      { error: 'Invalid JSON body.' },
      { status: 400 }
    );
  }

  const fullName =
    typeof body.full_name === 'string' ? body.full_name.trim() : '';

  if (!fullName) {
    return NextResponse.json(
      { error: 'full_name is required.' },
      { status: 400 }
    );
  }

  if (!isBoolean(body.consent_to_ai) || !body.consent_to_ai) {
    return NextResponse.json(
      { error: 'consent_to_ai must be accepted.' },
      { status: 400 }
    );
  }

  if (
    !isBoolean(body.consent_to_data_processing) ||
    !body.consent_to_data_processing
  ) {
    return NextResponse.json(
      { error: 'consent_to_data_processing must be accepted.' },
      { status: 400 }
    );
  }

  try {
    const user = await requireAuthenticatedUserFromRequest(request);

    await updatePatientUserMetadata({
      userId: user.id,
      fullName,
    });

    await upsertPatientProfile({
      userId: user.id,
      consentToAi: body.consent_to_ai,
      consentToDataProcessing: body.consent_to_data_processing,
    });

    return NextResponse.json(
      { success: true },
      { status: 200 }
    );
  } catch (error) {
    console.error('Unexpected error while completing onboarding:', error);

    if (error instanceof PatientAuthError) {
      return NextResponse.json(
        { error: error.message },
        { status: error.statusCode }
      );
    }

    if (
      error instanceof Error &&
      error.message === 'Supabase request timed out.'
    ) {
      return NextResponse.json(
        { error: 'Timed out while saving your onboarding details.' },
        { status: 504 }
      );
    }

    return NextResponse.json(
      {
        error: error instanceof Error ? error.message : 'Internal server error.',
      },
      { status: 500 }
    );
  }
}
