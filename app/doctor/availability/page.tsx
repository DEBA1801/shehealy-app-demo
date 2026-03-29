import RequireAuthenticatedSession from '@/src/components/RequireAuthenticatedSession';
import DoctorAvailabilityPage from '@/src/components/DoctorAvailabilityPage';

export default function DoctorAvailabilityRoute() {
  return (
    <RequireAuthenticatedSession nextPath="/doctor/availability" authType="doctor">
      <DoctorAvailabilityPage />
    </RequireAuthenticatedSession>
  );
}
