import { NextRequest, NextResponse } from 'next/server';

import {
  DoctorAuthError,
  requireAuthenticatedDoctorFromRequest,
} from '@/src/features/doctor/lib/doctorAuth';
import {
  createAppointmentVideoToken,
  type AppointmentVideoTokenResult,
} from '@/src/shared/lib/videoConsultations';

type RouteContext = {
  params: Promise<{
    appointmentId: string;
  }>;
};

type DoctorVideoTokenResponse = AppointmentVideoTokenResult | { error: string };

function getVideoTokenStatusCode(message: string): number {
  if (message === 'appointment_id was not found.') {
    return 404;
  }

  if (
    message.startsWith('Video access is not available:') ||
    message === 'This appointment is not eligible for video access.'
  ) {
    return 403;
  }

  if (message.startsWith('Missing env var: TWILIO_')) {
    return 503;
  }

  return 500;
}

export async function POST(
  request: NextRequest,
  context: RouteContext
): Promise<NextResponse<DoctorVideoTokenResponse>> {
  const { appointmentId } = await context.params;

  if (!appointmentId?.trim()) {
    return NextResponse.json({ error: 'appointmentId is required.' }, { status: 400 });
  }

  try {
    const user = await requireAuthenticatedDoctorFromRequest(request);
    const token = await createAppointmentVideoToken({
      appointmentId: appointmentId.trim(),
      userId: user.id,
      role: 'doctor',
    });

    return NextResponse.json(token, { status: 200 });
  } catch (error) {
    console.error('Unexpected error while creating doctor video token:', error);

    if (error instanceof DoctorAuthError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode });
    }

    const message = error instanceof Error ? error.message : 'Internal server error.';

    return NextResponse.json(
      { error: message },
      { status: getVideoTokenStatusCode(message) }
    );
  }
}
