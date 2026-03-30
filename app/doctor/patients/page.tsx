import RequireAuthenticatedSession from '@/src/shared/components/RequireAuthenticatedSession';
import DoctorPatientsPage from '@/src/features/doctor/components/DoctorPatientsPage';

export default function DoctorPatientsRoute() {
  return (
    <RequireAuthenticatedSession nextPath="/doctor/patients" authType="doctor">
      <DoctorPatientsPage />
    </RequireAuthenticatedSession>
  );
}
