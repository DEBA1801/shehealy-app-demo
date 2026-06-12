import { NextRequest, NextResponse } from 'next/server';

import {
  HealieAuthError,
  getHealieProfileByUserId,
  requireAuthenticatedUserFromRequest,
} from '@/src/features/healie/lib/healieAuth';
import {
  getHealieActivityFeed,
  type HealieActivityFilter,
} from '@/src/features/healie/lib/healiePortal';

type HealieActivityResponse =
  | Awaited<ReturnType<typeof getHealieActivityFeed>>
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
): Promise<NextResponse<HealieActivityResponse>> {
  try {
    const user = await requireAuthenticatedUserFromRequest(request);
    const profile = await getHealieProfileByUserId(user.id);

    if (!profile) {
      return NextResponse.json({ error: 'Please complete your patient profile.' }, { status: 403 });
    }

    const searchParams = request.nextUrl.searchParams;
    const filter = (searchParams.get('type') ?? 'all') as HealieActivityFilter;

    if (!['all', 'reports', 'chats', 'consultations'].includes(filter)) {
      return NextResponse.json({ error: 'Invalid activity filter.' }, { status: 400 });
    }

    const activity = await getHealieActivityFeed({
      userId: user.id,
      limit: Math.min(parseNumberParam(searchParams.get('limit'), 6), 20),
      offset: parseNumberParam(searchParams.get('offset'), 0),
      filter,
    });

    return NextResponse.json(activity, { status: 200 });
  } catch (error) {
    console.error('Unexpected error while loading patient activity:', error);

    if (error instanceof HealieAuthError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode });
    }

    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Internal server error.' },
      { status: 500 }
    );
  }
}
