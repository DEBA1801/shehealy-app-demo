import RequireAuthenticatedSession from '@/src/shared/components/RequireAuthenticatedSession';
import PatientReportsIndexPage from '@/src/features/patient/components/PatientReportsIndexPage';

export default function PatientReportsRoute() {
  return (
    <RequireAuthenticatedSession nextPath="/patient/reports" authType="patient">
      <PatientReportsIndexPage />
    </RequireAuthenticatedSession>
  );
}
