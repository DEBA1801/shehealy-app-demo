import RequireAuthenticatedSession from '@/src/shared/components/RequireAuthenticatedSession';
import PatientPortalPage from '@/src/features/patient/components/PatientPortalPage';
import ScrollToTopOnMount from '@/src/shared/components/ScrollToTopOnMount';

export default function PatientRoute() {
  return (
    <RequireAuthenticatedSession nextPath="/patient" authType="patient">
      <ScrollToTopOnMount />
      <PatientPortalPage />
    </RequireAuthenticatedSession>
  );
}
