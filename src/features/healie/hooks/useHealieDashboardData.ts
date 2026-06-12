'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';

import type { HealieDashboardData } from '@/src/features/healie/lib/healiePortal';
import { hasInitialHealieDashboardData } from '@/src/features/healie/lib/healiePortalInitialState';
import { clientAuthedFetchJson } from '@/src/shared/lib/clientSession';

export function useHealieDashboardData(
  nextPath = '/healie',
  initialDashboard?: HealieDashboardData | null
) {
  const router = useRouter();
  const hasInitialDashboard = hasInitialHealieDashboardData(initialDashboard);
  const [loading, setLoading] = useState(!hasInitialDashboard);
  const [error, setError] = useState<string | null>(null);
  const [dashboard, setDashboard] = useState<HealieDashboardData | null>(
    hasInitialDashboard ? initialDashboard : null
  );

  useEffect(() => {
    if (hasInitialHealieDashboardData(initialDashboard)) {
      setDashboard(initialDashboard);
      setLoading(false);
      setError(null);
      return;
    }

    let active = true;

    async function loadDashboard() {
      setLoading(true);
      setError(null);

      try {
        const data = await clientAuthedFetchJson<HealieDashboardData>('/api/healie/dashboard', {
          onMissingSession: () => {
            router.replace(`/auth?next=${encodeURIComponent(nextPath)}`);
          },
          defaultErrorMessage: 'Failed to load your patient portal.',
        });

        if (!active) {
          return;
        }

        if (!data.profile_complete) {
          router.replace(`/auth?next=${encodeURIComponent(nextPath)}`);
          return;
        }

        setDashboard(data);
      } catch (caughtError) {
        if (!active) {
          return;
        }

        setError(
          caughtError instanceof Error
            ? caughtError.message
            : 'Something went wrong while loading your patient portal.'
        );
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    void loadDashboard();

    return () => {
      active = false;
    };
  }, [initialDashboard, nextPath, router]);

  return {
    loading,
    error,
    dashboard,
  };
}
