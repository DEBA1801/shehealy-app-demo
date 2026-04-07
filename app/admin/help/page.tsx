import RequireAuthenticatedSession from '@/src/shared/components/RequireAuthenticatedSession';
import ScrollToTopOnMount from '@/src/shared/components/ScrollToTopOnMount';
import AdminPlaceholderPage from '@/src/features/admin/components/AdminPlaceholderPage';

export default function AdminHelpRoute() {
  return (
    <RequireAuthenticatedSession nextPath="/admin/help">
      <ScrollToTopOnMount />
      <AdminPlaceholderPage
        eyebrow="Help"
        title="Help and support"
        description="Guidance, escalation paths, and operational runbooks can be surfaced here for the admin team."
        placeholderTitle="Support resources are not wired yet"
        placeholderBody="This destination is intentionally live so the new shell has no dead ends while the supporting content is still being built."
      />
    </RequireAuthenticatedSession>
  );
}
