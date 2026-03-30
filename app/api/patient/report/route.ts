import { NextRequest, NextResponse } from 'next/server';

import {
  PatientAuthError,
  requireAuthenticatedUserFromRequest,
} from '@/src/features/patient/lib/patientAuth';
import { getPatientAssessmentReport } from '@/src/features/patient/lib/patientPortal';

type PatientReportResponse =
  | Awaited<ReturnType<typeof getPatientAssessmentReport>>
  | { error: string };

export async function GET(
  request: NextRequest
): Promise<NextResponse<PatientReportResponse>> {
  const assessmentSessionId = request.nextUrl.searchParams.get('assessment_session_id');

  if (!assessmentSessionId?.trim()) {
    return NextResponse.json(
      { error: 'assessment_session_id is required.' },
      { status: 400 }
    );
  }

  try {
    const user = await requireAuthenticatedUserFromRequest(request);
    const report = await getPatientAssessmentReport({
      userId: user.id,
      assessmentSessionId: assessmentSessionId.trim(),
    });

    return NextResponse.json(report, { status: 200 });
  } catch (error) {
    console.error('Unexpected error while loading the patient report:', error);

    if (error instanceof PatientAuthError) {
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
