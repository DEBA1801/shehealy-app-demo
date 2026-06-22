import { NextRequest, NextResponse } from 'next/server';

import {
  HealieAuthError,
  getHealieConsultationProfileStatus,
  getHealieFullNameFromUser,
  getHealieOnboardingStatus,
  getHealieProfileByUserId,
  requireAuthenticatedUserFromRequest,
} from '@/src/features/healie/lib/healieAuth';
import type { HealieConsultationGender } from '@/src/features/healie/lib/healieProfile';
import { createHealieProfilePhotoSignedUrl } from '@/src/features/healie/lib/healiePhotos';

type HealieMeResponse =
  | {
      authenticated: true;
      profile_complete: boolean;
      user?: {
        id: string;
        email: string | null;
        full_name: string | null;
      };
      consultation_profile_complete?: boolean;
      profile?: {
        consent_to_ai: boolean;
        consent_to_data_processing: boolean;
        consent_version: string | null;
        consent_accepted_at: string | null;
        photo_path: string | null;
        photo_url: string | null;
      } | null;
      consultation_profile?: {
        date_of_birth: string | null;
        gender: HealieConsultationGender | null;
        gender_self_describe: string | null;
        phone_number: string | null;
      } | null;
    }
  | {
      authenticated: false;
      error: string;
    };

export async function GET(
  request: NextRequest
): Promise<NextResponse<HealieMeResponse>> {
  try {
    const user = await requireAuthenticatedUserFromRequest(request);
    const isRouteView = request.nextUrl.searchParams.get('view') === 'route';
    const profile = await getHealieProfileByUserId(user.id);
    const fullName = getHealieFullNameFromUser(user);
    const onboardingStatus = getHealieOnboardingStatus({
      fullName,
      profile,
    });

    if (isRouteView) {
      return NextResponse.json(
        {
          authenticated: true,
          profile_complete: onboardingStatus.complete,
        },
        { status: 200 }
      );
    }

    const consultationStatus = getHealieConsultationProfileStatus({
      fullName,
      profile,
    });
    const photoUrl = await createHealieProfilePhotoSignedUrl(profile?.photo_path ?? null);

    return NextResponse.json(
      {
        authenticated: true,
        user: {
          id: user.id,
          email: user.email ?? null,
          full_name: fullName,
        },
        profile_complete: onboardingStatus.complete,
        consultation_profile_complete: consultationStatus.complete,
        profile: profile
          ? {
              consent_to_ai: profile.consent_to_ai,
              consent_to_data_processing: profile.consent_to_data_processing,
              consent_version: profile.consent_version,
              consent_accepted_at: profile.consent_accepted_at,
              photo_path: profile.photo_path,
              photo_url: photoUrl,
            }
          : null,
        consultation_profile: profile
          ? {
              date_of_birth: profile.date_of_birth,
              gender: profile.gender,
              gender_self_describe: profile.gender_self_describe,
              phone_number: profile.phone_number,
            }
          : null,
      },
      { status: 200 }
    );
  } catch (error) {
    console.error('Unexpected error while loading healie session:', error);

    if (error instanceof HealieAuthError) {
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
        { authenticated: false, error: 'Timed out while loading your healie profile.' },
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
