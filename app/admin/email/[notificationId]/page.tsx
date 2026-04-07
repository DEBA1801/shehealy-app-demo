import RequireAuthenticatedSession from '@/src/shared/components/RequireAuthenticatedSession';
import ScrollToTopOnMount from '@/src/shared/components/ScrollToTopOnMount';
import AdminEmailDetailPage from '@/src/features/admin/components/AdminEmailDetailPage';

export default async function AdminEmailDetailRoute({
  params,
}: {
  params: Promise<{ notificationId: string }>;
}) {
  const { notificationId } = await params;

  return (
    <RequireAuthenticatedSession nextPath={`/admin/email/${notificationId}`}>
      <ScrollToTopOnMount />
      <AdminEmailDetailPage notificationId={notificationId} />
    </RequireAuthenticatedSession>
  );
}
