import RequireAuthenticatedSession from '@/src/shared/components/RequireAuthenticatedSession';
import DoctorConsultationDetailPage from '@/src/features/doctor/components/DoctorConsultationDetailPage';
import ScrollToTopOnMount from '@/src/shared/components/ScrollToTopOnMount';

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
