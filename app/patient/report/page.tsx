import { Suspense } from 'react';

import { DetailScreenLoadingState } from '@/src/shared/components/AppLoadingStates';
import PatientReportPage from '@/src/features/patient/components/PatientReportPage';
import RequireAuthenticatedSession from '@/src/shared/components/RequireAuthenticatedSession';

export const dynamic = 'force-dynamic';

type PatientReportRouteProps = {
  searchParams?: Promise<{
    assessment_session_id?: string;
  }>;
};

async function PatientReportContent({
  searchParams,
}: PatientReportRouteProps) {
  const resolvedSearchParams = searchParams ? await searchParams : undefined;
  const assessmentSessionId = resolvedSearchParams?.assessment_session_id ?? '';
  const nextPath = assessmentSessionId
    ? `/patient/report?assessment_session_id=${encodeURIComponent(assessmentSessionId)}`
    : '/patient/report';

  return (
    <RequireAuthenticatedSession
      nextPath={nextPath}
      authType="patient"
      fallback={
        <DetailScreenLoadingState
          eyebrow="Patient Report"
          title="Preparing your report"
          body="Pulling together your session summary and next-step guidance."
        />
      }
    >
      <PatientReportPage assessmentSessionId={assessmentSessionId} />
    </RequireAuthenticatedSession>
  );
}

export default function PatientReportRoute(props: PatientReportRouteProps) {
  return (
    <Suspense
      fallback={
        <DetailScreenLoadingState
          eyebrow="Patient Report"
          title="Preparing your report"
          body="Pulling together your session summary and next-step guidance."
        />
      }
    >
      <PatientReportContent {...props} />
    </Suspense>
  );
}
