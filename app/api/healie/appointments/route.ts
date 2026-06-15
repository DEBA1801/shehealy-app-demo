import { NextRequest, NextResponse } from 'next/server';

import {
  HealieAuthError,
  getHealieConsultationProfileStatus,
  getHealieFullNameFromUser,
  getHealieProfileByUserId,
  requireHealieFeatureAccess,
  requireAuthenticatedUserFromRequest,
} from '@/src/features/healie/lib/healieAuth';
import {
  getHealieConsultationsIndexData,
  getHealieAppointmentHistory,
  type HealieAppointmentBucket,
} from '@/src/features/healie/lib/healiePortal';
import {
  createAppointment,
  type CreateAppointmentResult,
} from '@/src/shared/lib/appointments';
import type { HealieConsultationMissingField } from '@/src/features/healie/lib/healieProfile';

type HealieAppointmentsResponse =
  | Awaited<ReturnType<typeof getHealieAppointmentHistory>>
  | Awaited<ReturnType<typeof getHealieConsultationsIndexData>>
  | { error: string };

type CreateAppointmentRequestBody = {
  healer_user_id?: unknown;
  slot_id?: unknown;
  booking_notes?: unknown;
  healer_profile_path?: unknown;
  coupon_code?: unknown;
};

type CreateAppointmentResponse =
  | CreateAppointmentResult
  | {
      error: string;
      error_code?: 'consultation_profile_incomplete';
      missing_fields?: HealieConsultationMissingField[];
      redirect_to?: string;
    };

function parseNumberParam(value: string | null, fallback: number): number {
  const parsed = Number(value);

  if (!Number.isFinite(parsed) || parsed < 0) {
    return fallback;
  }

  return parsed;
}

export async function GET(
  request: NextRequest
): Promise<NextResponse<HealieAppointmentsResponse>> {
  try {
    const user = await requireAuthenticatedUserFromRequest(request);
    await requireHealieFeatureAccess({
      userId: user.id,
      feature: 'bookings',
    });
    const profile = await getHealieProfileByUserId(user.id);

    if (!profile) {
      return NextResponse.json({ error: 'Please complete your profile details before continuing.' }, { status: 403 });
    }

    const searchParams = request.nextUrl.searchParams;
    const view = searchParams.get('view');
    const bucket = (searchParams.get('bucket') ?? 'all') as HealieAppointmentBucket;
    const limit = Math.min(parseNumberParam(searchParams.get('limit'), 3), 20);

    if (view === 'index') {
      const consultations = await getHealieConsultationsIndexData({
        userId: user.id,
        limit,
      });

      return NextResponse.json(consultations, { status: 200 });
    }

    if (!['all', 'upcoming', 'past'].includes(bucket)) {
      return NextResponse.json({ error: 'Invalid appointment bucket.' }, { status: 400 });
    }

    const appointments = await getHealieAppointmentHistory({
      userId: user.id,
      limit,
      offset: parseNumberParam(searchParams.get('offset'), 0),
      bucket,
    });

    return NextResponse.json(appointments, { status: 200 });
  } catch (error) {
    console.error('Unexpected error while loading healie appointments:', error);

    if (error instanceof HealieAuthError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode });
    }

    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Internal server error.' },
      { status: 500 }
    );
  }
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0;
}

function isSafeHealerProfilePath(value: unknown): value is string {
  return (
    typeof value === 'string' &&
    !value.startsWith('//') &&
    (value === '/healie/healers' ||
      value.startsWith('/healie/healers/') ||
      value.startsWith('/healie/healers?'))
  );
}

function buildConsultationProfileRedirect(params: { nextPath: string }): string {
  return `/healie/profile?next=${encodeURIComponent(params.nextPath)}`;
}

export async function POST(
  request: NextRequest
): Promise<NextResponse<CreateAppointmentResponse>> {
  let body: CreateAppointmentRequestBody;

  try {
    body = (await request.json()) as CreateAppointmentRequestBody;
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body.' }, { status: 400 });
  }

  if (!isNonEmptyString(body.healer_user_id)) {
    return NextResponse.json({ error: 'A valid healer ID is required.' }, { status: 400 });
  }

  if (!isNonEmptyString(body.slot_id)) {
    return NextResponse.json({ error: 'Please select a time slot for your appointment.' }, { status: 400 });
  }

  try {
    const user = await requireAuthenticatedUserFromRequest(request);
    const profile = await getHealieProfileByUserId(user.id);

    if (!profile) {
      return NextResponse.json({ error: 'Please complete your profile details before continuing.' }, { status: 403 });
    }

    const consultationProfile = getHealieConsultationProfileStatus({
      fullName: getHealieFullNameFromUser(user),
      profile,
    });

    if (!consultationProfile.complete) {
      return NextResponse.json(
        {
          error:
            'Please complete your consultation profile before booking an appointment.',
          error_code: 'consultation_profile_incomplete',
          missing_fields: consultationProfile.missingFields,
          redirect_to: buildConsultationProfileRedirect({
            nextPath: isSafeHealerProfilePath(body.healer_profile_path)
              ? body.healer_profile_path
              : '/healie/healers',
          }),
        },
        { status: 403 }
      );
    }

    const booking = await createAppointment({
      userId: user.id,
      healerUserId: body.healer_user_id.trim(),
      slotId: body.slot_id.trim(),
      bookingNotes: typeof body.booking_notes === 'string' ? body.booking_notes : null,
      couponCode: typeof body.coupon_code === 'string' ? body.coupon_code : null,
      healieName: getHealieFullNameFromUser(user) ?? 'SheHealy healie',
      healieEmail: user.email ?? null,
      healiePhone: user.phone ?? null,
    });

    return NextResponse.json(booking, { status: 201 });
  } catch (error) {
    console.error('Unexpected error while creating healie appointment:', error);

    if (error instanceof HealieAuthError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode });
    }

    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Internal server error.' },
      { status: 500 }
    );
  }
}
