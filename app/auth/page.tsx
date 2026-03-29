import { Suspense } from 'react';

import AuthPage from '@/src/components/AuthPage';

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
    <Suspense fallback={null}>
      <AuthPageContent {...props} />
    </Suspense>
  );
}
