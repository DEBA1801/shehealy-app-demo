import RequireAuthenticatedSession from '@/src/shared/components/RequireAuthenticatedSession';
import ScrollToTopOnMount from '@/src/shared/components/ScrollToTopOnMount';
import DoctorPatientProfilePage from '@/src/features/doctor/components/DoctorPatientProfilePage';

type DoctorPatientProfileRouteProps = {
  params: Promise<{
    patientUserId: string;
  }>;
};

export default async function DoctorPatientProfileRoute({
  params,
}: DoctorPatientProfileRouteProps) {
  const resolvedParams = await params;

  return (
    <RequireAuthenticatedSession
      nextPath={`/doctor/patients/${resolvedParams.patientUserId}`}
      authType="doctor"
    >
      <ScrollToTopOnMount />
      <DoctorPatientProfilePage patientUserId={resolvedParams.patientUserId} />
    </RequireAuthenticatedSession>
  );
}
