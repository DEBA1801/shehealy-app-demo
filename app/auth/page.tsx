import { Suspense } from 'react';
import { redirect } from 'next/navigation';

import { AuthLoadingState } from '@/src/shared/components/AppLoadingStates';
import AuthPage from '@/src/features/public/auth/AuthPage';

export const dynamic = 'force-dynamic';

type AuthRouteProps = {
  searchParams?: Promise<{
    next?: string;
    type?: string;
  }>;
};

async function AuthPageContent({ searchParams }: AuthRouteProps) {
  const resolvedSearchParams = searchParams ? await searchParams : undefined;
  const canonicalType =
    resolvedSearchParams?.type === 'doctor'
      ? 'healer'
      : resolvedSearchParams?.type;

  if (
    canonicalType &&
    canonicalType !== resolvedSearchParams?.type
  ) {
    const nextQuery = resolvedSearchParams?.next
      ? `&next=${encodeURIComponent(resolvedSearchParams.next)}`
      : '';

    redirect(`/auth?type=${canonicalType}${nextQuery}`);
  }

  return (
    <AuthPage
      nextPath={resolvedSearchParams?.next}
      typeHint={canonicalType}
    />
  );
}

export default function AuthRoute(props: AuthRouteProps) {
  return (
    <Suspense
      fallback={
        <AuthLoadingState
          title="Preparing your access"
          body="Checking whether you already have an active SheHealy session."
        />
      }
    >
      <AuthPageContent {...props} />
    </Suspense>
  );
}
