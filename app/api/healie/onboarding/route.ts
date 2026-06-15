import { NextRequest, NextResponse } from 'next/server';

import {
  HealieAuthError,
  requireAuthenticatedUserFromRequest,
  updateHealieUserMetadata,
  upsertHealieProfile,
} from '@/src/features/healie/lib/healieAuth';

type HealieOnboardingRequestBody = {
  full_name?: unknown;
  consent_to_ai?: unknown;
  consent_to_data_processing?: unknown;
};

type HealieOnboardingResponse =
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
): Promise<NextResponse<HealieOnboardingResponse>> {
  let body: HealieOnboardingRequestBody;

  try {
    body = (await request.json()) as HealieOnboardingRequestBody;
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
      { error: 'Please enter your full name.' },
      { status: 400 }
    );
  }

  if (!isBoolean(body.consent_to_ai) || !body.consent_to_ai) {
    return NextResponse.json(
      { error: 'Please agree to the AI consent guidelines to proceed.' },
      { status: 400 }
    );
  }

  if (
    !isBoolean(body.consent_to_data_processing) ||
    !body.consent_to_data_processing
  ) {
    return NextResponse.json(
      { error: 'Please agree to the data processing policy to proceed.' },
      { status: 400 }
    );
  }


  try {
    const user = await requireAuthenticatedUserFromRequest(request);

    await updateHealieUserMetadata({
      userId: user.id,
      fullName,
    });

    await upsertHealieProfile({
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

    if (error instanceof HealieAuthError) {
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
