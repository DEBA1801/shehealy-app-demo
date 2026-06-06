import RequireAuthenticatedSession from '@/src/shared/components/RequireAuthenticatedSession';
import ScrollToTopOnMount from '@/src/shared/components/ScrollToTopOnMount';
import PatientNotificationsPage from '@/src/features/healie/components/PatientNotificationsPage';

export default function PatientNotificationsRoute() {
  return (
    <RequireAuthenticatedSession nextPath="/healie/notifications" authType="patient">
      <ScrollToTopOnMount />
      <PatientNotificationsPage />
    </RequireAuthenticatedSession>
  );
}
