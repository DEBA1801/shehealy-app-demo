import { Suspense } from 'react';

import PatientAuthPage from '@/src/components/PatientAuthPage';

type PatientOnboardingRouteProps = {
  searchParams?: Promise<{
    next?: string;
  }>;
};

async function PatientOnboardingPageContent({
  searchParams,
}: PatientOnboardingRouteProps) {
  const resolvedSearchParams = searchParams ? await searchParams : undefined;

  return <PatientAuthPage nextPath={resolvedSearchParams?.next} />;
}

export default function PatientOnboardingRoute(props: PatientOnboardingRouteProps) {
  return (
    <Suspense fallback={null}>
      <PatientOnboardingPageContent {...props} />
    </Suspense>
  );
}
