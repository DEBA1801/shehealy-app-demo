import { NextRequest, NextResponse } from 'next/server';

import {
  HealerAuthError,
  listActiveMedicalSpecializations,
  requireAuthenticatedHealerFromRequest,
  upsertHealerProfile,
  type HealerEducationEntry,
} from '@/src/features/healer/lib/healerAuth';
import { sanitizeHealerProfileConsultationModes } from '@/src/features/healer/lib/healerConsultationModes';
import { normalizeOtpPhoneNumber } from '@/src/shared/lib/authOtp';
import { normalizeHealerSalutation } from '@/src/shared/lib/healerName';
import { normalizeHealerSpecialization } from '@/src/shared/lib/healerSpecialization';

type HealerOnboardingRequestBody = {
  salutation?: unknown;
  specialization?: unknown;
  full_name?: unknown;
  photo_path?: unknown;
  phone_number?: unknown;
  license_number?: unknown;
  years_experience?: unknown;
  bio?: unknown;
  languages?: unknown;
  education?: unknown;
  specialization_ids?: unknown;
  primary_specialization_id?: unknown;
  consultation_modes?: unknown;
  fee_amount?: unknown;
  fee_currency?: unknown;
  is_accepting_healies?: unknown;
};

type HealerOnboardingResponse =
  | {
      success: true;
    }
  | {
      error: string;
    };

export async function POST(
  request: NextRequest
): Promise<NextResponse<HealerOnboardingResponse>> {
  let body: HealerOnboardingRequestBody;

  try {
    body = (await request.json()) as HealerOnboardingRequestBody;
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body.' }, { status: 400 });
  }

  const fullName = typeof body.full_name === 'string' ? body.full_name.trim() : '';
  const salutation = normalizeHealerSalutation(
    typeof body.salutation === 'string' ? body.salutation : null
  );
  const specialization = normalizeHealerSpecialization(body.specialization);
  const licenseNumber =
    typeof body.license_number === 'string' ? body.license_number.trim() : '';
  const phoneNumber = normalizeOtpPhoneNumber(
    typeof body.phone_number === 'string' ? body.phone_number : null
  );
  const photoPath =
    typeof body.photo_path === 'string' && body.photo_path.trim()
      ? body.photo_path.trim()
      : null;
  const bio = typeof body.bio === 'string' ? body.bio.trim() : '';
  const feeCurrency =
    typeof body.fee_currency === 'string' ? body.fee_currency.trim().toUpperCase() : 'INR';
  const yearsExperience =
    typeof body.years_experience === 'number'
      ? body.years_experience
      : Number(body.years_experience);
  const feeAmount =
    body.fee_amount === null || body.fee_amount === undefined || body.fee_amount === ''
      ? null
      : typeof body.fee_amount === 'number'
        ? body.fee_amount
        : Number(body.fee_amount);
  const languages = Array.isArray(body.languages)
    ? body.languages
        .filter((entry): entry is string => typeof entry === 'string')
        .map((entry) => entry.trim())
        .filter(Boolean)
    : [];
  const education = Array.isArray(body.education)
    ? body.education
        .map((entry): HealerEducationEntry | null => {
          if (!entry || typeof entry !== 'object') {
            return null;
          }
          const { school_college, degree, passing_year } = entry as Record<string, unknown>;
          if (
            typeof school_college !== 'string' ||
            typeof degree !== 'string' ||
            (typeof passing_year !== 'string' && typeof passing_year !== 'number')
          ) {
            return null;
          }
          return {
            school_college: school_college.trim(),
            degree: degree.trim(),
            passing_year: String(passing_year).trim(),
          };
        })
        .filter((entry): entry is HealerEducationEntry => entry !== null)
    : [];
  const specializationIds = Array.isArray(body.specialization_ids)
    ? body.specialization_ids
        .map((entry) =>
          typeof entry === 'number' ? entry : Number(entry)
        )
        .filter((entry) => Number.isInteger(entry) && entry > 0)
    : [];
  const primarySpecializationId =
    typeof body.primary_specialization_id === 'number'
      ? body.primary_specialization_id
      : Number(body.primary_specialization_id);
  const consultationModes = sanitizeHealerProfileConsultationModes(
    Array.isArray(body.consultation_modes)
      ? body.consultation_modes.filter(
          (entry): entry is string => typeof entry === 'string'
        )
      : null
  );

  if (!fullName) {
    return NextResponse.json({ error: 'Please enter your full name.' }, { status: 400 });
  }

  if (!specialization) {
    return NextResponse.json(
      { error: 'Please select your specialization.' },
      { status: 400 }
    );
  }

  if (salutation === 'Dr' && !licenseNumber) {
    return NextResponse.json(
      { error: 'License/RCI Number is required when using Dr.' },
      { status: 400 }
    );
  }

  if (!phoneNumber) {
    return NextResponse.json({ error: 'Please enter your phone number.' }, { status: 400 });
  }

  if (!Number.isFinite(yearsExperience) || yearsExperience < 0) {
    return NextResponse.json(
      { error: 'Please enter a valid number of years of experience.' },
      { status: 400 }
    );
  }

  if (languages.length === 0) {
    return NextResponse.json(
      { error: 'Please select at least one language you speak.' },
      { status: 400 }
    );
  }
  if (education.length === 0) {
    return NextResponse.json(
      { error: 'Please add at least one educational qualification.' },
      { status: 400 }
    );
  }

  for (const entry of education) {
    if (!entry.school_college || !entry.degree || !entry.passing_year) {
      return NextResponse.json(
        { error: 'Please fill in all education fields (School/College, Degree, and Passing Year).' },
        { status: 400 }
      );
    }
  }

  if (specializationIds.length === 0) {
    return NextResponse.json(
      { error: 'Please select at least one specialization.' },
      { status: 400 }
    );
  }

  if (
    !Number.isInteger(primarySpecializationId) ||
    !specializationIds.includes(primarySpecializationId)
  ) {
    return NextResponse.json(
      { error: 'Please select a primary specialization.' },
      { status: 400 }
    );
  }

  if (consultationModes.length === 0) {
    return NextResponse.json(
      { error: 'Please select at least one consultation mode (e.g. Chat, Video, In-Person).' },
      { status: 400 }
    );
  }

  if (feeAmount === null) {
    return NextResponse.json(
      { error: 'Please enter your consultation fee.' },
      { status: 400 }
    );
  }

  if (
    !Number.isFinite(feeAmount) || feeAmount < 0
  ) {
    return NextResponse.json(
      { error: 'Please enter a valid positive number for the consultation fee.' },
      { status: 400 }
    );
  }

  if (typeof body.is_accepting_healies !== 'boolean') {
    return NextResponse.json(
      { error: 'Please indicate whether you are currently accepting new patients.' },
      { status: 400 }
    );
  }


  try {
    const user = await requireAuthenticatedHealerFromRequest(request);
    const activeSpecializations = await listActiveMedicalSpecializations();
    const validSpecializationIds = new Set(activeSpecializations.map((entry) => entry.id));

    if (specializationIds.some((entry) => !validSpecializationIds.has(entry))) {
      return NextResponse.json(
        { error: 'One or more specialization_ids are invalid.' },
        { status: 400 }
      );
    }

    await upsertHealerProfile({
      userId: user.id,
      salutation,
      specialization,
      fullName,
      photoPath,
      phoneNumber,
      licenseNumber,
      yearsExperience: Math.trunc(yearsExperience),
      bio,
      languages,
      education,
      specializationIds,
      primarySpecializationId,
      consultationModes,
      feeAmount: feeAmount !== null ? Number(feeAmount) : null,
      feeCurrency,
      isAcceptingHealies: body.is_accepting_healies,
    });

    return NextResponse.json({ success: true }, { status: 200 });
  } catch (error) {
    console.error('Unexpected error while completing healer onboarding:', error);

    if (error instanceof HealerAuthError) {
      return NextResponse.json(
        { error: error.message },
        { status: error.statusCode }
      );
    }

    if (error instanceof Error && error.message === 'Supabase request timed out.') {
      return NextResponse.json(
        { error: 'Timed out while saving your healer profile.' },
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
