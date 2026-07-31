import { NextRequest, NextResponse } from 'next/server';

import {
  HealerAuthError,
  requireAuthenticatedHealerFromRequest,
} from '@/src/features/healer/lib/healerAuth';
import {
  getHealerAppointmentRescheduleData,
  rescheduleHealerAppointment,
  type HealerAppointmentRescheduleData,
} from '@/src/features/healer/lib/healerPortal';
import { APPOINTMENT_RESCHEDULE_CONFLICT_MESSAGE } from '@/src/shared/lib/appointmentReschedulingCore';

type HealerAppointmentRescheduleApiResponse =
  | HealerAppointmentRescheduleData
  | { error: string };

type RouteContext = {
  params: Promise<{
    appointmentId: string;
  }>;
};

function getStatusCodeForHealerRescheduleError(error: unknown): number {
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
    error.message === 'The selected time overlaps with another booked appointment.' ||
    error.message === APPOINTMENT_RESCHEDULE_CONFLICT_MESSAGE ||
    error.message ===
      'Resolve the pending cancellation request before rescheduling this appointment.'
  ) {
    return 400;
  }

  return 500;
}

export async function GET(
  request: NextRequest,
  context: RouteContext
): Promise<NextResponse<HealerAppointmentRescheduleApiResponse>> {
  try {
    const user = await requireAuthenticatedHealerFromRequest(request);
    const { appointmentId } = await context.params;
    const detail = await getHealerAppointmentRescheduleData({
      healerUserId: user.id,
      appointmentId,
    });

    return NextResponse.json(detail, { status: 200 });
  } catch (error) {
    console.error('Unexpected error while loading healer appointment reschedule data:', error);

    if (error instanceof HealerAuthError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode });
    }

    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Internal server error.' },
      { status: getStatusCodeForHealerRescheduleError(error) }
    );
  }
}

export async function PATCH(
  request: NextRequest,
  context: RouteContext
): Promise<NextResponse<HealerAppointmentRescheduleApiResponse>> {
  let body: {
    starts_at?: unknown;
    ends_at?: unknown;
    reason?: unknown;
    notify_healie?: unknown;
    notify_healer?: unknown;
  };

  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body.' }, { status: 400 });
  }

  if (typeof body.starts_at !== 'string' || typeof body.ends_at !== 'string') {
    return NextResponse.json(
      { error: 'Please specify both start and end times.' },
      { status: 400 }
    );
  }


  try {
    const user = await requireAuthenticatedHealerFromRequest(request);
    const { appointmentId } = await context.params;
    const detail = await rescheduleHealerAppointment({
      healerUserId: user.id,
      appointmentId,
      startsAt: body.starts_at,
      endsAt: body.ends_at,
      reason: typeof body.reason === 'string' ? body.reason : null,
      notifyHealie: body.notify_healie !== false,
      notifyHealer: body.notify_healer !== false,
    });

    return NextResponse.json(detail, { status: 200 });
  } catch (error) {
    console.error('Unexpected error while rescheduling healer appointment:', error);

    if (error instanceof HealerAuthError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode });
    }

    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Internal server error.' },
      { status: getStatusCodeForHealerRescheduleError(error) }
    );
  }
}
