'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';

import AdminInlineLoader from '@/src/features/admin/components/AdminInlineLoader';
import {
  buildAdminAuthHref,
  hasRememberedAdminSession,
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
  const [ready, setReady] = useState(() => hasRememberedAdminSession());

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
          <AdminInlineLoader fullPage />
        )}
      </>
    );
  }

  return <>{children}</>;
}
