import RequireAuthenticatedSession from '@/src/shared/components/RequireAuthenticatedSession';
import PatientConsultationsIndexPage from '@/src/features/patient/components/PatientConsultationsIndexPage';

export default function PatientConsultationsRoute() {
  return (
    <RequireAuthenticatedSession nextPath="/patient/consultations" authType="patient">
      <PatientConsultationsIndexPage />
    </RequireAuthenticatedSession>
  );
}
