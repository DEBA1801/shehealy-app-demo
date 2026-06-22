import AdminDonationsPage from '@/src/features/admin/components/AdminDonationsPage';
import RequireAdminSession from '@/src/features/admin/components/RequireAdminSession';

export const dynamic = 'force-dynamic';

export default function AdminDonationsRoute() {
  return (
    <RequireAdminSession nextPath="/admin/donations">
      <AdminDonationsPage />
    </RequireAdminSession>
  );
}
