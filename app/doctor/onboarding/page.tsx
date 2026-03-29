import { Suspense } from 'react';

import DoctorAuthPage from '@/src/components/DoctorAuthPage';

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
    <Suspense fallback={null}>
      <DoctorOnboardingPageContent {...props} />
    </Suspense>
  );
}
