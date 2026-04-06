import RequireAuthenticatedSession from '@/src/shared/components/RequireAuthenticatedSession';
import ScrollToTopOnMount from '@/src/shared/components/ScrollToTopOnMount';
import AdminOverviewPage from '@/src/features/admin/components/AdminOverviewPage';

export default function AdminRoute() {
  return (
    <RequireAuthenticatedSession nextPath="/admin">
      <ScrollToTopOnMount />
      <AdminOverviewPage />
    </RequireAuthenticatedSession>
  );
}
