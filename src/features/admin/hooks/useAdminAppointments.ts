'use client';

import { useEffect, useState } from 'react';

import { adminFetchJson } from '@/src/features/admin/lib/adminFetch';
import type {
  AdminAppointmentListItem,
  AdminAppointmentsResponse,
  AdminAppointmentStatusFilter,
  AdminAppointmentSummary,
} from '@/src/features/admin/lib/adminAppointments';

type UseAdminAppointmentsParams = {
  nextPath: string;
  status: AdminAppointmentStatusFilter;
  page: number;
  limit: number;
};

type AppointmentsState = {
  items: AdminAppointmentListItem[];
  summary: AdminAppointmentSummary;
  page: number;
  limit: number;
  total: number;
  has_more: boolean;
  status: AdminAppointmentStatusFilter;
};

type CachedAppointmentsState = {
  data: AppointmentsState;
  expiresAt: number;
};

const EMPTY_SUMMARY: AdminAppointmentSummary = {
  all: 0,
  pending: 0,
  confirmed: 0,
  completed: 0,
  cancelled: 0,
};

const ADMIN_APPOINTMENTS_CACHE_KEY = 'shehealy:admin-appointments:';
const ADMIN_APPOINTMENTS_CACHE_TTL_MS = 60_000;

const memoryAppointmentsCache = new Map<string, CachedAppointmentsState>();
const inflightAppointmentsRequests = new Map<string, Promise<AppointmentsState>>();
const PREFETCH_FILTERS: AdminAppointmentStatusFilter[] = [
  'all',
  'pending',
  'confirmed',
  'completed',
  'cancelled',
];

function buildEmptyAppointments(params: UseAdminAppointmentsParams): AppointmentsState {
  return {
    items: [],
    summary: EMPTY_SUMMARY,
    page: params.page,
    limit: params.limit,
    total: 0,
    has_more: false,
    status: params.status,
  };
}

function buildAppointmentsCacheKey(params: UseAdminAppointmentsParams): string {
  return [params.status, params.page, params.limit].join(':');
}

function isFresh(entry: CachedAppointmentsState): boolean {
  return entry.expiresAt > Date.now();
}

function readCachedAppointments(cacheKey: string): AppointmentsState | null {
  const cachedEntry = memoryAppointmentsCache.get(cacheKey);

  if (cachedEntry) {
    if (isFresh(cachedEntry)) {
      return cachedEntry.data;
    }

    memoryAppointmentsCache.delete(cacheKey);
  }

  if (typeof window === 'undefined') {
    return null;
  }

  try {
    const rawEntry = window.sessionStorage.getItem(
      `${ADMIN_APPOINTMENTS_CACHE_KEY}${cacheKey}`
    );

    if (!rawEntry) {
      return null;
    }

    const entry = JSON.parse(rawEntry) as CachedAppointmentsState;

    if (!entry?.data || !isFresh(entry)) {
      window.sessionStorage.removeItem(`${ADMIN_APPOINTMENTS_CACHE_KEY}${cacheKey}`);
      return null;
    }

    memoryAppointmentsCache.set(cacheKey, entry);
    return entry.data;
  } catch {
    return null;
  }
}

function cacheAppointments(cacheKey: string, data: AppointmentsState): void {
  const entry: CachedAppointmentsState = {
    data,
    expiresAt: Date.now() + ADMIN_APPOINTMENTS_CACHE_TTL_MS,
  };

  memoryAppointmentsCache.set(cacheKey, entry);

  if (typeof window === 'undefined') {
    return;
  }

  try {
    window.sessionStorage.setItem(
      `${ADMIN_APPOINTMENTS_CACHE_KEY}${cacheKey}`,
      JSON.stringify(entry)
    );
  } catch {
    // Perceived-speed cache only.
  }
}

async function requestAppointments(
  nextParams: UseAdminAppointmentsParams
): Promise<AppointmentsState> {
  const query = new URLSearchParams({
    status: nextParams.status,
    page: String(nextParams.page),
    limit: String(nextParams.limit),
  });
  const data = await adminFetchJson<AdminAppointmentsResponse>(
    `/api/admin/appointments?${query.toString()}`,
    {
      method: 'GET',
      nextPath: nextParams.nextPath,
    }
  );

  if ('error' in data) {
    throw new Error(data.error || 'Failed to load appointments.');
  }

  return data;
}

function getCachedOrRequestAppointments(
  params: UseAdminAppointmentsParams
): Promise<AppointmentsState> {
  const cacheKey = buildAppointmentsCacheKey(params);
  const cachedAppointments = readCachedAppointments(cacheKey);

  if (cachedAppointments) {
    return Promise.resolve(cachedAppointments);
  }

  const inflightRequest = inflightAppointmentsRequests.get(cacheKey);

  if (inflightRequest) {
    return inflightRequest;
  }

  const request = requestAppointments(params)
    .then((data) => {
      cacheAppointments(cacheKey, data);
      return data;
    })
    .finally(() => {
      inflightAppointmentsRequests.delete(cacheKey);
    });

  inflightAppointmentsRequests.set(cacheKey, request);
  return request;
}

export function prefetchAdminAppointments(params: UseAdminAppointmentsParams): void {
  void getCachedOrRequestAppointments(params).catch(() => {
    // Prefetch is only for perceived speed.
  });
}

function prefetchFirstPageFilters(params: UseAdminAppointmentsParams): void {
  if (params.page !== 1) {
    return;
  }

  PREFETCH_FILTERS.forEach((status) => {
    prefetchAdminAppointments({
      ...params,
      status,
      page: 1,
    });
  });
}

export function useAdminAppointments(params: UseAdminAppointmentsParams) {
  const cacheKey = buildAppointmentsCacheKey(params);

  const [loading, setLoading] = useState(() => !readCachedAppointments(cacheKey));
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [appointments, setAppointments] = useState<AppointmentsState>(() =>
    readCachedAppointments(cacheKey) ?? buildEmptyAppointments(params)
  );

  useEffect(() => {
    let active = true;

    async function loadAppointments() {
      const cachedAppointments = readCachedAppointments(cacheKey);

      if (cachedAppointments) {
        setAppointments(cachedAppointments);
        setLoading(false);
        setRefreshing(true);
      } else {
        setAppointments(buildEmptyAppointments(params));
        setLoading(true);
        setRefreshing(false);
      }

      setError(null);

      try {
        const data = await getCachedOrRequestAppointments(params);

        if (!active) {
          return;
        }

        setAppointments(data);
        prefetchFirstPageFilters(params);
      } catch (caughtError) {
        if (!active) {
          return;
        }

        setError(
          caughtError instanceof Error
            ? caughtError.message
            : 'Something went wrong while loading appointments.'
        );
      } finally {
        if (active) {
          setLoading(false);
          setRefreshing(false);
        }
      }
    }

    void loadAppointments();

    return () => {
      active = false;
    };
  }, [cacheKey, params.limit, params.nextPath, params.page, params.status]);

  return {
    appointments,
    loading,
    refreshing,
    error,
  };
}
