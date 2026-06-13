import { Suspense } from 'react';

import { AuthLoadingState } from '@/src/shared/components/AppLoadingStates';
import HealerAuthPage from '@/src/features/healer/components/HealerAuthPage';

export const dynamic = 'force-dynamic';

type HealerOnboardingRouteProps = {
  searchParams?: Promise<{
    next?: string;
  }>;
};

async function HealerOnboardingPageContent({
  searchParams,
}: HealerOnboardingRouteProps) {
  const resolvedSearchParams = searchParams ? await searchParams : undefined;

  return <HealerAuthPage nextPath={resolvedSearchParams?.next} />;
}

export default function HealerOnboardingRoute(props: HealerOnboardingRouteProps) {
  return (
    <Suspense
      fallback={
        <AuthLoadingState
          title="Loading healer onboarding"
          body="Checking your account so we can continue your healer profile setup."
        />
      }
    >
      <HealerOnboardingPageContent {...props} />
    </Suspense>
  );
}
