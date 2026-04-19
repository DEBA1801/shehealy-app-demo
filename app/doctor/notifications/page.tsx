import RequireAuthenticatedSession from '@/src/shared/components/RequireAuthenticatedSession';
import ScrollToTopOnMount from '@/src/shared/components/ScrollToTopOnMount';
import DoctorNotificationsPage from '@/src/features/doctor/components/DoctorNotificationsPage';

export default function DoctorNotificationsRoute() {
  return (
    <RequireAuthenticatedSession nextPath="/doctor/notifications" authType="doctor">
      <ScrollToTopOnMount />
      <DoctorNotificationsPage />
    </RequireAuthenticatedSession>
  );
}
