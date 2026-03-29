import RequireAuthenticatedSession from '@/src/components/RequireAuthenticatedSession';
import DoctorPortalPage from '@/src/components/DoctorPortalPage';

export default function DoctorRoute() {
  return (
    <RequireAuthenticatedSession nextPath="/doctor" authType="doctor">
      <DoctorPortalPage />
    </RequireAuthenticatedSession>
  );
}
