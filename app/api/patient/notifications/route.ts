import { NextRequest, NextResponse } from 'next/server';

import {
  PatientAuthError,
  requireAuthenticatedUserFromRequest,
} from '@/src/features/patient/lib/patientAuth';
import { getPatientNotifications } from '@/src/features/patient/lib/patientPortal';

const DEFAULT_NOTIFICATIONS_LIMIT = 5;
const MAX_NOTIFICATIONS_LIMIT = 25;
const MAX_NOTIFICATIONS_OFFSET = 200;

function getNotificationsLimit(request: NextRequest): number {
  const limitParam = Number.parseInt(request.nextUrl.searchParams.get('limit') ?? '', 10);

  if (!Number.isFinite(limitParam)) {
    return DEFAULT_NOTIFICATIONS_LIMIT;
  }

  return Math.min(Math.max(limitParam, 1), MAX_NOTIFICATIONS_LIMIT);
}

function getNotificationsOffset(request: NextRequest): number {
  const offsetParam = Number.parseInt(request.nextUrl.searchParams.get('offset') ?? '', 10);

  if (!Number.isFinite(offsetParam)) {
    return 0;
  }

  return Math.min(Math.max(offsetParam, 0), MAX_NOTIFICATIONS_OFFSET);
}

function getUnreadOnly(request: NextRequest): boolean {
  return request.nextUrl.searchParams.get('unread') === '1';
}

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
      limit: getNotificationsLimit(request),
      offset: getNotificationsOffset(request),
      unreadOnly: getUnreadOnly(request),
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
