import { Suspense } from 'react';

import { AuthLoadingState } from '@/src/shared/components/AppLoadingStates';
import DoctorAuthPage from '@/src/features/doctor/components/DoctorAuthPage';

export const dynamic = 'force-dynamic';

type DoctorOnboardingRouteProps = {
  searchParams?: Promise<{
    next?: string;
  }>;
};

async function DoctorOnboardingPageContent({
  searchParams,
}: DoctorOnboardingRouteProps) {
  const resolvedSearchParams = searchParams ? await searchParams : undefined;

  return <DoctorAuthPage nextPath={resolvedSearchParams?.next} />;
}

export default function DoctorOnboardingRoute(props: DoctorOnboardingRouteProps) {
  return (
    <Suspense
      fallback={
        <AuthLoadingState
          title="Loading doctor onboarding"
          body="Checking your account so we can continue your doctor profile setup."
        />
      }
    >
      <DoctorOnboardingPageContent {...props} />
    </Suspense>
  );
}
