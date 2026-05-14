import ScrollToTopOnMount from '@/src/shared/components/ScrollToTopOnMount';
import AdminNotificationsPage from '@/src/features/admin/components/AdminNotificationsPage';
import { getAdminNotifications } from '@/src/features/admin/lib/adminNotifications';
import { requireAdminPageSession } from '@/src/features/admin/lib/adminServerSession';

const NOTIFICATIONS_PAGE_SIZE = 5;
const NOTIFICATIONS_REQUEST_LIMIT = NOTIFICATIONS_PAGE_SIZE + 1;

export default async function AdminNotificationsRoute() {
  const user = await requireAdminPageSession('/admin/notifications');
  const notifications = await getAdminNotifications({
    adminUserId: user.id,
    limit: NOTIFICATIONS_REQUEST_LIMIT,
    offset: 0,
  });
  const initialNotifications = notifications.slice(0, NOTIFICATIONS_PAGE_SIZE);

  return (
    <>
      <ScrollToTopOnMount />
      <AdminNotificationsPage
        initialNotifications={initialNotifications}
        initialHasMoreNotifications={notifications.length > NOTIFICATIONS_PAGE_SIZE}
      />
    </>
  );
}
