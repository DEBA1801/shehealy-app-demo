'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';

import type { PatientConsultationsIndexData } from '@/src/features/patient/lib/patientPortal';
import { clientAuthedFetchJson } from '@/src/shared/lib/clientSession';

type ConsultationsIndexApiResponse = PatientConsultationsIndexData | { error: string };

export function usePatientConsultationsIndexData(
  nextPath = '/patient/consultations',
  limit = 12
) {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [consultations, setConsultations] = useState<PatientConsultationsIndexData | null>(null);

  useEffect(() => {
    let active = true;

    async function loadConsultations() {
      setLoading(true);
      setError(null);

      try {
        const data = await clientAuthedFetchJson<PatientConsultationsIndexData>(
          `/api/patient/appointments?view=index&limit=${encodeURIComponent(String(limit))}`,
          {
            onMissingSession: () => {
              router.replace(`/auth?next=${encodeURIComponent(nextPath)}`);
            },
            defaultErrorMessage: 'Failed to load your consultations.',
          }
        );

        if (!active) {
          return;
        }

        setConsultations(data);
      } catch (caughtError) {
        if (!active) {
          return;
        }

        setError(
          caughtError instanceof Error
            ? caughtError.message
            : 'Something went wrong while loading your consultations.'
        );
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    void loadConsultations();

    return () => {
      active = false;
    };
  }, [limit, nextPath, router]);

  return {
    loading,
    error,
    consultations,
  };
}
