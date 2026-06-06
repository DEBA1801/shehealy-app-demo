import { Suspense } from 'react';

import { DetailScreenLoadingState } from '@/src/shared/components/AppLoadingStates';
import HealieReportPage from '@/src/features/healie/components/PatientReportPage';
import RequireAuthenticatedSession from '@/src/shared/components/RequireAuthenticatedSession';

export const dynamic = 'force-dynamic';

type HealieReportRouteProps = {
  searchParams?: Promise<{
    assessment_session_id?: string;
  }>;
};

async function HealieReportContent({
  searchParams,
}: HealieReportRouteProps) {
  const resolvedSearchParams = searchParams ? await searchParams : undefined;
  const assessmentSessionId = resolvedSearchParams?.assessment_session_id ?? '';
  const nextPath = assessmentSessionId
    ? `/healie/report?assessment_session_id=${encodeURIComponent(assessmentSessionId)}`
    : '/healie/report';

  return (
    <RequireAuthenticatedSession
      nextPath={nextPath}
      authType="healie"
      fallback={
        <DetailScreenLoadingState
          eyebrow="Healie Report"
          title="Preparing your report"
          body="Pulling together your session summary and next-step guidance."
        />
      }
    >
      <HealieReportPage assessmentSessionId={assessmentSessionId} />
    </RequireAuthenticatedSession>
  );
}

export default function HealieReportRoute(props: HealieReportRouteProps) {
  return (
    <Suspense
      fallback={
        <DetailScreenLoadingState
          eyebrow="Healie Report"
          title="Preparing your report"
          body="Pulling together your session summary and next-step guidance."
        />
      }
    >
      <HealieReportContent {...props} />
    </Suspense>
  );
}
