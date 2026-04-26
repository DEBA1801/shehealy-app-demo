'use client';

import { useEffect, useRef, useState } from 'react';

import { adminFetchJson } from '@/src/features/admin/lib/adminFetch';
import type {
  AdminPatientListItem,
  AdminPatientsResponse,
  AdminPatientView,
} from '@/src/features/admin/lib/adminPatients';

type UseAdminPatientsParams = {
  nextPath: string;
  status: AdminPatientView;
  search: string;
  page: number;
  limit: number;
};

type RosterState = {
  items: AdminPatientListItem[];
  summary: Record<AdminPatientView, number>;
  page: number;
  limit: number;
  total: number;
  has_more: boolean;
  status: AdminPatientView;
  search: string;
};

function matchesRosterParams(
  roster: RosterState | null | undefined,
  params: UseAdminPatientsParams
): roster is RosterState {
  return Boolean(
    roster &&
      roster.status === params.status &&
      roster.search === params.search &&
      roster.page === params.page &&
      roster.limit === params.limit
  );
}

type CachedRosterState = {
  data: RosterState;
  expiresAt: number;
};

const EMPTY_SUMMARY: Record<AdminPatientView, number> = {
  all: 0,
  active: 0,
  safety: 0,
  manual_review: 0,
  suspended: 0,
};

const ADMIN_PATIENT_ROSTER_CACHE_KEY = 'shehealy:admin-patients:';
const ADMIN_PATIENT_ROSTER_CACHE_TTL_MS = 60_000;

const memoryRosterCache = new Map<string, CachedRosterState>();

function buildEmptyRoster(params: UseAdminPatientsParams): RosterState {
  return {
    items: [],
    summary: EMPTY_SUMMARY,
    page: params.page,
    limit: params.limit,
    total: 0,
    has_more: false,
    status: params.status,
    search: params.search,
  };
}

function buildRosterCacheKey(params: UseAdminPatientsParams): string {
  return [params.status, params.search, params.page, params.limit].join(':');
}

function isFresh(entry: CachedRosterState): boolean {
  return entry.expiresAt > Date.now();
}

function readCachedRoster(cacheKey: string): RosterState | null {
  const cachedEntry = memoryRosterCache.get(cacheKey);

  if (cachedEntry) {
    if (isFresh(cachedEntry)) {
      return cachedEntry.data;
    }

    memoryRosterCache.delete(cacheKey);
  }

  if (typeof window === 'undefined') {
    return null;
  }

  try {
    const rawEntry = window.sessionStorage.getItem(
      `${ADMIN_PATIENT_ROSTER_CACHE_KEY}${cacheKey}`
    );

    if (!rawEntry) {
      return null;
    }

    const entry = JSON.parse(rawEntry) as CachedRosterState;

    if (!entry?.data || !isFresh(entry)) {
      window.sessionStorage.removeItem(
        `${ADMIN_PATIENT_ROSTER_CACHE_KEY}${cacheKey}`
      );
      return null;
    }

    memoryRosterCache.set(cacheKey, entry);
    return entry.data;
  } catch {
    return null;
  }
}

function cacheRoster(cacheKey: string, data: RosterState): void {
  const entry: CachedRosterState = {
    data,
    expiresAt: Date.now() + ADMIN_PATIENT_ROSTER_CACHE_TTL_MS,
  };

  memoryRosterCache.set(cacheKey, entry);

  if (typeof window === 'undefined') {
    return;
  }

  try {
    window.sessionStorage.setItem(
      `${ADMIN_PATIENT_ROSTER_CACHE_KEY}${cacheKey}`,
      JSON.stringify(entry)
    );
  } catch {
    // Perceived-speed cache only.
  }
}

function clearCachedRosters(): void {
  memoryRosterCache.clear();

  if (typeof window === 'undefined') {
    return;
  }

  try {
    const keysToRemove: string[] = [];

    for (let index = 0; index < window.sessionStorage.length; index += 1) {
      const key = window.sessionStorage.key(index);

      if (key?.startsWith(ADMIN_PATIENT_ROSTER_CACHE_KEY)) {
        keysToRemove.push(key);
      }
    }

    keysToRemove.forEach((key) => window.sessionStorage.removeItem(key));
  } catch {
    // Ignore storage limits.
  }
}

export function useAdminPatients(
  params: UseAdminPatientsParams,
  initialRoster?: RosterState | null
) {
  const cacheKey = buildRosterCacheKey(params);
  const initialMatches = matchesRosterParams(initialRoster, params);
  const consumedInitialCacheKeyRef = useRef<string | null>(null);

  const [loading, setLoading] = useState(() =>
    initialMatches ? false : !readCachedRoster(cacheKey)
  );
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [roster, setRoster] = useState<RosterState>(
    () =>
      (initialMatches ? initialRoster : null) ??
      readCachedRoster(cacheKey) ??
      buildEmptyRoster(params)
  );
  const [actioningPatientId, setActioningPatientId] = useState<string | null>(null);

  async function requestRoster(nextParams: UseAdminPatientsParams): Promise<RosterState> {
    const query = new URLSearchParams({
      status: nextParams.status,
      search: nextParams.search,
      page: String(nextParams.page),
      limit: String(nextParams.limit),
    });
    const data = await adminFetchJson<AdminPatientsResponse>(
      `/api/admin/patients?${query.toString()}`,
      {
        nextPath: nextParams.nextPath,
        method: 'GET',
      }
    );

    if (!('items' in data)) {
      throw new Error('Failed to load the admin patient workspace.');
    }

    return data;
  }

  useEffect(() => {
    let active = true;

    async function loadRoster() {
      if (
        initialMatches &&
        initialRoster &&
        consumedInitialCacheKeyRef.current !== cacheKey
      ) {
        consumedInitialCacheKeyRef.current = cacheKey;
        cacheRoster(cacheKey, initialRoster);
        setRoster(initialRoster);
        setLoading(false);
        setRefreshing(false);
        setError(null);
        return;
      }

      const cachedRoster = readCachedRoster(cacheKey);

      if (cachedRoster) {
        setRoster(cachedRoster);
        setLoading(false);
        setRefreshing(true);
      } else {
        setRoster(buildEmptyRoster(params));
        setLoading(true);
        setRefreshing(false);
      }

      setError(null);

      try {
        const data = await requestRoster(params);

        if (!active) {
          return;
        }

        cacheRoster(cacheKey, data);
        setRoster(data);
      } catch (caughtError) {
        if (!active) {
          return;
        }

        setError(
          caughtError instanceof Error
            ? caughtError.message
            : 'Something went wrong while loading the admin workspace.'
        );
      } finally {
        if (active) {
          setLoading(false);
          setRefreshing(false);
        }
      }
    }

    void loadRoster();

    return () => {
      active = false;
    };
  }, [
    cacheKey,
    initialMatches,
    initialRoster,
    params.limit,
    params.nextPath,
    params.page,
    params.search,
    params.status,
  ]);

  async function reloadRoster() {
    const data = await requestRoster(params);
    cacheRoster(cacheKey, data);
    setRoster(data);
  }

  async function patchPatient(
    patientUserId: string,
    body: Record<string, unknown>
  ) {
    setError(null);
    setActioningPatientId(patientUserId);
    setRefreshing(true);

    try {
      const response = await adminFetchJson<
        { success: true } | { error: string }
      >('/api/admin/patients', {
        method: 'PATCH',
        nextPath: params.nextPath,
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          patient_user_id: patientUserId,
          ...body,
        }),
      });

      if ('error' in response) {
        throw new Error(response.error || 'Failed to update the patient record.');
      }

      clearCachedRosters();
      await reloadRoster();
    } finally {
      setActioningPatientId(null);
      setRefreshing(false);
    }
  }

  return {
    roster,
    loading,
    refreshing,
    error,
    actioningPatientId,
    reloadRoster,
    patchPatient,
  };
}
