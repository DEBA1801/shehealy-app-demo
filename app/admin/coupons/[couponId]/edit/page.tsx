import AdminEditCouponPage from '@/src/features/admin/components/AdminEditCouponPage';
import RequireAdminSession from '@/src/features/admin/components/RequireAdminSession';

export const dynamic = 'force-dynamic';

type RouteContext = {
  params: Promise<{
    couponId: string;
  }>;
};

export default async function AdminEditCouponRoute(context: RouteContext) {
  const { couponId } = await context.params;

  return (
    <RequireAdminSession nextPath={`/admin/coupons/${couponId}/edit`}>
      <AdminEditCouponPage couponId={couponId} />
    </RequireAdminSession>
  );
}
