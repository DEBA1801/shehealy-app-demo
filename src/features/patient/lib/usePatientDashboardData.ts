'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';

import { supabase } from '@/lib/supabase';
import type { PatientDashboardData } from '@/src/features/patient/lib/patientPortal';

type DashboardApiResponse = PatientDashboardData | { error: string };

export function usePatientDashboardData(nextPath = '/patient') {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [dashboard, setDashboard] = useState<PatientDashboardData | null>(null);

  useEffect(() => {
    let active = true;

    async function loadDashboard() {
      setLoading(true);
      setError(null);

      try {
        const {
          data: { session },
        } = await supabase.auth.getSession();

        if (!session?.access_token) {
          router.replace(`/auth?next=${encodeURIComponent(nextPath)}`);
          return;
        }

        const response = await fetch('/api/patient/dashboard', {
          headers: {
            Authorization: `Bearer ${session.access_token}`,
          },
        });

        const data = (await response.json()) as DashboardApiResponse;

        if (!active) {
          return;
        }

        if (!response.ok || 'error' in data) {
          throw new Error(
            'error' in data ? data.error : 'Failed to load your patient portal.'
          );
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
  }, [nextPath, router]);

  return {
    loading,
    error,
    dashboard,
  };
}
