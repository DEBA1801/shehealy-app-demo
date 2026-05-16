import { NextRequest, NextResponse } from 'next/server';

import {
  DoctorAuthError,
  listActiveMedicalSpecializations,
  requireAuthenticatedDoctorFromRequest,
  upsertDoctorProfile,
} from '@/src/features/doctor/lib/doctorAuth';
import { sanitizeDoctorProfileConsultationModes } from '@/src/features/doctor/lib/doctorConsultationModes';
import { normalizeOtpPhoneNumber } from '@/src/shared/lib/authOtp';

type DoctorOnboardingRequestBody = {
  full_name?: unknown;
  photo_path?: unknown;
  phone_number?: unknown;
  license_number?: unknown;
  years_experience?: unknown;
  bio?: unknown;
  languages?: unknown;
  specialization_ids?: unknown;
  primary_specialization_id?: unknown;
  consultation_modes?: unknown;
  fee_amount?: unknown;
  fee_currency?: unknown;
  is_accepting_patients?: unknown;
};

type DoctorOnboardingResponse =
  | {
      success: true;
    }
  | {
      error: string;
    };

export async function POST(
  request: NextRequest
): Promise<NextResponse<DoctorOnboardingResponse>> {
  let body: DoctorOnboardingRequestBody;

  try {
    body = (await request.json()) as DoctorOnboardingRequestBody;
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body.' }, { status: 400 });
  }

  const fullName = typeof body.full_name === 'string' ? body.full_name.trim() : '';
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
  const consultationModes = sanitizeDoctorProfileConsultationModes(
    Array.isArray(body.consultation_modes)
      ? body.consultation_modes.filter(
          (entry): entry is string => typeof entry === 'string'
        )
      : null
  );

  if (!fullName) {
    return NextResponse.json({ error: 'full_name is required.' }, { status: 400 });
  }

  if (!licenseNumber) {
    return NextResponse.json({ error: 'license_number is required.' }, { status: 400 });
  }

  if (!phoneNumber) {
    return NextResponse.json({ error: 'phone_number is required.' }, { status: 400 });
  }

  if (!Number.isFinite(yearsExperience) || yearsExperience < 0) {
    return NextResponse.json(
      { error: 'years_experience must be a valid number.' },
      { status: 400 }
    );
  }

  if (!bio || bio.length < 24) {
    return NextResponse.json(
      { error: 'bio must be at least 24 characters.' },
      { status: 400 }
    );
  }

  if (languages.length === 0) {
    return NextResponse.json(
      { error: 'At least one language is required.' },
      { status: 400 }
    );
  }

  if (specializationIds.length === 0) {
    return NextResponse.json(
      { error: 'At least one specialization is required.' },
      { status: 400 }
    );
  }

  if (
    !Number.isInteger(primarySpecializationId) ||
    !specializationIds.includes(primarySpecializationId)
  ) {
    return NextResponse.json(
      { error: 'A valid primary specialization is required.' },
      { status: 400 }
    );
  }

  if (consultationModes.length === 0) {
    return NextResponse.json(
      { error: 'At least one valid consultation mode is required.' },
      { status: 400 }
    );
  }

  if (
    feeAmount !== null &&
    (!Number.isFinite(feeAmount) || feeAmount < 0)
  ) {
    return NextResponse.json(
      { error: 'fee_amount must be a valid positive number when provided.' },
      { status: 400 }
    );
  }

  if (typeof body.is_accepting_patients !== 'boolean') {
    return NextResponse.json(
      { error: 'is_accepting_patients must be provided.' },
      { status: 400 }
    );
  }

  try {
    const user = await requireAuthenticatedDoctorFromRequest(request);
    const activeSpecializations = await listActiveMedicalSpecializations();
    const validSpecializationIds = new Set(activeSpecializations.map((entry) => entry.id));

    if (specializationIds.some((entry) => !validSpecializationIds.has(entry))) {
      return NextResponse.json(
        { error: 'One or more specialization_ids are invalid.' },
        { status: 400 }
      );
    }

    await upsertDoctorProfile({
      userId: user.id,
      fullName,
      photoPath,
      phoneNumber,
      licenseNumber,
      yearsExperience: Math.trunc(yearsExperience),
      bio,
      languages,
      specializationIds,
      primarySpecializationId,
      consultationModes,
      feeAmount: feeAmount !== null ? Number(feeAmount) : null,
      feeCurrency,
      isAcceptingPatients: body.is_accepting_patients,
    });

    return NextResponse.json({ success: true }, { status: 200 });
  } catch (error) {
    console.error('Unexpected error while completing doctor onboarding:', error);

    if (error instanceof DoctorAuthError) {
      return NextResponse.json(
        { error: error.message },
        { status: error.statusCode }
      );
    }

    if (error instanceof Error && error.message === 'Supabase request timed out.') {
      return NextResponse.json(
        { error: 'Timed out while saving your doctor profile.' },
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
