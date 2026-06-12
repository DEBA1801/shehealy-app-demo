import { NextRequest, NextResponse } from 'next/server';

import {
  HealieAuthError,
  getHealieProfileByUserId,
  requireAuthenticatedUserFromRequest,
} from '@/src/features/healie/lib/healieAuth';
import {
  getHealieAssessmentHistory,
  type HealieAssessmentHistoryFilter,
} from '@/src/features/healie/lib/healiePortal';

type HealieAssessmentsResponse =
  | Awaited<ReturnType<typeof getHealieAssessmentHistory>>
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
): Promise<NextResponse<HealieAssessmentsResponse>> {
  try {
    const user = await requireAuthenticatedUserFromRequest(request);
    const profile = await getHealieProfileByUserId(user.id);

    if (!profile) {
      return NextResponse.json({ error: 'Please complete your patient profile.' }, { status: 403 });
    }

    const searchParams = request.nextUrl.searchParams;
    const filter = (searchParams.get('status') ?? 'all') as HealieAssessmentHistoryFilter;

    if (!['all', 'completed', 'active'].includes(filter)) {
      return NextResponse.json({ error: 'Invalid assessment filter.' }, { status: 400 });
    }

    const assessments = await getHealieAssessmentHistory({
      userId: user.id,
      limit: Math.min(parseNumberParam(searchParams.get('limit'), 6), 20),
      offset: parseNumberParam(searchParams.get('offset'), 0),
      filter,
    });

    return NextResponse.json(assessments, { status: 200 });
  } catch (error) {
    console.error('Unexpected error while loading patient assessments:', error);

    if (error instanceof HealieAuthError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode });
    }

    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Internal server error.' },
      { status: 500 }
    );
  }
}
