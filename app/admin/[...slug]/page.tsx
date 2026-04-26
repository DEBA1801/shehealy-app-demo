import AdminResetRoute from '@/src/features/admin/components/AdminResetRoute';
import { loadAdminInitialWorkspaceData } from '@/src/features/admin/lib/adminInitialWorkspaceData';
import { requireAdminPageSession } from '@/src/features/admin/lib/adminServerSession';
import { resolveAdminWorkspaceRoute } from '@/src/features/admin/lib/adminWorkspaceRouting';

type RouteContext = {
  params: Promise<{
    slug?: string[];
  }>;
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
};

function toSearchParams(
  input: Record<string, string | string[] | undefined> | undefined
): URLSearchParams {
  const searchParams = new URLSearchParams();

  for (const [key, value] of Object.entries(input ?? {})) {
    if (Array.isArray(value)) {
      value.forEach((entry) => searchParams.append(key, entry));
    } else if (typeof value === 'string') {
      searchParams.set(key, value);
    }
  }

  return searchParams;
}

export default async function AdminCatchAllRoute(context: RouteContext) {
  const { slug } = await context.params;
  const pathname = slug?.length ? `/admin/${slug.join('/')}` : '/admin';
  const route = resolveAdminWorkspaceRoute({
    pathname,
    searchParams: toSearchParams(await context.searchParams),
  });

  await requireAdminPageSession(route.nextPath);
  const initialWorkspaceData = await loadAdminInitialWorkspaceData(route);

  return (
    <AdminResetRoute
      nextPath={route.nextPath}
      initialWorkspaceData={initialWorkspaceData}
    />
  );
}
