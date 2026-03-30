import RequireAuthenticatedSession from '@/src/shared/components/RequireAuthenticatedSession';
import ScrollToTopOnMount from '@/src/shared/components/ScrollToTopOnMount';
import DoctorPatientsPage from '@/src/features/doctor/components/DoctorPatientsPage';

export default function DoctorPatientsRoute() {
  return (
    <RequireAuthenticatedSession nextPath="/doctor/patients" authType="doctor">
      <ScrollToTopOnMount />
      <DoctorPatientsPage />
    </RequireAuthenticatedSession>
  );
}
