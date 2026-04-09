import RequireAuthenticatedSession from '@/src/shared/components/RequireAuthenticatedSession';
import ScrollToTopOnMount from '@/src/shared/components/ScrollToTopOnMount';
import DoctorProfilePage from '@/src/features/doctor/components/DoctorProfilePage';

export default function DoctorProfileRoute() {
  return (
    <RequireAuthenticatedSession nextPath="/doctor/profile" authType="doctor">
      <ScrollToTopOnMount />
      <DoctorProfilePage />
    </RequireAuthenticatedSession>
  );
}
