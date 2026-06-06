import HealieActivityPage from '@/src/features/healie/components/PatientActivityPage';
import { getPatientActivityFeed } from '@/src/features/healie/lib/healiePortal';
import { requirePatientPageSession } from '@/src/features/healie/lib/healieServerSession';

export default async function HealieActivityRoute() {
  const { user } = await requirePatientPageSession('/healie/activity');
  const initialActivity = await getPatientActivityFeed({
    userId: user.id,
    limit: 12,
    filter: 'all',
  });

  return <HealieActivityPage initialActivity={initialActivity} />;
}
