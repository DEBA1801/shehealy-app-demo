import RequireAuthenticatedSession from '@/src/components/RequireAuthenticatedSession';
import PatientChatsIndexPage from '@/src/components/PatientChatsIndexPage';

export default function PatientChatsRoute() {
  return (
    <RequireAuthenticatedSession nextPath="/patient/chats" authType="patient">
      <PatientChatsIndexPage />
    </RequireAuthenticatedSession>
  );
}
