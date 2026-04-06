import RequireAuthenticatedSession from '@/src/shared/components/RequireAuthenticatedSession';
import ScrollToTopOnMount from '@/src/shared/components/ScrollToTopOnMount';
import AdminAuditPage from '@/src/features/admin/components/AdminAuditPage';

export default function AdminAuditRoute() {
  return (
    <RequireAuthenticatedSession nextPath="/admin/audit">
      <ScrollToTopOnMount />
      <AdminAuditPage />
    </RequireAuthenticatedSession>
  );
}
