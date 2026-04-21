'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';

import { PortalScreenLoadingState } from '@/src/shared/components/AppLoadingStates';
import {
  buildAdminAuthHref,
  verifyAdminSession,
} from '@/src/shared/lib/authRouting';
import { getClientSession } from '@/src/shared/lib/clientSession';

type RequireAdminSessionProps = {
  children: React.ReactNode;
  nextPath: string;
  fallback?: React.ReactNode;
};

export default function RequireAdminSession({
  children,
  nextPath,
  fallback,
}: RequireAdminSessionProps) {
  const router = useRouter();
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let active = true;

    async function checkSession() {
      const session = await getClientSession();

      if (!active) {
        return;
      }

      if (!session?.access_token) {
        router.replace(buildAdminAuthHref(nextPath));
        return;
      }

      const hasAdminAccess = await verifyAdminSession(session.access_token);

      if (!active) {
        return;
      }

      if (!hasAdminAccess) {
        router.replace(buildAdminAuthHref(nextPath));
        return;
      }

      setReady(true);
    }

    void checkSession();

    return () => {
      active = false;
    };
  }, [nextPath, router]);

  if (!ready) {
    return (
      <>
        {fallback ?? (
          <PortalScreenLoadingState
            eyebrow="Admin Portal"
            title="Checking admin access"
            body="Verifying your SheHealy admin session before loading the workspace."
          />
        )}
      </>
    );
  }

  return <>{children}</>;
}
