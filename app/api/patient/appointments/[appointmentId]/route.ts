import { NextRequest, NextResponse } from 'next/server';

import { getAppointmentById } from '@/src/shared/lib/appointments';
import {
  PatientAuthError,
  requireAuthenticatedUserFromRequest,
} from '@/src/features/patient/lib/patientAuth';

type AppointmentDetailResponse =
  | Awaited<ReturnType<typeof getAppointmentById>>
  | { error: string };

type RouteContext = {
  params: Promise<{
    appointmentId: string;
  }>;
};

export async function GET(
  request: NextRequest,
  context: RouteContext
): Promise<NextResponse<AppointmentDetailResponse>> {
  const { appointmentId } = await context.params;

  if (!appointmentId?.trim()) {
    return NextResponse.json({ error: 'appointmentId is required.' }, { status: 400 });
  }

  try {
    const user = await requireAuthenticatedUserFromRequest(request);
    const appointment = await getAppointmentById({
      userId: user.id,
      appointmentId: appointmentId.trim(),
    });

    return NextResponse.json(appointment, { status: 200 });
  } catch (error) {
    console.error('Unexpected error while loading the consultation:', error);

    if (error instanceof PatientAuthError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode });
    }

    if (error instanceof Error && error.message === 'Supabase request timed out.') {
      return NextResponse.json(
        { error: 'Timed out while loading your consultation.' },
        { status: 504 }
      );
    }

    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Internal server error.' },
      { status: 500 }
    );
  }
}
