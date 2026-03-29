import RequireAuthenticatedSession from '@/src/components/RequireAuthenticatedSession';
import PatientReportsIndexPage from '@/src/components/PatientReportsIndexPage';

export default function PatientReportsRoute() {
  return (
    <RequireAuthenticatedSession nextPath="/patient/reports" authType="patient">
      <PatientReportsIndexPage />
    </RequireAuthenticatedSession>
  );
}
