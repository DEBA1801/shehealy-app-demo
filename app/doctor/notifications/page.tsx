import ScrollToTopOnMount from '@/src/shared/components/ScrollToTopOnMount';
import DoctorNotificationsPage from '@/src/features/doctor/components/DoctorNotificationsPage';
import { getDoctorNotifications } from '@/src/features/doctor/lib/doctorPortal';
import { requireDoctorPageSession } from '@/src/features/doctor/lib/doctorServerSession';

const NOTIFICATIONS_PAGE_SIZE = 5;
const NOTIFICATIONS_REQUEST_LIMIT = NOTIFICATIONS_PAGE_SIZE + 1;

export default async function DoctorNotificationsRoute() {
  const { user } = await requireDoctorPageSession('/doctor/notifications');
  const notifications = await getDoctorNotifications({
    doctorUserId: user.id,
    limit: NOTIFICATIONS_REQUEST_LIMIT,
    offset: 0,
  });
  const initialNotifications = notifications.slice(0, NOTIFICATIONS_PAGE_SIZE);

  return (
    <>
      <ScrollToTopOnMount />
      <DoctorNotificationsPage
        initialNotifications={initialNotifications}
        initialHasMoreNotifications={notifications.length > NOTIFICATIONS_PAGE_SIZE}
      />
    </>
  );
}
