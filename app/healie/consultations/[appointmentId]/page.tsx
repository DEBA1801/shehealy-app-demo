import { Suspense } from 'react';

import { DetailScreenLoadingState } from '@/src/shared/components/AppLoadingStates';
import PatientConsultationPage from '@/src/features/healie/components/PatientConsultationPage';
import { requirePatientPageSession } from '@/src/features/healie/lib/healieServerSession';
import { getAppointmentById } from '@/src/shared/lib/appointments';
import ScrollToTopOnMount from '@/src/shared/components/ScrollToTopOnMount';

type ConsultationRouteProps = {
  params: Promise<{
    appointmentId: string;
  }>;
};

async function ConsultationRouteContent({ params }: ConsultationRouteProps) {
  const resolvedParams = await params;
  const appointmentId = resolvedParams.appointmentId ?? '';
  const nextPath = `/healie/consultations/${appointmentId}`;
  const { user } = await requirePatientPageSession(nextPath);
  const initialConsultation = appointmentId.trim()
    ? await getAppointmentById({
        userId: user.id,
        appointmentId: appointmentId.trim(),
      })
    : null;

  return (
    <>
      <ScrollToTopOnMount />
      <PatientConsultationPage
        appointmentId={appointmentId}
        initialConsultation={initialConsultation}
      />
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
