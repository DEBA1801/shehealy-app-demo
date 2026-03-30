import RequireAuthenticatedSession from '@/src/shared/components/RequireAuthenticatedSession';
import DoctorPortalPage from '@/src/features/doctor/components/DoctorPortalPage';

export default function DoctorRoute() {
  return (
    <RequireAuthenticatedSession nextPath="/doctor" authType="doctor">
      <DoctorPortalPage />
    </RequireAuthenticatedSession>
  );
}
