import { NextRequest, NextResponse } from 'next/server';

import {
  DoctorAuthError,
  getDoctorProfileByUserId,
  getDoctorSpecializationsByUserId,
  listActiveMedicalSpecializations,
  requireAuthenticatedDoctorFromRequest,
} from '@/src/features/doctor/lib/doctorAuth';
import { createDoctorProfilePhotoSignedUrl } from '@/src/features/doctor/lib/doctorPhotos';

type DoctorMeResponse =
  | {
      authenticated: true;
      user: {
        id: string;
        email: string | null;
        full_name: string | null;
      };
      profile_complete: boolean;
      profile: {
        slug: string;
        photo_path: string | null;
        photo_url: string | null;
        license_number: string;
        years_experience: number;
        bio: string;
        languages: string[];
        consultation_modes: string[];
        verification_status: string;
        is_accepting_patients: boolean;
        fee_amount: number | null;
        fee_currency: string | null;
        specializations: Array<{
          id: number;
          name: string;
          code: string;
          is_primary: boolean;
        }>;
      } | null;
      available_specializations: Array<{
        id: number;
        name: string;
        code: string;
      }>;
    }
  | {
      authenticated: false;
      error: string;
    };

export async function GET(
  request: NextRequest
): Promise<NextResponse<DoctorMeResponse>> {
  try {
    const user = await requireAuthenticatedDoctorFromRequest(request);
    const [profile, assignedSpecializations, availableSpecializations] = await Promise.all([
      getDoctorProfileByUserId(user.id),
      getDoctorSpecializationsByUserId(user.id),
      listActiveMedicalSpecializations(),
    ]);
    const photoUrl = await createDoctorProfilePhotoSignedUrl(profile?.photo_path ?? null);
    const allowedSpecializationIds = new Set(
      availableSpecializations.map((entry) => entry.id)
    );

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
              slug: profile.slug,
              photo_path: profile.photo_path ?? null,
              photo_url: photoUrl,
              license_number: profile.license_number,
              years_experience: profile.years_experience,
              bio: profile.bio,
              languages: profile.languages,
              consultation_modes: profile.consultation_modes,
              verification_status: profile.verification_status,
              is_accepting_patients: profile.is_accepting_patients,
              fee_amount: profile.fee_amount,
              fee_currency: profile.fee_currency,
              specializations: assignedSpecializations
                .filter(
                  (entry) =>
                    entry.specialization &&
                    allowedSpecializationIds.has(entry.specialization_id)
                )
                .map((entry) => ({
                  id: entry.specialization_id,
                  name: entry.specialization?.name ?? 'Specialization',
                  code: entry.specialization?.code ?? '',
                  is_primary: entry.is_primary,
                })),
            }
          : null,
        available_specializations: availableSpecializations.map((entry) => ({
          id: entry.id,
          name: entry.name,
          code: entry.code,
        })),
      },
      { status: 200 }
    );
  } catch (error) {
    console.error('Unexpected error while loading doctor session:', error);

    if (error instanceof DoctorAuthError) {
      return NextResponse.json(
        { authenticated: false, error: error.message },
        { status: error.statusCode }
      );
    }

    if (error instanceof Error && error.message === 'Supabase request timed out.') {
      return NextResponse.json(
        { authenticated: false, error: 'Timed out while loading your doctor profile.' },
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
