import RequireAuthenticatedSession from '@/src/shared/components/RequireAuthenticatedSession';
import ScrollToTopOnMount from '@/src/shared/components/ScrollToTopOnMount';
import AdminPlaceholderPage from '@/src/features/admin/components/AdminPlaceholderPage';

export default function AdminCasesRoute() {
  return (
    <RequireAuthenticatedSession nextPath="/admin/cases">
      <ScrollToTopOnMount />
      <AdminPlaceholderPage
        eyebrow="Cases"
        title="Coordinate cross-queue cases"
        description="This workspace will unify operational cases that span doctors, patients, appointments, and delivery."
        placeholderTitle="Cases workspace is staged next"
        placeholderBody="The shell is ready for this module. The next build pass can connect shared case ownership and triage across the admin queues."
      />
    </RequireAuthenticatedSession>
  );
}
