import DoctorListingPage from '@/src/components/DoctorListingPage';
import RequireAuthenticatedSession from '@/src/components/RequireAuthenticatedSession';

export default function PatientDoctorsRoute() {
  return (
    <RequireAuthenticatedSession nextPath="/patient/doctors" authType="patient">
      <DoctorListingPage />
    </RequireAuthenticatedSession>
  );
}
