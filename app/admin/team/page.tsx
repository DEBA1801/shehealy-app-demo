import RequireAuthenticatedSession from '@/src/shared/components/RequireAuthenticatedSession';
import ScrollToTopOnMount from '@/src/shared/components/ScrollToTopOnMount';
import AdminPlaceholderPage from '@/src/features/admin/components/AdminPlaceholderPage';

export default function AdminTeamRoute() {
  return (
    <RequireAuthenticatedSession nextPath="/admin/team">
      <ScrollToTopOnMount />
      <AdminPlaceholderPage
        eyebrow="Team"
        title="Admin team workspace"
        description="This area will hold team-level ownership, roles, and collaboration workflows for the admin operation."
        placeholderTitle="Team workspace is reserved"
        placeholderBody="The sidebar includes Team now so the information architecture is stable. The next phase can attach assignments, ownership, and operator visibility here."
      />
    </RequireAuthenticatedSession>
  );
}
