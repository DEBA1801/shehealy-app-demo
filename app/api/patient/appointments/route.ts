import { NextRequest, NextResponse } from 'next/server';

import {
  type AppointmentRecord,
  createAppointment,
  listAppointmentsByUserId,
} from '@/src/shared/lib/appointments';
import {
  PatientAuthError,
  requireAuthenticatedUserFromRequest,
} from '@/src/features/patient/lib/patientAuth';

type CreateAppointmentRequestBody = {
  doctor_user_id?: unknown;
  slot_id?: unknown;
  booking_notes?: unknown;
};

type AppointmentResponse =
  | {
      appointments: AppointmentRecord[];
    }
  | {
      appointment: AppointmentRecord;
    }
  | {
      error: string;
    };

function isNonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0;
}

export async function GET(
  request: NextRequest
): Promise<NextResponse<AppointmentResponse>> {
  try {
    const user = await requireAuthenticatedUserFromRequest(request);
    const appointments = await listAppointmentsByUserId(user.id);

    return NextResponse.json({ appointments }, { status: 200 });
  } catch (error) {
    console.error('Unexpected error while loading appointments:', error);

    if (error instanceof PatientAuthError) {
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
        { error: 'Timed out while loading appointments.' },
        { status: 504 }
      );
    }

    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Internal server error.' },
      { status: 500 }
    );
  }
}

export async function POST(
  request: NextRequest
): Promise<NextResponse<AppointmentResponse>> {
  let body: CreateAppointmentRequestBody;

  try {
    body = (await request.json()) as CreateAppointmentRequestBody;
  } catch {
    return NextResponse.json(
      { error: 'Invalid JSON body.' },
      { status: 400 }
    );
  }

  if (!isNonEmptyString(body.doctor_user_id)) {
    return NextResponse.json(
      { error: 'doctor_user_id is required.' },
      { status: 400 }
    );
  }

  if (!isNonEmptyString(body.slot_id)) {
    return NextResponse.json(
      { error: 'slot_id is required.' },
      { status: 400 }
    );
  }

  if (
    body.booking_notes !== undefined &&
    body.booking_notes !== null &&
    typeof body.booking_notes !== 'string'
  ) {
    return NextResponse.json(
      { error: 'booking_notes must be a string when provided.' },
      { status: 400 }
    );
  }

  try {
    const user = await requireAuthenticatedUserFromRequest(request);
    const appointment = await createAppointment({
      userId: user.id,
      doctorUserId: body.doctor_user_id.trim(),
      slotId: body.slot_id.trim(),
      bookingNotes: typeof body.booking_notes === 'string' ? body.booking_notes : null,
    });

    return NextResponse.json({ appointment }, { status: 201 });
  } catch (error) {
    console.error('Unexpected error while creating appointment:', error);

    if (error instanceof PatientAuthError) {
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
        { error: 'Timed out while creating your appointment.' },
        { status: 504 }
      );
    }

    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Internal server error.' },
      { status: 500 }
    );
  }
}
