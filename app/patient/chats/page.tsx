import RequireAuthenticatedSession from '@/src/shared/components/RequireAuthenticatedSession';
import PatientChatsIndexPage from '@/src/features/patient/components/PatientChatsIndexPage';

export default function PatientChatsRoute() {
  return (
    <RequireAuthenticatedSession nextPath="/patient/chats" authType="patient">
      <PatientChatsIndexPage />
    </RequireAuthenticatedSession>
  );
}
