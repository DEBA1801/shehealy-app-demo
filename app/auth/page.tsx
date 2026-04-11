import { Suspense } from 'react';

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

  return (
    <AuthPage
      nextPath={resolvedSearchParams?.next}
      typeHint={resolvedSearchParams?.type}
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
