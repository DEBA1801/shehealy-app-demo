import DoctorProfilePage from '@/src/components/DoctorProfilePage';
import RequireAuthenticatedSession from '@/src/components/RequireAuthenticatedSession';
import ScrollToTopOnMount from '@/src/components/ScrollToTopOnMount';

type DoctorProfileRouteProps = {
  params: Promise<{
    doctorId: string;
  }>;
};

export default async function DoctorProfileRoute({
  params,
}: DoctorProfileRouteProps) {
  const resolvedParams = await params;

  return (
    <RequireAuthenticatedSession
      nextPath={`/patient/doctors/${resolvedParams.doctorId}`}
      authType="patient"
    >
      <ScrollToTopOnMount />
      <DoctorProfilePage doctorId={resolvedParams.doctorId} />
    </RequireAuthenticatedSession>
  );
}
