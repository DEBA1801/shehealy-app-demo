import RequireAuthenticatedSession from '@/src/shared/components/RequireAuthenticatedSession';
import ScrollToTopOnMount from '@/src/shared/components/ScrollToTopOnMount';
import DoctorAppointmentsPage from '@/src/features/doctor/components/DoctorAppointmentsPage';

export default function DoctorAppointmentsRoute() {
  return (
    <RequireAuthenticatedSession nextPath="/doctor/appointments" authType="doctor">
      <ScrollToTopOnMount />
      <DoctorAppointmentsPage />
    </RequireAuthenticatedSession>
  );
}
