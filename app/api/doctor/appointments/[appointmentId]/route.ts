import { NextRequest, NextResponse } from 'next/server';

import { DoctorAuthError, requireAuthenticatedDoctorFromRequest } from '@/src/features/doctor/lib/doctorAuth';
import {
  getDoctorConsultationDetail,
  saveDoctorConsultationDetail,
} from '@/src/features/doctor/lib/doctorPortal';

type DoctorAppointmentResponse =
  | Awaited<ReturnType<typeof getDoctorConsultationDetail>>
  | { error: string };

type RouteContext = {
  params: Promise<{
    appointmentId: string;
  }>;
};

export async function GET(
  request: NextRequest,
  context: RouteContext
): Promise<NextResponse<DoctorAppointmentResponse>> {
  try {
    const user = await requireAuthenticatedDoctorFromRequest(request);
    const { appointmentId } = await context.params;
    const detail = await getDoctorConsultationDetail({
      doctorUserId: user.id,
      appointmentId,
    });

    return NextResponse.json(detail, { status: 200 });
  } catch (error) {
    console.error('Unexpected error while loading doctor consultation detail:', error);

    if (error instanceof DoctorAuthError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode });
    }

    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Internal server error.' },
      { status: 500 }
    );
  }
}

export async function PATCH(
  request: NextRequest,
  context: RouteContext
): Promise<NextResponse<DoctorAppointmentResponse>> {
  let body: {
    status?: unknown;
    note_text?: unknown;
    prescription_text?: unknown;
    follow_up_plan?: unknown;
  };

  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body.' }, { status: 400 });
  }

  if (
    typeof body.status !== 'string' ||
    !['requested', 'confirmed', 'completed', 'cancelled', 'no_show'].includes(body.status)
  ) {
    return NextResponse.json({ error: 'A valid appointment status is required.' }, { status: 400 });
  }

  try {
    const user = await requireAuthenticatedDoctorFromRequest(request);
    const { appointmentId } = await context.params;
    const detail = await saveDoctorConsultationDetail({
      doctorUserId: user.id,
      appointmentId,
      status: body.status as 'requested' | 'confirmed' | 'completed' | 'cancelled' | 'no_show',
      noteText: typeof body.note_text === 'string' ? body.note_text : null,
      prescriptionText:
        typeof body.prescription_text === 'string' ? body.prescription_text : null,
      followUpPlan: typeof body.follow_up_plan === 'string' ? body.follow_up_plan : null,
    });

    return NextResponse.json(detail, { status: 200 });
  } catch (error) {
    console.error('Unexpected error while saving doctor consultation detail:', error);

    if (error instanceof DoctorAuthError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode });
    }

    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Internal server error.' },
      { status: 500 }
    );
  }
}
