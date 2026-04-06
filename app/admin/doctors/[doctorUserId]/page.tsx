import RequireAuthenticatedSession from '@/src/shared/components/RequireAuthenticatedSession';
import ScrollToTopOnMount from '@/src/shared/components/ScrollToTopOnMount';
import AdminDoctorDetailPage from '@/src/features/admin/components/AdminDoctorDetailPage';

type RouteProps = {
  params: Promise<{
    doctorUserId: string;
  }>;
};

export default async function AdminDoctorDetailRoute({ params }: RouteProps) {
  const { doctorUserId } = await params;

  return (
    <RequireAuthenticatedSession nextPath={`/admin/doctors/${doctorUserId}`}>
      <ScrollToTopOnMount />
      <AdminDoctorDetailPage doctorUserId={doctorUserId} />
    </RequireAuthenticatedSession>
  );
}
