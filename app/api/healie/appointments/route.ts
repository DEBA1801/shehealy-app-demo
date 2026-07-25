import { NextRequest, NextResponse } from 'next/server';

import { getCustomerSafeErrorMessage } from '@/src/shared/lib/customerSafeErrors';

import {
  HealieAuthError,
  getHealieProfileByUserId,
  requireHealieFeatureAccess,
  requireAuthenticatedUserFromRequest,
  updateHealieUserMetadata,
  upsertHealieProfile,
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
import {
  getBookingIntakeValidationErrors,
  normalizeBookingIntake,
  type BookingPersonalSnapshot,
} from '@/src/features/healie/lib/healerBookingFlow';
import { normalizeOtpEmail, normalizeOtpPhoneNumber } from '@/src/shared/lib/authOtp';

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
  booking_intake?: unknown;
  personal_snapshot?: unknown;
};

type CreateAppointmentResponse =
  | CreateAppointmentResult
  | {
      error: string;
      validation_errors?: string[];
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

    const safeMessage = getCustomerSafeErrorMessage(
      error,
      'Unable to load your appointments right now. Please try again shortly.'
    );
    return NextResponse.json(
      { error: safeMessage },
      { status: 500 }
    );
  }
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function normalizePersonalSnapshot(
  value: unknown,
  verifiedEmail: string | null | undefined
): { snapshot: BookingPersonalSnapshot | null; errors: string[] } {
  const errors: string[] = [];

  if (!isRecord(value)) {
    return {
      snapshot: null,
      errors: ['Please add your name, verified email, phone number, and consent.'],
    };
  }

  const fullName = typeof value.full_name === 'string' ? value.full_name.trim() : '';
  const email = normalizeOtpEmail(typeof value.email === 'string' ? value.email : '');
  const phoneNumber = normalizeOtpPhoneNumber(
    typeof value.phone_number === 'string' ? value.phone_number : ''
  );
  const normalizedVerifiedEmail = normalizeOtpEmail(verifiedEmail ?? '');

  if (!fullName) {
    errors.push('Please enter your full name.');
  }

  if (!email) {
    errors.push('Please enter a valid email address.');
  } else if (!normalizedVerifiedEmail || email !== normalizedVerifiedEmail) {
    errors.push('Please verify the same email address before booking.');
  }

  if (!phoneNumber) {
    errors.push('Please enter a valid phone number.');
  }

  if (value.consent_to_ai !== true) {
    errors.push('Please accept the AI consent guidelines to proceed.');
  }

  if (value.consent_to_data_processing !== true) {
    errors.push('Please accept the data processing policy to proceed.');
  }

  if (errors.length > 0 || !email || !phoneNumber) {
    return { snapshot: null, errors };
  }

  return {
    snapshot: {
      full_name: fullName,
      email,
      phone_number: phoneNumber,
      consent_to_ai: true,
      consent_to_data_processing: true,
    },
    errors: [],
  };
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
    await requireHealieFeatureAccess({
      userId: user.id,
      feature: 'bookings',
    });

    const bookingIntakeErrors = getBookingIntakeValidationErrors(
      isRecord(body.booking_intake) ? body.booking_intake : null
    );
    const bookingIntake = normalizeBookingIntake(body.booking_intake);
    const personalSnapshotResult = normalizePersonalSnapshot(
      body.personal_snapshot,
      user.email
    );
    const validationErrors = [
      ...bookingIntakeErrors,
      ...personalSnapshotResult.errors,
    ];

    if (validationErrors.length > 0 || !bookingIntake || !personalSnapshotResult.snapshot) {
      return NextResponse.json(
        {
          error: validationErrors[0] ?? 'Please complete your booking details.',
          validation_errors: validationErrors,
        },
        { status: 400 }
      );
    }

    await updateHealieUserMetadata({
      userId: user.id,
      fullName: personalSnapshotResult.snapshot.full_name,
    });
    await upsertHealieProfile({
      userId: user.id,
      consentToAi: personalSnapshotResult.snapshot.consent_to_ai,
      consentToDataProcessing:
        personalSnapshotResult.snapshot.consent_to_data_processing,
    });

    const booking = await createAppointment({
      userId: user.id,
      healerUserId: body.healer_user_id.trim(),
      slotId: body.slot_id.trim(),
      bookingNotes: typeof body.booking_notes === 'string' ? body.booking_notes : null,
      bookingIntake,
      personalSnapshot: personalSnapshotResult.snapshot,
      couponCode: typeof body.coupon_code === 'string' ? body.coupon_code : null,
      healieName: personalSnapshotResult.snapshot.full_name,
      healieEmail: personalSnapshotResult.snapshot.email,
      healiePhone: personalSnapshotResult.snapshot.phone_number,
    });

    return NextResponse.json(booking, { status: 201 });
  } catch (error) {
    console.error('Unexpected error while creating healie appointment:', error);

    if (error instanceof HealieAuthError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode });
    }

    const safeMessage = getCustomerSafeErrorMessage(
      error,
      'Unable to book your consultation right now. Please try again shortly.'
    );
    return NextResponse.json(
      { error: safeMessage },
      { status: 500 }
    );
  }
}
