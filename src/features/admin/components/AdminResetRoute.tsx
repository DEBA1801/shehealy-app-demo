import RequireAdminSession from '@/src/features/admin/components/RequireAdminSession';
import ScrollToTopOnMount from '@/src/shared/components/ScrollToTopOnMount';
import AdminResetPage from '@/src/features/admin/components/AdminResetPage';

type AdminResetRouteProps = {
  nextPath: string;
};

export default function AdminResetRoute({ nextPath }: AdminResetRouteProps) {
  return (
    <RequireAdminSession nextPath={nextPath}>
      <ScrollToTopOnMount />
      <AdminResetPage />
    </RequireAdminSession>
  );
}
