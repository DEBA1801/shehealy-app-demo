import { Suspense } from 'react';

import { AuthLoadingState } from '@/src/shared/components/AppLoadingStates';
import HealieAuthPage from '@/src/features/healie/components/PatientAuthPage';

export const dynamic = 'force-dynamic';

type HealieOnboardingRouteProps = {
  searchParams?: Promise<{
    next?: string;
  }>;
};

async function HealieOnboardingPageContent({
  searchParams,
}: HealieOnboardingRouteProps) {
  const resolvedSearchParams = searchParams ? await searchParams : undefined;

  return <HealieAuthPage nextPath={resolvedSearchParams?.next} />;
}

export default function HealieOnboardingRoute(props: HealieOnboardingRouteProps) {
  return (
    <Suspense
      fallback={
        <AuthLoadingState
          title="Preparing onboarding"
          body="Checking your account so we can continue your Healie setup."
        />
      }
    >
      <HealieOnboardingPageContent {...props} />
    </Suspense>
  );
}
