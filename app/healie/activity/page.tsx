import HealieActivityPage from '@/src/features/healie/components/HealieActivityPage';
import { getHealieActivityFeed } from '@/src/features/healie/lib/healiePortal';
import { requireHealiePageSession } from '@/src/features/healie/lib/healieServerSession';

export default async function HealieActivityRoute() {
  const { user } = await requireHealiePageSession('/healie/activity');
  const initialActivity = await getHealieActivityFeed({
    userId: user.id,
    limit: 12,
    filter: 'all',
  });

  return <HealieActivityPage initialActivity={initialActivity} />;
}
