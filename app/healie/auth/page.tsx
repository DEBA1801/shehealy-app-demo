import { redirect } from 'next/navigation';

export const dynamic = 'force-dynamic';

type HealieAuthRouteProps = {
  searchParams?: Promise<{
    next?: string;
  }>;
};

async function HealieAuthPageContent({
  searchParams,
}: HealieAuthRouteProps) {
  const resolvedSearchParams = searchParams ? await searchParams : undefined;
  const nextQuery = resolvedSearchParams?.next
    ? `&next=${encodeURIComponent(resolvedSearchParams.next)}`
    : '';

  redirect(`/auth?type=healie${nextQuery}`);
}

export default function HealieAuthRoute(props: HealieAuthRouteProps) {
  return HealieAuthPageContent(props);
}
