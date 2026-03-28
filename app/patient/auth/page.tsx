import { Suspense } from 'react';

import PatientAuthPage from '@/src/components/PatientAuthPage';

type PatientAuthRouteProps = {
  searchParams?: Promise<{
    next?: string;
  }>;
};

async function PatientAuthPageContent({
  searchParams,
}: PatientAuthRouteProps) {
  const resolvedSearchParams = searchParams ? await searchParams : undefined;

  return <PatientAuthPage nextPath={resolvedSearchParams?.next} />;
}

export default function PatientAuthRoute(props: PatientAuthRouteProps) {
  return (
    <Suspense fallback={null}>
      <PatientAuthPageContent {...props} />
    </Suspense>
  );
}
