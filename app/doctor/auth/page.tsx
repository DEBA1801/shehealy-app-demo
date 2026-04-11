import { redirect } from 'next/navigation';

export const dynamic = 'force-dynamic';

type DoctorAuthRouteProps = {
  searchParams?: Promise<{
    next?: string;
  }>;
};

async function DoctorAuthPageContent({ searchParams }: DoctorAuthRouteProps) {
  const resolvedSearchParams = searchParams ? await searchParams : undefined;
  const nextQuery = resolvedSearchParams?.next
    ? `&next=${encodeURIComponent(resolvedSearchParams.next)}`
    : '';

  redirect(`/auth?type=doctor${nextQuery}`);
}

export default function DoctorAuthRoute(props: DoctorAuthRouteProps) {
  return DoctorAuthPageContent(props);
}
