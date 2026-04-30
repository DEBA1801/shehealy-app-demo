import { NextRequest, NextResponse } from 'next/server';

import {
  PatientAuthError,
  requireAuthenticatedUserFromRequest,
} from '@/src/features/patient/lib/patientAuth';
import {
  getAppointmentVideoAccessForUser,
  type AppointmentVideoAccessState,
} from '@/src/shared/lib/videoConsultations';

type RouteContext = {
  params: Promise<{
    appointmentId: string;
  }>;
};

type PatientVideoAccessResponse = AppointmentVideoAccessState | { error: string };

export async function GET(
  request: NextRequest,
  context: RouteContext
): Promise<NextResponse<PatientVideoAccessResponse>> {
  const { appointmentId } = await context.params;

  if (!appointmentId?.trim()) {
    return NextResponse.json({ error: 'appointmentId is required.' }, { status: 400 });
  }

  try {
    const user = await requireAuthenticatedUserFromRequest(request);
    const access = await getAppointmentVideoAccessForUser({
      appointmentId: appointmentId.trim(),
      userId: user.id,
      role: 'patient',
    });

    return NextResponse.json(access, { status: 200 });
  } catch (error) {
    console.error('Unexpected error while loading patient video access:', error);

    if (error instanceof PatientAuthError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode });
    }

    const message = error instanceof Error ? error.message : 'Internal server error.';
    const status = message === 'appointment_id was not found.' ? 404 : 500;

    return NextResponse.json({ error: message }, { status });
  }
}
