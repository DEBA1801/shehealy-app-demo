import RequireAuthenticatedSession from '@/src/shared/components/RequireAuthenticatedSession';
import ScrollToTopOnMount from '@/src/shared/components/ScrollToTopOnMount';
import AdminAppointmentOperationsPage from '@/src/features/admin/components/AdminAppointmentOperationsPage';

export default function AdminAppointmentsRoute() {
  return (
    <RequireAuthenticatedSession nextPath="/admin/appointments">
      <ScrollToTopOnMount />
      <AdminAppointmentOperationsPage />
    </RequireAuthenticatedSession>
  );
}
