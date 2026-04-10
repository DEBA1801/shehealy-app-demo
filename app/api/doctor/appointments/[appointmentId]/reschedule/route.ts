import { NextRequest, NextResponse } from 'next/server';

import {
  DoctorAuthError,
  requireAuthenticatedDoctorFromRequest,
} from '@/src/features/doctor/lib/doctorAuth';
import {
  getDoctorAppointmentRescheduleData,
  rescheduleDoctorAppointment,
  type DoctorAppointmentRescheduleData,
} from '@/src/features/doctor/lib/doctorPortal';

type DoctorAppointmentRescheduleApiResponse =
  | DoctorAppointmentRescheduleData
  | { error: string };

type RouteContext = {
  params: Promise<{
    appointmentId: string;
  }>;
};

function getStatusCodeForDoctorRescheduleError(error: unknown): number {
  if (!(error instanceof Error)) {
    return 500;
  }

  if (error.message === 'appointment_id was not found.') {
    return 404;
  }

  if (
    error.message === 'Only requested or confirmed appointments can be rescheduled.' ||
    error.message === 'Only future requested or confirmed appointments can be rescheduled.' ||
    error.message === 'Please choose a valid future start and end time.' ||
    error.message === 'Appointments can only be rescheduled to a future time.' ||
    error.message === 'The selected time overlaps with another booked appointment.'
  ) {
    return 400;
  }

  return 500;
}

export async function GET(
  request: NextRequest,
  context: RouteContext
): Promise<NextResponse<DoctorAppointmentRescheduleApiResponse>> {
  try {
    const user = await requireAuthenticatedDoctorFromRequest(request);
    const { appointmentId } = await context.params;
    const detail = await getDoctorAppointmentRescheduleData({
      doctorUserId: user.id,
      appointmentId,
    });

    return NextResponse.json(detail, { status: 200 });
  } catch (error) {
    console.error('Unexpected error while loading doctor appointment reschedule data:', error);

    if (error instanceof DoctorAuthError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode });
    }

    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Internal server error.' },
      { status: getStatusCodeForDoctorRescheduleError(error) }
    );
  }
}

export async function PATCH(
  request: NextRequest,
  context: RouteContext
): Promise<NextResponse<DoctorAppointmentRescheduleApiResponse>> {
  let body: {
    starts_at?: unknown;
    ends_at?: unknown;
    reason?: unknown;
    notify_patient?: unknown;
    notify_doctor?: unknown;
  };

  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body.' }, { status: 400 });
  }

  if (typeof body.starts_at !== 'string' || typeof body.ends_at !== 'string') {
    return NextResponse.json(
      { error: 'starts_at and ends_at are required.' },
      { status: 400 }
    );
  }

  try {
    const user = await requireAuthenticatedDoctorFromRequest(request);
    const { appointmentId } = await context.params;
    const detail = await rescheduleDoctorAppointment({
      doctorUserId: user.id,
      appointmentId,
      startsAt: body.starts_at,
      endsAt: body.ends_at,
      reason: typeof body.reason === 'string' ? body.reason : null,
      notifyPatient: body.notify_patient !== false,
      notifyDoctor: body.notify_doctor !== false,
    });

    return NextResponse.json(detail, { status: 200 });
  } catch (error) {
    console.error('Unexpected error while rescheduling doctor appointment:', error);

    if (error instanceof DoctorAuthError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode });
    }

    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Internal server error.' },
      { status: getStatusCodeForDoctorRescheduleError(error) }
    );
  }
}
