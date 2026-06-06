import PatientChatsIndexPage from '@/src/features/healie/components/PatientChatsIndexPage';
import { getPatientChatHistory } from '@/src/features/healie/lib/healiePortal';
import { requirePatientPageSession } from '@/src/features/healie/lib/healieServerSession';

export default async function PatientChatsRoute() {
  const { user } = await requirePatientPageSession('/healie/chats');
  const initialChats = await getPatientChatHistory({
    userId: user.id,
    limit: 6,
  });

  return <PatientChatsIndexPage initialChats={initialChats} />;
}
