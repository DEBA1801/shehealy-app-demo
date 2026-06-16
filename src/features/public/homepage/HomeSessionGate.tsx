'use client';

import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';

type HomeSessionGateProps = {
  children: ReactNode;
};

/**
 * Previously, this component checked for an active session on mount and
 * redirected signed-in users to their portal. That behaviour locked
 * authenticated users out of the public marketing homepage.
 *
 * It now always renders its children so that both signed-in and signed-out
 * visitors can freely browse the homepage. Navigation to the portal is
 * handled by the session-aware PublicSiteHeader instead.
 */
export function HomeSessionGate({ children }: HomeSessionGateProps) {
  const [ready, setReady] = useState(false);

  useEffect(() => {
    setReady(true);
  }, []);

  useEffect(() => {
    if (!ready || typeof window === 'undefined' || !window.location.hash) {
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
  }, [ready]);

  return <>{children}</>;
}
