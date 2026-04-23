import RequireAdminSession from '@/src/features/admin/components/RequireAdminSession';
import AdminAddCouponPage from '@/src/features/admin/components/AdminAddCouponPage';

export const dynamic = 'force-dynamic';

export default function AdminAddCouponRoute() {
  return (
    <RequireAdminSession nextPath="/admin/coupons/add-new">
      <AdminAddCouponPage />
    </RequireAdminSession>
  );
}
