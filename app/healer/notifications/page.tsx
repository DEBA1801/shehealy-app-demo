import ScrollToTopOnMount from '@/src/shared/components/ScrollToTopOnMount';
import HealerNotificationsPage from '@/src/features/healer/components/HealerNotificationsPage';
import { getHealerNotifications } from '@/src/features/healer/lib/healerPortal';
import { requireHealerPageSession } from '@/src/features/healer/lib/healerServerSession';

const NOTIFICATIONS_PAGE_SIZE = 5;
const NOTIFICATIONS_REQUEST_LIMIT = NOTIFICATIONS_PAGE_SIZE + 1;

export default async function HealerNotificationsRoute() {
  const { user } = await requireHealerPageSession('/healer/notifications');
  const notifications = await getHealerNotifications({
    healerUserId: user.id,
    limit: NOTIFICATIONS_REQUEST_LIMIT,
    offset: 0,
  });
  const initialNotifications = notifications.slice(0, NOTIFICATIONS_PAGE_SIZE);

  return (
    <>
      <ScrollToTopOnMount />
      <HealerNotificationsPage
        initialNotifications={initialNotifications}
        initialHasMoreNotifications={notifications.length > NOTIFICATIONS_PAGE_SIZE}
      />
    </>
  );
}
