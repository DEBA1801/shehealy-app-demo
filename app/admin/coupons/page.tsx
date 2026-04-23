import RequireAdminSession from '@/src/features/admin/components/RequireAdminSession';
import AdminCouponsPage from '@/src/features/admin/components/AdminCouponsPage';

export const dynamic = 'force-dynamic';

export default function AdminCouponsRoute() {
  return (
    <RequireAdminSession nextPath="/admin/coupons">
      <AdminCouponsPage />
    </RequireAdminSession>
  );
}
