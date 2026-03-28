import { Suspense } from 'react';

import PatientReportPage from '@/src/components/PatientReportPage';

type PatientReportRouteProps = {
  searchParams?: Promise<{
    assessment_session_id?: string;
  }>;
};

async function PatientReportContent({
  searchParams,
}: PatientReportRouteProps) {
  const resolvedSearchParams = searchParams ? await searchParams : undefined;

  return (
    <PatientReportPage
      assessmentSessionId={resolvedSearchParams?.assessment_session_id ?? ''}
    />
  );
}

export default function PatientReportRoute(props: PatientReportRouteProps) {
  return (
    <Suspense fallback={null}>
      <PatientReportContent {...props} />
    </Suspense>
  );
}
