import { Suspense } from 'react';

import { AuthLoadingState } from '@/src/shared/components/AppLoadingStates';
import AdminLoginPage from '@/src/features/admin/components/AdminLoginPage';

export const dynamic = 'force-dynamic';

type AdminLoginRouteProps = {
  searchParams?: Promise<{
    next?: string;
  }>;
};

async function AdminLoginPageContent({ searchParams }: AdminLoginRouteProps) {
  const resolvedSearchParams = searchParams ? await searchParams : undefined;

  return <AdminLoginPage nextPath={resolvedSearchParams?.next} />;
}

export default function AdminLoginRoute(props: AdminLoginRouteProps) {
  return (
    <Suspense
      fallback={
        <AuthLoadingState
          title="Preparing admin access"
          body="Checking whether you already have an active SheHealy admin session."
        />
      }
    >
      <AdminLoginPageContent {...props} />
    </Suspense>
  );
}
