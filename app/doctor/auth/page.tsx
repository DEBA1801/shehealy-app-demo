import { Suspense } from 'react';

import DoctorAuthPage from '@/src/components/DoctorAuthPage';

type DoctorAuthRouteProps = {
  searchParams?: Promise<{
    next?: string;
  }>;
};

async function DoctorAuthPageContent({ searchParams }: DoctorAuthRouteProps) {
  const resolvedSearchParams = searchParams ? await searchParams : undefined;

  return <DoctorAuthPage nextPath={resolvedSearchParams?.next} />;
}

export default function DoctorAuthRoute(props: DoctorAuthRouteProps) {
  return (
    <Suspense fallback={null}>
      <DoctorAuthPageContent {...props} />
    </Suspense>
  );
}
