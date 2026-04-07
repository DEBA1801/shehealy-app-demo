import DoctorListingPage from '@/src/features/patient/components/DoctorListingPage';
import RequireAuthenticatedSession from '@/src/shared/components/RequireAuthenticatedSession';

export default function PatientDoctorsRoute() {
  return (
    <RequireAuthenticatedSession nextPath="/patient/doctors" authType="patient">
      <DoctorListingPage />
    </RequireAuthenticatedSession>
  );
}
