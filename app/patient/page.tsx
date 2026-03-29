import RequireAuthenticatedSession from '@/src/components/RequireAuthenticatedSession';
import PatientPortalPage from '@/src/components/PatientPortalPage';

export default function PatientRoute() {
  return (
    <RequireAuthenticatedSession nextPath="/patient" authType="patient">
      <PatientPortalPage />
    </RequireAuthenticatedSession>
  );
}
