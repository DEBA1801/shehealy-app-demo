'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';

import type { PatientDashboardData } from '@/src/features/patient/lib/patientPortal';
import { hasInitialPatientDashboardData } from '@/src/features/patient/lib/patientPortalInitialState';
import { clientAuthedFetchJson } from '@/src/shared/lib/clientSession';

export function usePatientDashboardData(
  nextPath = '/patient',
  initialDashboard?: PatientDashboardData | null
) {
  const router = useRouter();
  const hasInitialDashboard = hasInitialPatientDashboardData(initialDashboard);
  const [loading, setLoading] = useState(!hasInitialDashboard);
  const [error, setError] = useState<string | null>(null);
  const [dashboard, setDashboard] = useState<PatientDashboardData | null>(
    hasInitialDashboard ? initialDashboard : null
  );

  useEffect(() => {
    if (hasInitialPatientDashboardData(initialDashboard)) {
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
        const data = await clientAuthedFetchJson<PatientDashboardData>('/api/patient/dashboard', {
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
