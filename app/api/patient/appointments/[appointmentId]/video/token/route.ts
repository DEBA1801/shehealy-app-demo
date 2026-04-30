import { NextRequest, NextResponse } from 'next/server';

import {
  PatientAuthError,
  requireAuthenticatedUserFromRequest,
} from '@/src/features/patient/lib/patientAuth';
import {
  createAppointmentVideoToken,
  type AppointmentVideoTokenResult,
} from '@/src/shared/lib/videoConsultations';

type RouteContext = {
  params: Promise<{
    appointmentId: string;
  }>;
};

type PatientVideoTokenResponse = AppointmentVideoTokenResult | { error: string };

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
): Promise<NextResponse<PatientVideoTokenResponse>> {
  const { appointmentId } = await context.params;

  if (!appointmentId?.trim()) {
    return NextResponse.json({ error: 'appointmentId is required.' }, { status: 400 });
  }

  try {
    const user = await requireAuthenticatedUserFromRequest(request);
    const token = await createAppointmentVideoToken({
      appointmentId: appointmentId.trim(),
      userId: user.id,
      role: 'patient',
    });

    return NextResponse.json(token, { status: 200 });
  } catch (error) {
    console.error('Unexpected error while creating patient video token:', error);

    if (error instanceof PatientAuthError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode });
    }

    const message = error instanceof Error ? error.message : 'Internal server error.';

    return NextResponse.json(
      { error: message },
      { status: getVideoTokenStatusCode(message) }
    );
  }
}
