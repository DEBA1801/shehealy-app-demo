import RequireAuthenticatedSession from '@/src/shared/components/RequireAuthenticatedSession';
import ScrollToTopOnMount from '@/src/shared/components/ScrollToTopOnMount';
import DoctorAvailabilityPage from '@/src/features/doctor/components/DoctorAvailabilityPage';

export default function DoctorAvailabilityRoute() {
  return (
    <RequireAuthenticatedSession nextPath="/doctor/availability" authType="doctor">
      <ScrollToTopOnMount />
      <DoctorAvailabilityPage />
    </RequireAuthenticatedSession>
  );
}
