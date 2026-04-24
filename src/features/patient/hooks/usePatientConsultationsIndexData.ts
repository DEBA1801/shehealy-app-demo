'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';

import type { PatientConsultationsIndexData } from '@/src/features/patient/lib/patientPortal';
import { hasInitialPatientConsultationsData } from '@/src/features/patient/lib/patientPortalInitialState';
import { clientAuthedFetchJson } from '@/src/shared/lib/clientSession';

const CONSULTATIONS_INDEX_CACHE_KEY = 'shehealy:patient-consultations-index';
const CONSULTATIONS_INDEX_CACHE_TTL_MS = 60_000;

type CachedConsultationsIndexData = {
  data: PatientConsultationsIndexData;
  expiresAt: number;
};

let memoryCache: CachedConsultationsIndexData | null = null;

function isFresh(entry: CachedConsultationsIndexData): boolean {
  return entry.expiresAt > Date.now();
}

function readCachedConsultationsIndex(): PatientConsultationsIndexData | null {
  if (memoryCache) {
    if (isFresh(memoryCache)) {
      return memoryCache.data;
    }

    memoryCache = null;
  }

  if (typeof window === 'undefined') {
    return null;
  }

  try {
    const rawEntry = window.sessionStorage.getItem(CONSULTATIONS_INDEX_CACHE_KEY);

    if (!rawEntry) {
      return null;
    }

    const entry = JSON.parse(rawEntry) as CachedConsultationsIndexData;

    if (!entry?.data || !isFresh(entry)) {
      window.sessionStorage.removeItem(CONSULTATIONS_INDEX_CACHE_KEY);
      return null;
    }

    memoryCache = entry;
    return entry.data;
  } catch {
    return null;
  }
}

function cacheConsultationsIndex(data: PatientConsultationsIndexData): void {
  const entry: CachedConsultationsIndexData = {
    data,
    expiresAt: Date.now() + CONSULTATIONS_INDEX_CACHE_TTL_MS,
  };

  memoryCache = entry;

  if (typeof window === 'undefined') {
    return;
  }

  try {
    window.sessionStorage.setItem(CONSULTATIONS_INDEX_CACHE_KEY, JSON.stringify(entry));
  } catch {
    // Session storage is only a perceived-speed cache.
  }
}

export function usePatientConsultationsIndexData(
  nextPath = '/patient/consultations',
  limit = 12,
  initialConsultations?: PatientConsultationsIndexData | null
) {
  const router = useRouter();
  const cachedInitialConsultations = readCachedConsultationsIndex();
  const usableInitialConsultations = hasInitialPatientConsultationsData(initialConsultations)
    ? initialConsultations
    : cachedInitialConsultations;
  const [loading, setLoading] = useState(!usableInitialConsultations);
  const [error, setError] = useState<string | null>(null);
  const [consultations, setConsultations] = useState<PatientConsultationsIndexData | null>(() =>
    usableInitialConsultations
  );

  useEffect(() => {
    if (hasInitialPatientConsultationsData(initialConsultations)) {
      cacheConsultationsIndex(initialConsultations);
      setConsultations(initialConsultations);
      setLoading(false);
      setError(null);
      return;
    }

    let active = true;

    async function loadConsultations() {
      const cachedConsultations = readCachedConsultationsIndex();

      if (cachedConsultations) {
        setConsultations(cachedConsultations);
        setLoading(false);
      } else {
        setLoading(true);
      }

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

        cacheConsultationsIndex(data);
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
  }, [initialConsultations, limit, nextPath, router]);

  return {
    loading,
    error,
    consultations,
  };
}
