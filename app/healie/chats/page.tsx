import HealieChatsIndexPage from '@/src/features/healie/components/HealieChatsIndexPage';
import { getHealieChatHistory } from '@/src/features/healie/lib/healiePortal';
import { requireHealiePageSession } from '@/src/features/healie/lib/healieServerSession';

export default async function HealieChatsRoute() {
  const { user } = await requireHealiePageSession('/healie/chats');
  const initialChats = await getHealieChatHistory({
    userId: user.id,
    limit: 6,
  });

  return <HealieChatsIndexPage initialChats={initialChats} />;
}
