import { NextRequest, NextResponse } from 'next/server';

import {
  DoctorAuthError,
  requireAuthenticatedDoctorFromRequest,
} from '@/src/features/doctor/lib/doctorAuth';
import {
  getAppointmentVideoAccessForUser,
  type AppointmentVideoAccessState,
} from '@/src/shared/lib/videoConsultations';

type RouteContext = {
  params: Promise<{
    appointmentId: string;
  }>;
};

type DoctorVideoAccessResponse = AppointmentVideoAccessState | { error: string };

export async function GET(
  request: NextRequest,
  context: RouteContext
): Promise<NextResponse<DoctorVideoAccessResponse>> {
  const { appointmentId } = await context.params;

  if (!appointmentId?.trim()) {
    return NextResponse.json({ error: 'appointmentId is required.' }, { status: 400 });
  }

  try {
    const user = await requireAuthenticatedDoctorFromRequest(request);
    const access = await getAppointmentVideoAccessForUser({
      appointmentId: appointmentId.trim(),
      userId: user.id,
      role: 'doctor',
    });

    return NextResponse.json(access, { status: 200 });
  } catch (error) {
    console.error('Unexpected error while loading doctor video access:', error);

    if (error instanceof DoctorAuthError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode });
    }

    const message = error instanceof Error ? error.message : 'Internal server error.';
    const status = message === 'appointment_id was not found.' ? 404 : 500;

    return NextResponse.json({ error: message }, { status });
  }
}
