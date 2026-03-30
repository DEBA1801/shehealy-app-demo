import RequireAuthenticatedSession from '@/src/components/RequireAuthenticatedSession';
import DoctorConsultationDetailPage from '@/src/components/DoctorConsultationDetailPage';
import ScrollToTopOnMount from '@/src/components/ScrollToTopOnMount';

type DoctorConsultationRouteProps = {
  params: Promise<{
    appointmentId: string;
  }>;
};

export default async function DoctorConsultationRoute({
  params,
}: DoctorConsultationRouteProps) {
  const resolvedParams = await params;

  return (
    <RequireAuthenticatedSession
      nextPath={`/doctor/consultations/${resolvedParams.appointmentId}`}
      authType="doctor"
    >
      <ScrollToTopOnMount />
      <DoctorConsultationDetailPage appointmentId={resolvedParams.appointmentId} />
    </RequireAuthenticatedSession>
  );
}
