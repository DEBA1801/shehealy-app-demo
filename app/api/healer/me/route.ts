import { NextRequest, NextResponse } from "next/server";
import { getHealerRecurringAvailabilityRule } from "@/src/shared/lib/healerRecurringAvailability";

import {
  HealerAuthError,
  getHealerProfileByUserId,
  getHealerSpecializationsByUserId,
  listActiveMedicalSpecializations,
  requireAuthenticatedHealerFromRequest,
  type HealerEducationEntry,
  parseHealerEducation,
} from "@/src/features/healer/lib/healerAuth";
import { createHealerProfilePhotoSignedUrl } from "@/src/features/healer/lib/healerPhotos";
import type { HealerSalutation } from "@/src/shared/lib/healerName";
import type { HealerSpecialization } from "@/src/shared/lib/healerSpecialization";

type HealerMeResponse =
  | {
      authenticated: true;
      profile_complete: boolean;
      user?: {
        id: string;
        email: string | null;
        full_name: string | null;
      };
      profile?: {
        slug: string;
        photo_path: string | null;
        photo_url: string | null;
        phone_number: string | null;
        salutation: HealerSalutation;
        specialization: HealerSpecialization | null;
        license_number: string | null;
        years_experience: number;
        bio: string;
        languages: string[];
        education: HealerEducationEntry[];
        consultation_modes: string[];
        verification_status: string;
        is_accepting_healies: boolean;
        fee_amount: number | null;
        fee_currency: string | null;
        specializations: Array<{
          id: number;
          name: string;
          code: string;
          is_primary: boolean;
        }>;
      } | null;
      available_specializations?: Array<{
        id: number;
        name: string;
        code: string;
      }>;
      recurring_availability?: {
        weekdays: number[];
        start_time: string;
        end_time: string;
        timezone: string;
        mode: string;
        location_label: string | null;
      } | null;
    }
  | {
      authenticated: false;
      error: string;
    };

export async function GET(
  request: NextRequest,
): Promise<NextResponse<HealerMeResponse>> {
  try {
    const user = await requireAuthenticatedHealerFromRequest(request);
    const isRouteView = request.nextUrl.searchParams.get("view") === "route";
    const isDashboardView =
      request.nextUrl.searchParams.get("view") === "dashboard";
    const healerProfile = await getHealerProfileByUserId(user.id);
    const recurringAvailability = healerProfile
      ? await getHealerRecurringAvailabilityRule(user.id)
      : null;

    if (isRouteView) {
      return NextResponse.json(
        {
          authenticated: true,
          profile_complete: Boolean(healerProfile) && Boolean(recurringAvailability),
        },
        { status: 200 },
      );
    }

    if (isDashboardView) {
      const photoUrl = await createHealerProfilePhotoSignedUrl(
        healerProfile?.photo_path ?? null,
      );

      return NextResponse.json(
        {
          authenticated: true,
          user: {
            id: user.id,
            email: user.email ?? null,
            full_name:
              typeof user.user_metadata?.full_name === "string"
                ? user.user_metadata.full_name
                : null,
          },
          profile_complete: Boolean(healerProfile) && Boolean(recurringAvailability),
          profile: healerProfile
            ? {
                slug: healerProfile.slug,
                photo_path: healerProfile.photo_path ?? null,
                photo_url: photoUrl,
                phone_number: healerProfile.phone_number ?? null,
                salutation: healerProfile.salutation,
                specialization: healerProfile.specialization,
                license_number: "",
                years_experience: 0,
                bio: "",
                languages: [],
                education: [],
                consultation_modes: [],
                verification_status: healerProfile.verification_status,
                is_accepting_healies: healerProfile.is_accepting_healies,
                fee_amount: null,
                fee_currency: null,
                specializations: [],
              }
            : null,
        },
        {
          status: 200,
          headers: {
            "Cache-Control": "private, no-store",
            Vary: "Authorization",
          },
        },
      );
    }

    const [profile, assignedSpecializations, availableSpecializations] =
      await Promise.all([
        Promise.resolve(healerProfile),
        getHealerSpecializationsByUserId(user.id),
        listActiveMedicalSpecializations(),
      ]);
    const photoUrl = await createHealerProfilePhotoSignedUrl(
      profile?.photo_path ?? null,
    );
    const allowedSpecializationIds = new Set(
      availableSpecializations.map((entry) => entry.id),
    );

    return NextResponse.json(
      {
        authenticated: true,
        user: {
          id: user.id,
          email: user.email ?? null,
          full_name:
            typeof user.user_metadata?.full_name === "string"
              ? user.user_metadata.full_name
              : null,
        },
        profile_complete: Boolean(profile) && Boolean(recurringAvailability),
        profile: profile
          ? {
              slug: profile.slug,
              photo_path: profile.photo_path ?? null,
              photo_url: photoUrl,
              phone_number: profile.phone_number ?? null,
              salutation: profile.salutation,
              specialization: profile.specialization,
              license_number: profile.license_number,
              years_experience: profile.years_experience,
              bio: profile.bio,
              languages: profile.languages,
              education: parseHealerEducation(profile.education),
              consultation_modes: profile.consultation_modes,
              verification_status: profile.verification_status,
              is_accepting_healies: profile.is_accepting_healies,
              fee_amount: profile.fee_amount,
              fee_currency: profile.fee_currency,
              specializations: assignedSpecializations
                .filter(
                  (entry) =>
                    entry.specialization &&
                    allowedSpecializationIds.has(entry.specialization_id),
                )
                .map((entry) => ({
                  id: entry.specialization_id,
                  name: entry.specialization?.name ?? "Specialization",
                  code: entry.specialization?.code ?? "",
                  is_primary: entry.is_primary,
                })),
            }
          : null,
        available_specializations: availableSpecializations.map((entry) => ({
          id: entry.id,
          name: entry.name,
          code: entry.code,
        })),
        recurring_availability: recurringAvailability
          ? {
              weekdays: recurringAvailability.weekdays,
              start_time: recurringAvailability.start_time,
              end_time: recurringAvailability.end_time,
              timezone: recurringAvailability.timezone,
              mode: recurringAvailability.mode,
              location_label: recurringAvailability.location_label,
            }
          : null,
      },
      { status: 200 },
    );
  } catch (error) {
    console.error("Unexpected error while loading healer session:", error);

    if (error instanceof HealerAuthError) {
      return NextResponse.json(
        { authenticated: false, error: error.message },
        { status: error.statusCode },
      );
    }

    if (
      error instanceof Error &&
      error.message === "Supabase request timed out."
    ) {
      return NextResponse.json(
        {
          authenticated: false,
          error: "Timed out while loading your healer profile.",
        },
        { status: 504 },
      );
    }

    return NextResponse.json(
      {
        authenticated: false,
        error:
          error instanceof Error ? error.message : "Internal server error.",
      },
      { status: 500 },
    );
  }
}
