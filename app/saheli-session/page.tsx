import { Suspense } from 'react';

import { ChatScreenLoadingState } from '@/src/shared/components/AppLoadingStates';
import SaheliSessionPage from '@/src/features/patient/components/SaheliSessionPage';
import PatientPortalHeader from '@/src/features/patient/components/PatientPortalHeader';
import RequireAuthenticatedSession from '@/src/shared/components/RequireAuthenticatedSession';

export const dynamic = 'force-dynamic';

type SaheliSessionRouteProps = {
  searchParams?: Promise<{
    session_id?: string;
  }>;
};

async function SaheliSessionRouteContent({
  searchParams,
}: SaheliSessionRouteProps) {
  const resolvedSearchParams = searchParams ? await searchParams : undefined;
  const nextPath = resolvedSearchParams?.session_id
    ? `/saheli-session?session_id=${encodeURIComponent(resolvedSearchParams.session_id)}`
    : '/saheli-session';

  return (
    <RequireAuthenticatedSession
      nextPath={nextPath}
      authType="patient"
      fallback={
        <ChatScreenLoadingState
          eyebrow="Saheli Session"
          title="Preparing your guided check-in"
          body="Restoring your session and getting your next question ready."
        />
      }
    >
      <SaheliSessionPage />
    </RequireAuthenticatedSession>
  );
}

export default function SaheliSessionRoute(props: SaheliSessionRouteProps) {
  return (
    <>
      <PatientPortalHeader />
      <Suspense
        fallback={
          <ChatScreenLoadingState
            eyebrow="Saheli Session"
            title="Preparing your guided check-in"
            body="Restoring your session and getting your next question ready."
          />
        }
      >
        <SaheliSessionRouteContent {...props} />
      </Suspense>
    </>
  );
}
