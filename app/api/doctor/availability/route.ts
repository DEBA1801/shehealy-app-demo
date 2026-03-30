import { NextRequest, NextResponse } from 'next/server';

import { DoctorAuthError, requireAuthenticatedDoctorFromRequest } from '@/src/features/doctor/lib/doctorAuth';
import {
  createDoctorAvailabilitySlot,
  listDoctorAvailabilitySlots,
  type DoctorAvailabilitySlot,
} from '@/src/features/doctor/lib/doctorPortal';
import type { DoctorConsultationMode } from '@/src/shared/lib/doctors';

type DoctorAvailabilityResponse =
  | { slots: DoctorAvailabilitySlot[] }
  | { slot: DoctorAvailabilitySlot }
  | { error: string };

const VALID_MODES: DoctorConsultationMode[] = ['chat', 'voice', 'video', 'in_person'];

export async function GET(
  request: NextRequest
): Promise<NextResponse<DoctorAvailabilityResponse>> {
  try {
    const user = await requireAuthenticatedDoctorFromRequest(request);
    const slots = await listDoctorAvailabilitySlots(user.id);

    return NextResponse.json({ slots }, { status: 200 });
  } catch (error) {
    console.error('Unexpected error while loading doctor availability:', error);

    if (error instanceof DoctorAuthError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode });
    }

    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Internal server error.' },
      { status: 500 }
    );
  }
}

export async function POST(
  request: NextRequest
): Promise<NextResponse<DoctorAvailabilityResponse>> {
  let body: {
    starts_at?: unknown;
    ends_at?: unknown;
    mode?: unknown;
    status?: unknown;
    location_label?: unknown;
    meeting_provider?: unknown;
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

  if (typeof body.mode !== 'string' || !VALID_MODES.includes(body.mode as DoctorConsultationMode)) {
    return NextResponse.json({ error: 'A valid mode is required.' }, { status: 400 });
  }

  if (
    body.status !== undefined &&
    (typeof body.status !== 'string' || !['available', 'blocked'].includes(body.status))
  ) {
    return NextResponse.json({ error: 'A valid status is required.' }, { status: 400 });
  }

  try {
    const user = await requireAuthenticatedDoctorFromRequest(request);
    const slot = await createDoctorAvailabilitySlot({
      doctorUserId: user.id,
      startsAt: body.starts_at,
      endsAt: body.ends_at,
      mode: body.mode as DoctorConsultationMode,
      status: body.status as 'available' | 'blocked' | undefined,
      locationLabel: typeof body.location_label === 'string' ? body.location_label : null,
      meetingProvider: typeof body.meeting_provider === 'string' ? body.meeting_provider : null,
    });

    return NextResponse.json({ slot }, { status: 201 });
  } catch (error) {
    console.error('Unexpected error while creating doctor slot:', error);

    if (error instanceof DoctorAuthError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode });
    }

    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Internal server error.' },
      { status: 500 }
    );
  }
}
