import { redirect } from 'next/navigation';

export const dynamic = 'force-dynamic';

type PatientAuthRouteProps = {
  searchParams?: Promise<{
    next?: string;
  }>;
};

async function PatientAuthPageContent({
  searchParams,
}: PatientAuthRouteProps) {
  const resolvedSearchParams = searchParams ? await searchParams : undefined;
  const nextQuery = resolvedSearchParams?.next
    ? `&next=${encodeURIComponent(resolvedSearchParams.next)}`
    : '';

  redirect(`/auth?type=patient${nextQuery}`);
}

export default function PatientAuthRoute(props: PatientAuthRouteProps) {
  return PatientAuthPageContent(props);
}
