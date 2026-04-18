import { Suspense } from 'react';

import { DetailScreenLoadingState } from '@/src/shared/components/AppLoadingStates';
import PatientConsultationPage from '@/src/features/patient/components/PatientConsultationPage';
import ScrollToTopOnMount from '@/src/shared/components/ScrollToTopOnMount';

type ConsultationRouteProps = {
  params: Promise<{
    appointmentId: string;
  }>;
};

async function ConsultationRouteContent({ params }: ConsultationRouteProps) {
  const resolvedParams = await params;

  return (
    <>
      <ScrollToTopOnMount />
      <PatientConsultationPage appointmentId={resolvedParams.appointmentId ?? ''} />
    </>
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
