import { NextRequest, NextResponse } from 'next/server';

import {
  HealieAuthError,
  getHealieProfileByUserId,
  requireAuthenticatedUserFromRequest,
  updateHealieUserMetadata,
  upsertHealieConsultationProfile,
} from '@/src/features/healie/lib/healieAuth';
import {
  isValidPastDateOfBirth,
  isValidHealiePhoneNumber,
  normalizeHealieDateOfBirth,
  normalizeHealieFullName,
  normalizeHealieGenderSelfDescribe,
  normalizeHealiePhoneNumber,
  type HealieConsultationGender,
} from '@/src/features/healie/lib/healieProfile';

type HealieProfileRequestBody = {
  full_name?: unknown;
  date_of_birth?: unknown;
  gender?: unknown;
  gender_self_describe?: unknown;
  phone_number?: unknown;
  photo_path?: unknown;
};

type HealieProfileResponse =
  | {
      success: true;
    }
  | {
      error: string;
    };

const VALID_GENDERS: HealieConsultationGender[] = [
  'female',
  'male',
  'non_binary',
  'prefer_not_to_say',
  'self_describe',
];

function isConsultationGender(value: unknown): value is HealieConsultationGender {
  return typeof value === 'string' && VALID_GENDERS.includes(value as HealieConsultationGender);
}

export async function PATCH(
  request: NextRequest
): Promise<NextResponse<HealieProfileResponse>> {
  let body: HealieProfileRequestBody;

  try {
    body = (await request.json()) as HealieProfileRequestBody;
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body.' }, { status: 400 });
  }

  const fullName = normalizeHealieFullName(
    typeof body.full_name === 'string' ? body.full_name : null
  );
  const dateOfBirth = normalizeHealieDateOfBirth(
    typeof body.date_of_birth === 'string' ? body.date_of_birth : null
  );
  const gender = isConsultationGender(body.gender) ? body.gender : null;
  const genderSelfDescribe = normalizeHealieGenderSelfDescribe(
    typeof body.gender_self_describe === 'string' ? body.gender_self_describe : null
  );
  const phoneNumber = normalizeHealiePhoneNumber(
    typeof body.phone_number === 'string' ? body.phone_number : null
  );
  const photoPath =
    typeof body.photo_path === 'string' && body.photo_path.trim()
      ? body.photo_path.trim()
      : body.photo_path === null
        ? null
        : undefined;

  if (!fullName) {
    return NextResponse.json({ error: 'full_name is required.' }, { status: 400 });
  }

  if (!dateOfBirth || !isValidPastDateOfBirth(dateOfBirth)) {
    return NextResponse.json(
      { error: 'date_of_birth must be a valid past date.' },
      { status: 400 }
    );
  }

  if (!gender) {
    return NextResponse.json({ error: 'gender is required.' }, { status: 400 });
  }

  if (gender === 'self_describe' && !genderSelfDescribe) {
    return NextResponse.json(
      { error: 'gender_self_describe is required when gender is self_describe.' },
      { status: 400 }
    );
  }

  if (!phoneNumber || !isValidHealiePhoneNumber(phoneNumber)) {
    return NextResponse.json(
      { error: 'phone_number must be a valid phone number.' },
      { status: 400 }
    );
  }

  try {
    const user = await requireAuthenticatedUserFromRequest(request);
    const existingProfile = await getHealieProfileByUserId(user.id);

    if (!existingProfile) {
      return NextResponse.json(
        { error: 'Please complete your patient profile first.' },
        { status: 403 }
      );
    }

    await updateHealieUserMetadata({
      userId: user.id,
      fullName,
    });

    await upsertHealieConsultationProfile({
      userId: user.id,
      dateOfBirth,
      gender,
      genderSelfDescribe: gender === 'self_describe' ? genderSelfDescribe : null,
      phoneNumber,
      photoPath,
    });

    return NextResponse.json({ success: true }, { status: 200 });
  } catch (error) {
    console.error('Unexpected error while saving patient consultation profile:', error);

    if (error instanceof HealieAuthError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode });
    }

    if (error instanceof Error && error.message === 'Supabase request timed out.') {
      return NextResponse.json(
        { error: 'Timed out while saving your consultation profile.' },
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
