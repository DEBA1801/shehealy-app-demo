import RequireAuthenticatedSession from '@/src/components/RequireAuthenticatedSession';
import DoctorPatientsPage from '@/src/components/DoctorPatientsPage';

export default function DoctorPatientsRoute() {
  return (
    <RequireAuthenticatedSession nextPath="/doctor/patients" authType="doctor">
      <DoctorPatientsPage />
    </RequireAuthenticatedSession>
  );
}
