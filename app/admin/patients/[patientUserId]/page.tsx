import RequireAuthenticatedSession from '@/src/shared/components/RequireAuthenticatedSession';
import ScrollToTopOnMount from '@/src/shared/components/ScrollToTopOnMount';
import AdminPatientDetailPage from '@/src/features/admin/components/AdminPatientDetailPage';

type RouteProps = {
  params: Promise<{
    patientUserId: string;
  }>;
};

export default async function AdminPatientDetailRoute({ params }: RouteProps) {
  const { patientUserId } = await params;

  return (
    <RequireAuthenticatedSession nextPath={`/admin/patients/${patientUserId}`}>
      <ScrollToTopOnMount />
      <AdminPatientDetailPage patientUserId={patientUserId} />
    </RequireAuthenticatedSession>
  );
}
