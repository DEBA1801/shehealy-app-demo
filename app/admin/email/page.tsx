import RequireAuthenticatedSession from '@/src/shared/components/RequireAuthenticatedSession';
import ScrollToTopOnMount from '@/src/shared/components/ScrollToTopOnMount';
import AdminEmailOperationsPage from '@/src/features/admin/components/AdminEmailOperationsPage';

export default function AdminEmailRoute() {
  return (
    <RequireAuthenticatedSession nextPath="/admin/email">
      <ScrollToTopOnMount />
      <AdminEmailOperationsPage />
    </RequireAuthenticatedSession>
  );
}
