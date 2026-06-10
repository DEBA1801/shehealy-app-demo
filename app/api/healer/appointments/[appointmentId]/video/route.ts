import { NextRequest, NextResponse } from 'next/server';

import {
  HealerAuthError,
  requireAuthenticatedHealerFromRequest,
} from '@/src/features/healer/lib/healerAuth';
import {
  getAppointmentVideoAccessForUser,
  type AppointmentVideoAccessState,
} from '@/src/shared/lib/videoConsultations';

type RouteContext = {
  params: Promise<{
    appointmentId: string;
  }>;
};

type HealerVideoAccessResponse = AppointmentVideoAccessState | { error: string };

export async function GET(
  request: NextRequest,
  context: RouteContext
): Promise<NextResponse<HealerVideoAccessResponse>> {
  const { appointmentId } = await context.params;

  if (!appointmentId?.trim()) {
    return NextResponse.json({ error: 'appointmentId is required.' }, { status: 400 });
  }

  try {
    const user = await requireAuthenticatedHealerFromRequest(request);
    const access = await getAppointmentVideoAccessForUser({
      appointmentId: appointmentId.trim(),
      userId: user.id,
      role: 'healer',
    });

    return NextResponse.json(access, { status: 200 });
  } catch (error) {
    console.error('Unexpected error while loading healer video access:', error);

    if (error instanceof HealerAuthError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode });
    }

    const message = error instanceof Error ? error.message : 'Internal server error.';
    const status = message === 'appointment_id was not found.' ? 404 : 500;

    return NextResponse.json({ error: message }, { status });
  }
}
