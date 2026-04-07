import RequireAuthenticatedSession from '@/src/shared/components/RequireAuthenticatedSession';
import ScrollToTopOnMount from '@/src/shared/components/ScrollToTopOnMount';
import AdminPlaceholderPage from '@/src/features/admin/components/AdminPlaceholderPage';

export default function AdminNotificationsRoute() {
  return (
    <RequireAuthenticatedSession nextPath="/admin/notifications">
      <ScrollToTopOnMount />
      <AdminPlaceholderPage
        eyebrow="Notifications"
        title="Monitor admin notifications"
        description="This module will surface internal admin alerts, escalations, and workflow reminders in one place."
        placeholderTitle="Notifications module is ready for wiring"
        placeholderBody="The navigation and shell are in place. A later pass can connect admin-facing alerts and notification preferences to this workspace."
      />
    </RequireAuthenticatedSession>
  );
}
