import PatientChatsIndexPage from '@/src/features/patient/components/PatientChatsIndexPage';
import { getPatientChatHistory } from '@/src/features/patient/lib/patientPortal';
import { requirePatientPageSession } from '@/src/features/patient/lib/patientServerSession';

export default async function PatientChatsRoute() {
  const { user } = await requirePatientPageSession('/patient/chats');
  const initialChats = await getPatientChatHistory({
    userId: user.id,
    limit: 6,
  });

  return <PatientChatsIndexPage initialChats={initialChats} />;
}
