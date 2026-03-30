import { NextRequest, NextResponse } from 'next/server';

import {
  PatientAuthError,
  getPatientProfileByUserId,
  requireAuthenticatedUserFromRequest,
} from '@/src/features/patient/lib/patientAuth';
import {
  getPatientAppointmentHistory,
  type PatientAppointmentBucket,
} from '@/src/features/patient/lib/patientPortal';

type PatientAppointmentsResponse =
  | Awaited<ReturnType<typeof getPatientAppointmentHistory>>
  | { error: string };

function parseNumberParam(value: string | null, fallback: number): number {
  const parsed = Number(value);

  if (!Number.isFinite(parsed) || parsed < 0) {
    return fallback;
  }

  return parsed;
}

export async function GET(
  request: NextRequest
): Promise<NextResponse<PatientAppointmentsResponse>> {
  try {
    const user = await requireAuthenticatedUserFromRequest(request);
    const profile = await getPatientProfileByUserId(user.id);

    if (!profile) {
      return NextResponse.json({ error: 'Please complete your patient profile.' }, { status: 403 });
    }

    const searchParams = request.nextUrl.searchParams;
    const bucket = (searchParams.get('bucket') ?? 'all') as PatientAppointmentBucket;

    if (!['all', 'upcoming', 'past'].includes(bucket)) {
      return NextResponse.json({ error: 'Invalid appointment bucket.' }, { status: 400 });
    }

    const appointments = await getPatientAppointmentHistory({
      userId: user.id,
      limit: Math.min(parseNumberParam(searchParams.get('limit'), 3), 20),
      offset: parseNumberParam(searchParams.get('offset'), 0),
      bucket,
    });

    return NextResponse.json(appointments, { status: 200 });
  } catch (error) {
    console.error('Unexpected error while loading patient appointments:', error);

    if (error instanceof PatientAuthError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode });
    }

    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Internal server error.' },
      { status: 500 }
    );
  }
}
