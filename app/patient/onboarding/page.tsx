import { Suspense } from 'react';

import { AuthLoadingState } from '@/src/shared/components/AppLoadingStates';
import PatientAuthPage from '@/src/features/patient/components/PatientAuthPage';

export const dynamic = 'force-dynamic';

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
    <Suspense
      fallback={
        <AuthLoadingState
          title="Preparing onboarding"
          body="Checking your account so we can continue your patient setup."
        />
      }
    >
      <PatientOnboardingPageContent {...props} />
    </Suspense>
  );
}
