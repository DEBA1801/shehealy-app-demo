import RequireAuthenticatedSession from '@/src/shared/components/RequireAuthenticatedSession';
import ScrollToTopOnMount from '@/src/shared/components/ScrollToTopOnMount';
import DoctorPortalPage from '@/src/features/doctor/components/DoctorPortalPage';

export default function DoctorRoute() {
  return (
    <RequireAuthenticatedSession nextPath="/doctor" authType="doctor">
      <ScrollToTopOnMount />
      <DoctorPortalPage />
    </RequireAuthenticatedSession>
  );
}
