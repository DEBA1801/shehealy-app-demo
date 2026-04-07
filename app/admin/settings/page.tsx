import RequireAuthenticatedSession from '@/src/shared/components/RequireAuthenticatedSession';
import ScrollToTopOnMount from '@/src/shared/components/ScrollToTopOnMount';
import AdminPlaceholderPage from '@/src/features/admin/components/AdminPlaceholderPage';

export default function AdminSettingsRoute() {
  return (
    <RequireAuthenticatedSession nextPath="/admin/settings">
      <ScrollToTopOnMount />
      <AdminPlaceholderPage
        eyebrow="Settings"
        title="Admin settings"
        description="Configuration and operational preferences will live here as the admin workspace expands."
        placeholderTitle="Settings will be added incrementally"
        placeholderBody="This placeholder keeps the shell navigation stable while we prioritize the core operations modules first."
      />
    </RequireAuthenticatedSession>
  );
}
