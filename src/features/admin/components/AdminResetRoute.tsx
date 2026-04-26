import ScrollToTopOnMount from '@/src/shared/components/ScrollToTopOnMount';
import AdminResetPage from '@/src/features/admin/components/AdminResetPage';
import type { AdminInitialWorkspaceData } from '@/src/features/admin/lib/adminInitialWorkspaceData';

type AdminResetRouteProps = {
  nextPath: string;
  initialWorkspaceData?: AdminInitialWorkspaceData | null;
};

export default function AdminResetRoute({
  nextPath,
  initialWorkspaceData = null,
}: AdminResetRouteProps) {
  return (
    <>
      <ScrollToTopOnMount />
      <AdminResetPage initialWorkspaceData={initialWorkspaceData} />
    </>
  );
}
