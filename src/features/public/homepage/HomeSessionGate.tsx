'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import type { ReactNode } from 'react';

import { AuthLoadingState } from '@/src/shared/components/AppLoadingStates';
import { resolveAuthenticatedDestination } from '@/src/shared/lib/authRouting';
import { getClientSession } from '@/src/shared/lib/clientSession';

type HomeSessionGateProps = {
  children: ReactNode;
};

export function HomeSessionGate({ children }: HomeSessionGateProps) {
  const router = useRouter();
  const [checkingSession, setCheckingSession] = useState(true);

  useEffect(() => {
    let active = true;

    async function gateSignedInUsers() {
      try {
        const session = await getClientSession();

        if (!session?.access_token) {
          if (active) {
            setCheckingSession(false);
          }
          return;
        }

        const destination = await resolveAuthenticatedDestination({
          accessToken: session.access_token,
          userRole: session.user.user_metadata?.role,
          userEmail: session.user.email,
          typeHint: session.user.user_metadata?.role === 'doctor' ? 'doctor' : 'patient',
        });

        router.replace(destination);
      } catch {
        if (active) {
          setCheckingSession(false);
        }
      }
    }

    void gateSignedInUsers();

    return () => {
      active = false;
    };
  }, [router]);

  useEffect(() => {
    if (checkingSession || typeof window === 'undefined' || !window.location.hash) {
      return;
    }

    const hash = window.location.hash.slice(1);
    if (!hash) {
      return;
    }

    let frameId = 0;

    const scrollToHashTarget = () => {
      const target = document.getElementById(hash);
      if (!target) {
        return;
      }

      const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      target.scrollIntoView({
        behavior: prefersReducedMotion ? 'auto' : 'smooth',
        block: 'start',
      });
    };

    frameId = window.requestAnimationFrame(() => {
      scrollToHashTarget();
    });

    return () => {
      window.cancelAnimationFrame(frameId);
    };
  }, [checkingSession]);

  if (checkingSession) {
    return (
      <AuthLoadingState
        title="Checking your access"
        body="Routing signed-in users to the right SheHealy experience."
      />
    );
  }

  return <>{children}</>;
}
