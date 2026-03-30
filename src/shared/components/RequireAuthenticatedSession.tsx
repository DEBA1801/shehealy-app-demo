'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';

import { supabase } from '@/lib/supabase';
import { PortalScreenLoadingState } from '@/src/shared/components/AppLoadingStates';
import {
  buildAuthHref,
  resolveAuthenticatedDestination,
  type AuthUserType,
} from '@/src/shared/lib/authRouting';

type RequireAuthenticatedSessionProps = {
  children: React.ReactNode;
  nextPath: string;
  authType?: AuthUserType;
  fallback?: React.ReactNode;
};

export default function RequireAuthenticatedSession({
  children,
  nextPath,
  authType,
  fallback,
}: RequireAuthenticatedSessionProps) {
  const router = useRouter();
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let active = true;

    async function checkSession() {
      const {
        data: { session },
      } = await supabase.auth.getSession();

      if (!active) {
        return;
      }

      if (!session?.access_token) {
        router.replace(buildAuthHref({ nextPath, type: authType }));
        return;
      }

      const destination = await resolveAuthenticatedDestination({
        accessToken: session.access_token,
        userRole: session.user.user_metadata?.role,
        nextPath,
        typeHint: authType,
      });

      if (!active) {
        return;
      }

      if (destination !== nextPath) {
        router.replace(destination);
        return;
      }

      setReady(true);
    }

    void checkSession();

    return () => {
      active = false;
    };
  }, [authType, nextPath, router]);

  if (!ready) {
    return (
      <>
        {fallback ?? (
          <PortalScreenLoadingState
            eyebrow="Preparing Access"
            title="Checking your SheHealy session"
            body="Making sure you are signed in and routing you to the right experience."
          />
        )}
      </>
    );
  }

  return <>{children}</>;
}
