import { redirect } from 'next/navigation';

export const dynamic = 'force-dynamic';

type HealerAuthRouteProps = {
  searchParams?: Promise<{
    next?: string;
  }>;
};

async function HealerAuthPageContent({ searchParams }: HealerAuthRouteProps) {
  const resolvedSearchParams = searchParams ? await searchParams : undefined;
  const nextQuery = resolvedSearchParams?.next
    ? `&next=${encodeURIComponent(resolvedSearchParams.next)}`
    : '';

  redirect(`/auth?type=healer${nextQuery}`);
}

export default function HealerAuthRoute(props: HealerAuthRouteProps) {
  return HealerAuthPageContent(props);
}
