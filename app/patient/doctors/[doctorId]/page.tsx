import DoctorProfilePage from '@/src/features/patient/components/DoctorProfilePage';
import RequireAuthenticatedSession from '@/src/shared/components/RequireAuthenticatedSession';
import ScrollToTopOnMount from '@/src/shared/components/ScrollToTopOnMount';

export const dynamic = 'force-dynamic';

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
