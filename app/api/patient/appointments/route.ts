import { NextRequest, NextResponse } from 'next/server';

import {
  PatientAuthError,
  getPatientConsultationProfileStatus,
  getPatientFullNameFromUser,
  getPatientProfileByUserId,
  requirePatientFeatureAccess,
  requireAuthenticatedUserFromRequest,
} from '@/src/features/patient/lib/patientAuth';
import {
  getPatientConsultationsIndexData,
  getPatientAppointmentHistory,
  type PatientAppointmentBucket,
} from '@/src/features/patient/lib/patientPortal';
import {
  createAppointment,
  type CreateAppointmentResult,
} from '@/src/shared/lib/appointments';
import type { PatientConsultationMissingField } from '@/src/features/patient/lib/patientProfile';

type PatientAppointmentsResponse =
  | Awaited<ReturnType<typeof getPatientAppointmentHistory>>
  | Awaited<ReturnType<typeof getPatientConsultationsIndexData>>
  | { error: string };

type CreateAppointmentRequestBody = {
  doctor_user_id?: unknown;
  slot_id?: unknown;
  booking_notes?: unknown;
  doctor_profile_path?: unknown;
  coupon_code?: unknown;
};

type CreateAppointmentResponse =
  | CreateAppointmentResult
  | {
      error: string;
      error_code?: 'consultation_profile_incomplete';
      missing_fields?: PatientConsultationMissingField[];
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
): Promise<NextResponse<PatientAppointmentsResponse>> {
  try {
    const user = await requireAuthenticatedUserFromRequest(request);
    await requirePatientFeatureAccess({
      userId: user.id,
      feature: 'bookings',
    });
    const profile = await getPatientProfileByUserId(user.id);

    if (!profile) {
      return NextResponse.json({ error: 'Please complete your patient profile.' }, { status: 403 });
    }

    const searchParams = request.nextUrl.searchParams;
    const view = searchParams.get('view');
    const bucket = (searchParams.get('bucket') ?? 'all') as PatientAppointmentBucket;
    const limit = Math.min(parseNumberParam(searchParams.get('limit'), 3), 20);

    if (view === 'index') {
      const consultations = await getPatientConsultationsIndexData({
        userId: user.id,
        limit,
      });

      return NextResponse.json(consultations, { status: 200 });
    }

    if (!['all', 'upcoming', 'past'].includes(bucket)) {
      return NextResponse.json({ error: 'Invalid appointment bucket.' }, { status: 400 });
    }

    const appointments = await getPatientAppointmentHistory({
      userId: user.id,
      limit,
      offset: parseNumberParam(searchParams.get('offset'), 0),
      bucket,
    });

    return NextResponse.json(appointments, { status: 200 });
  } catch (error) {
    console.error('Unexpected error while loading patient appointments:', error);

    if (error instanceof PatientAuthError) {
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

function isSafeDoctorProfilePath(value: unknown): value is string {
  return (
    typeof value === 'string' &&
    !value.startsWith('//') &&
    (value === '/patient/doctors' ||
      value.startsWith('/patient/doctors/') ||
      value.startsWith('/patient/doctors?'))
  );
}

function buildConsultationProfileRedirect(params: { nextPath: string }): string {
  return `/patient/profile?next=${encodeURIComponent(params.nextPath)}`;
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

  if (!isNonEmptyString(body.doctor_user_id)) {
    return NextResponse.json({ error: 'doctor_user_id is required.' }, { status: 400 });
  }

  if (!isNonEmptyString(body.slot_id)) {
    return NextResponse.json({ error: 'slot_id is required.' }, { status: 400 });
  }

  try {
    const user = await requireAuthenticatedUserFromRequest(request);
    const profile = await getPatientProfileByUserId(user.id);

    if (!profile) {
      return NextResponse.json({ error: 'Please complete your patient profile.' }, { status: 403 });
    }

    const consultationProfile = getPatientConsultationProfileStatus({
      fullName: getPatientFullNameFromUser(user),
      profile,
    });

    if (!consultationProfile.complete) {
      return NextResponse.json(
        {
          error:
            'Please complete your consultation profile before booking a doctor consultation.',
          error_code: 'consultation_profile_incomplete',
          missing_fields: consultationProfile.missingFields,
          redirect_to: buildConsultationProfileRedirect({
            nextPath: isSafeDoctorProfilePath(body.doctor_profile_path)
              ? body.doctor_profile_path
              : '/patient/doctors',
          }),
        },
        { status: 403 }
      );
    }

    const booking = await createAppointment({
      userId: user.id,
      doctorUserId: body.doctor_user_id.trim(),
      slotId: body.slot_id.trim(),
      bookingNotes: typeof body.booking_notes === 'string' ? body.booking_notes : null,
      couponCode: typeof body.coupon_code === 'string' ? body.coupon_code : null,
      patientName: getPatientFullNameFromUser(user) ?? 'SheHealy patient',
      patientEmail: user.email ?? null,
      patientPhone: user.phone ?? null,
    });

    return NextResponse.json(booking, { status: 201 });
  } catch (error) {
    console.error('Unexpected error while creating patient appointment:', error);

    if (error instanceof PatientAuthError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode });
    }

    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Internal server error.' },
      { status: 500 }
    );
  }
}
