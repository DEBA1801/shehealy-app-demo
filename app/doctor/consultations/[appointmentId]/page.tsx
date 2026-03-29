import RequireAuthenticatedSession from '@/src/components/RequireAuthenticatedSession';
import DoctorConsultationDetailPage from '@/src/components/DoctorConsultationDetailPage';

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
      <DoctorConsultationDetailPage appointmentId={resolvedParams.appointmentId} />
    </RequireAuthenticatedSession>
  );
}
