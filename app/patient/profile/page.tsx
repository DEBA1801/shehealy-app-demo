import { Suspense } from 'react';

import PatientProfilePage from '@/src/features/patient/components/PatientProfilePage';
import RequireAuthenticatedSession from '@/src/shared/components/RequireAuthenticatedSession';
import { PortalScreenLoadingState } from '@/src/shared/components/AppLoadingStates';

export const dynamic = 'force-dynamic';

type PatientProfileRouteProps = {
  searchParams?: Promise<{
    next?: string;
  }>;
};

async function PatientProfileRouteContent({ searchParams }: PatientProfileRouteProps) {
  const resolvedSearchParams = searchParams ? await searchParams : undefined;
  const currentPath = resolvedSearchParams?.next
    ? `/patient/profile?next=${encodeURIComponent(resolvedSearchParams.next)}`
    : '/patient/profile';

  return (
    <RequireAuthenticatedSession nextPath={currentPath} authType="patient">
      <PatientProfilePage nextPath={resolvedSearchParams?.next} />
    </RequireAuthenticatedSession>
  );
}

export default function PatientProfileRoute(props: PatientProfileRouteProps) {
  return (
    <Suspense
      fallback={
        <PortalScreenLoadingState
          eyebrow="Patient Profile"
          title="Preparing your consultation profile"
          body="Loading the details we need before doctor consultations can continue."
        />
      }
    >
      <PatientProfileRouteContent {...props} />
    </Suspense>
  );
}
