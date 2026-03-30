import { Suspense } from 'react';

import { DetailScreenLoadingState } from '@/src/shared/components/AppLoadingStates';
import PatientConsultationPage from '@/src/features/patient/components/PatientConsultationPage';
import RequireAuthenticatedSession from '@/src/shared/components/RequireAuthenticatedSession';
import ScrollToTopOnMount from '@/src/shared/components/ScrollToTopOnMount';

type ConsultationRouteProps = {
  params: Promise<{
    appointmentId: string;
  }>;
};

async function ConsultationRouteContent({ params }: ConsultationRouteProps) {
  const resolvedParams = await params;

  return (
    <RequireAuthenticatedSession
      nextPath={`/patient/consultations/${resolvedParams.appointmentId ?? ''}`}
      authType="patient"
      fallback={
        <DetailScreenLoadingState
          eyebrow="Consultation"
          title="Loading consultation"
          body="Bringing together the booking details, timing, and doctor context."
        />
      }
    >
      <ScrollToTopOnMount />
      <PatientConsultationPage appointmentId={resolvedParams.appointmentId ?? ''} />
    </RequireAuthenticatedSession>
  );
}

export default function ConsultationRoute(props: ConsultationRouteProps) {
  return (
    <Suspense
      fallback={
        <DetailScreenLoadingState
          eyebrow="Consultation"
          title="Loading consultation"
          body="Bringing together the booking details, timing, and doctor context."
        />
      }
    >
      <ConsultationRouteContent {...props} />
    </Suspense>
  );
}
