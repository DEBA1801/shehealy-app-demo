import AdminResetRoute from '@/src/features/admin/components/AdminResetRoute';

type RouteContext = {
  params: Promise<{
    slug?: string[];
  }>;
};

export default async function AdminCatchAllRoute(context: RouteContext) {
  const { slug } = await context.params;
  const nextPath = slug?.length ? `/admin/${slug.join('/')}` : '/admin';

  return <AdminResetRoute nextPath={nextPath} />;
}
