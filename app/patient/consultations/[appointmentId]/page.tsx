import { Suspense } from 'react';

import PatientConsultationPage from '@/src/components/PatientConsultationPage';

type ConsultationRouteProps = {
  params: Promise<{
    appointmentId: string;
  }>;
};

async function ConsultationRouteContent({ params }: ConsultationRouteProps) {
  const resolvedParams = await params;

  return <PatientConsultationPage appointmentId={resolvedParams.appointmentId ?? ''} />;
}

export default function ConsultationRoute(props: ConsultationRouteProps) {
  return (
    <Suspense fallback={null}>
      <ConsultationRouteContent {...props} />
    </Suspense>
  );
}
