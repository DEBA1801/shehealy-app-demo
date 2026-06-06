import RequireAuthenticatedSession from '@/src/shared/components/RequireAuthenticatedSession';
import ScrollToTopOnMount from '@/src/shared/components/ScrollToTopOnMount';
import HealieNotificationsPage from '@/src/features/healie/components/PatientNotificationsPage';

export default function HealieNotificationsRoute() {
  return (
    <RequireAuthenticatedSession nextPath="/healie/notifications" authType="healie">
      <ScrollToTopOnMount />
      <HealieNotificationsPage />
    </RequireAuthenticatedSession>
  );
}
