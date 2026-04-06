import RequireAuthenticatedSession from '@/src/shared/components/RequireAuthenticatedSession';
import ScrollToTopOnMount from '@/src/shared/components/ScrollToTopOnMount';
import AdminPatientRiskPage from '@/src/features/admin/components/AdminPatientRiskPage';

export default function AdminPatientsRoute() {
  return (
    <RequireAuthenticatedSession nextPath="/admin/patients">
      <ScrollToTopOnMount />
      <AdminPatientRiskPage />
    </RequireAuthenticatedSession>
  );
}
