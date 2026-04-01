import RequireAuthenticatedSession from '@/src/shared/components/RequireAuthenticatedSession';
import PatientActivityPage from '@/src/features/patient/components/PatientActivityPage';

export default function PatientActivityRoute() {
  return (
    <RequireAuthenticatedSession nextPath="/patient/activity" authType="patient">
      <PatientActivityPage />
    </RequireAuthenticatedSession>
  );
}
