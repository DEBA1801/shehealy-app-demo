import { NextRequest, NextResponse } from 'next/server';

import {
  HealieAuthError,
  requireAuthenticatedUserFromRequest,
} from '@/src/features/healie/lib/healieAuth';
import { getHealieAssessmentReport } from '@/src/features/healie/lib/healiePortal';

type HealieReportResponse =
  | Awaited<ReturnType<typeof getHealieAssessmentReport>>
  | { error: string };

export async function GET(
  request: NextRequest
): Promise<NextResponse<HealieReportResponse>> {
  const assessmentSessionId = request.nextUrl.searchParams.get('assessment_session_id');

  if (!assessmentSessionId?.trim()) {
    return NextResponse.json(
      { error: 'assessment_session_id is required.' },
      { status: 400 }
    );
  }

  try {
    const user = await requireAuthenticatedUserFromRequest(request);
    const report = await getHealieAssessmentReport({
      userId: user.id,
      assessmentSessionId: assessmentSessionId.trim(),
    });

    return NextResponse.json(report, { status: 200 });
  } catch (error) {
    console.error('Unexpected error while loading the patient report:', error);

    if (error instanceof HealieAuthError) {
      return NextResponse.json(
        { error: error.message },
        { status: error.statusCode }
      );
    }

    if (
      error instanceof Error &&
      error.message === 'Supabase request timed out.'
    ) {
      return NextResponse.json(
        { error: 'Timed out while loading your report.' },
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
