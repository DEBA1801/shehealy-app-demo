import { NextRequest, NextResponse } from 'next/server';

import {
  PatientAuthError,
  requireAuthenticatedUserFromRequest,
} from '@/src/features/patient/lib/patientAuth';
import { getPatientNotifications } from '@/src/features/patient/lib/patientPortal';

type PatientNotificationsResponse =
  | Awaited<ReturnType<typeof getPatientNotifications>>
  | { error: string };

export async function GET(
  request: NextRequest
): Promise<NextResponse<PatientNotificationsResponse>> {
  try {
    const user = await requireAuthenticatedUserFromRequest(request);
    const notifications = await getPatientNotifications({
      userId: user.id,
      limit: 8,
    });

    return NextResponse.json(notifications, { status: 200 });
  } catch (error) {
    console.error('Unexpected error while loading patient notifications:', error);

    if (error instanceof PatientAuthError) {
      return NextResponse.json(
        { error: error.message },
        { status: error.statusCode }
      );
    }

    if (error instanceof Error && error.message === 'Supabase request timed out.') {
      return NextResponse.json(
        { error: 'Timed out while loading your notifications.' },
        { status: 504 }
      );
    }

    return NextResponse.json(
      {
        error: error instanceof Error ? error.message : 'Internal server error.',
      },
      { status: 500 }
    );
  }
}
