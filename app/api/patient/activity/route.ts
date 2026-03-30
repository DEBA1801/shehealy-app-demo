import { NextRequest, NextResponse } from 'next/server';

import {
  PatientAuthError,
  getPatientProfileByUserId,
  requireAuthenticatedUserFromRequest,
} from '@/src/features/patient/lib/patientAuth';
import {
  getPatientActivityFeed,
  type PatientActivityFilter,
} from '@/src/features/patient/lib/patientPortal';

type PatientActivityResponse =
  | Awaited<ReturnType<typeof getPatientActivityFeed>>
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
): Promise<NextResponse<PatientActivityResponse>> {
  try {
    const user = await requireAuthenticatedUserFromRequest(request);
    const profile = await getPatientProfileByUserId(user.id);

    if (!profile) {
      return NextResponse.json({ error: 'Please complete your patient profile.' }, { status: 403 });
    }

    const searchParams = request.nextUrl.searchParams;
    const filter = (searchParams.get('type') ?? 'all') as PatientActivityFilter;

    if (!['all', 'reports', 'chats', 'consultations'].includes(filter)) {
      return NextResponse.json({ error: 'Invalid activity filter.' }, { status: 400 });
    }

    const activity = await getPatientActivityFeed({
      userId: user.id,
      limit: Math.min(parseNumberParam(searchParams.get('limit'), 6), 20),
      offset: parseNumberParam(searchParams.get('offset'), 0),
      filter,
    });

    return NextResponse.json(activity, { status: 200 });
  } catch (error) {
    console.error('Unexpected error while loading patient activity:', error);

    if (error instanceof PatientAuthError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode });
    }

    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Internal server error.' },
      { status: 500 }
    );
  }
}
