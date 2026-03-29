'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';

import { supabase } from '@/lib/supabase';
import { buildAuthHref } from '@/src/lib/authRouting';

type RequireAuthenticatedSessionProps = {
  children: React.ReactNode;
  nextPath: string;
};

export default function RequireAuthenticatedSession({
  children,
  nextPath,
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
        router.replace(buildAuthHref({ nextPath, type: 'patient' }));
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
    return null;
  }

  return <>{children}</>;
}
