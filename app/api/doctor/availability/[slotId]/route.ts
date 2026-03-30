import { NextRequest, NextResponse } from 'next/server';

import { DoctorAuthError, requireAuthenticatedDoctorFromRequest } from '@/src/features/doctor/lib/doctorAuth';
import {
  type DoctorAvailabilitySlot,
  updateDoctorAvailabilitySlot,
} from '@/src/features/doctor/lib/doctorPortal';

type DoctorAvailabilityItemResponse =
  | { slot: DoctorAvailabilitySlot }
  | { error: string };

type RouteContext = {
  params: Promise<{
    slotId: string;
  }>;
};

export async function PATCH(
  request: NextRequest,
  context: RouteContext
): Promise<NextResponse<DoctorAvailabilityItemResponse>> {
  let body: {
    status?: unknown;
  };

  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body.' }, { status: 400 });
  }

  if (
    typeof body.status !== 'string' ||
    !['available', 'blocked', 'cancelled'].includes(body.status)
  ) {
    return NextResponse.json({ error: 'A valid status is required.' }, { status: 400 });
  }

  try {
    const user = await requireAuthenticatedDoctorFromRequest(request);
    const { slotId } = await context.params;
    const slot = await updateDoctorAvailabilitySlot({
      doctorUserId: user.id,
      slotId,
      status: body.status as 'available' | 'blocked' | 'cancelled',
    });

    return NextResponse.json({ slot }, { status: 200 });
  } catch (error) {
    console.error('Unexpected error while updating doctor slot:', error);

    if (error instanceof DoctorAuthError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode });
    }

    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Internal server error.' },
      { status: 500 }
    );
  }
}
