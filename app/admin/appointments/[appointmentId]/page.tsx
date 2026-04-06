import RequireAuthenticatedSession from '@/src/shared/components/RequireAuthenticatedSession';
import ScrollToTopOnMount from '@/src/shared/components/ScrollToTopOnMount';
import AdminAppointmentDetailPage from '@/src/features/admin/components/AdminAppointmentDetailPage';

type RouteProps = {
  params: Promise<{
    appointmentId: string;
  }>;
};

export default async function AdminAppointmentDetailRoute({ params }: RouteProps) {
  const { appointmentId } = await params;

  return (
    <RequireAuthenticatedSession nextPath={`/admin/appointments/${appointmentId}`}>
      <ScrollToTopOnMount />
      <AdminAppointmentDetailPage appointmentId={appointmentId} />
    </RequireAuthenticatedSession>
  );
}
