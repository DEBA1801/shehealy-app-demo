import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';

import {
  buildAdminAuthHref,
} from '@/src/shared/lib/authRouting';
import { clientAuthedFetchJson } from '@/src/shared/lib/clientSession';
import type {
  AdminDashboardData,
  DashboardPeriodType,
  SystemHealthSummary,
} from '@/src/features/admin/lib/dashboard';

export type PeriodType = DashboardPeriodType;

type CachedDashboardEntry = {
  data: AdminDashboardData;
  expiresAt: number;
};

type DashboardState = {
  cacheKey: string;
  data: AdminDashboardData;
};

const ADMIN_DASHBOARD_CACHE_KEY = 'shehealy:admin-dashboard:';
const ADMIN_DASHBOARD_CACHE_TTL_MS = 60_000;

const memoryDashboardCache = new Map<string, CachedDashboardEntry>();

function buildDashboardCacheKey(
  period: PeriodType,
  customDateRange?: { start: Date; end: Date }
): string {
  return [
    period,
    customDateRange?.start.toISOString() ?? '',
    customDateRange?.end.toISOString() ?? '',
  ].join(':');
}

function isFresh(entry: CachedDashboardEntry): boolean {
  return entry.expiresAt > Date.now();
}

function readCachedDashboard(cacheKey: string): AdminDashboardData | null {
  const cachedEntry = memoryDashboardCache.get(cacheKey);

  if (cachedEntry) {
    if (isFresh(cachedEntry)) {
      return cachedEntry.data;
    }

    memoryDashboardCache.delete(cacheKey);
  }

  if (typeof window === 'undefined') {
    return null;
  }

  try {
    const rawEntry = window.sessionStorage.getItem(`${ADMIN_DASHBOARD_CACHE_KEY}${cacheKey}`);

    if (!rawEntry) {
      return null;
    }

    const entry = JSON.parse(rawEntry) as CachedDashboardEntry;

    if (!entry?.data || !isFresh(entry)) {
      window.sessionStorage.removeItem(`${ADMIN_DASHBOARD_CACHE_KEY}${cacheKey}`);
      return null;
    }

    memoryDashboardCache.set(cacheKey, entry);
    return entry.data;
  } catch {
    return null;
  }
}

function cacheDashboard(cacheKey: string, data: AdminDashboardData): void {
  const entry: CachedDashboardEntry = {
    data,
    expiresAt: Date.now() + ADMIN_DASHBOARD_CACHE_TTL_MS,
  };

  memoryDashboardCache.set(cacheKey, entry);

  if (typeof window === 'undefined') {
    return;
  }

  try {
    window.sessionStorage.setItem(
      `${ADMIN_DASHBOARD_CACHE_KEY}${cacheKey}`,
      JSON.stringify(entry)
    );
  } catch {
    // Session storage is only a perceived-speed cache.
  }
}

export function useDashboardData(
  period: PeriodType,
  customDateRange?: { start: Date; end: Date },
  initialDashboardData?: AdminDashboardData | null
) {
  const router = useRouter();
  const cacheKey = buildDashboardCacheKey(period, customDateRange);
  const initialCacheKey =
    initialDashboardData && initialDashboardData.period === period && !customDateRange
      ? buildDashboardCacheKey(initialDashboardData.period)
      : null;
  const consumedInitialCacheKeyRef = useRef<string | null>(null);
  const [dashboardState, setDashboardState] = useState<DashboardState | null>(() => {
    if (initialDashboardData && initialCacheKey === cacheKey) {
      return {
        cacheKey,
        data: initialDashboardData,
      };
    }

    const cachedDashboard = readCachedDashboard(cacheKey);

    if (!cachedDashboard) {
      return null;
    }

    return {
      cacheKey,
      data: cachedDashboard,
    };
  });
  const [loading, setLoading] = useState(() => {
    if (initialDashboardData && initialCacheKey === cacheKey) {
      return false;
    }

    return !readCachedDashboard(cacheKey);
  });
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [systemHealthRefreshing, setSystemHealthRefreshing] = useState(false);
  const [systemHealthError, setSystemHealthError] = useState<string | null>(null);
  const dashboard =
    dashboardState?.cacheKey === cacheKey ? dashboardState.data : null;

  useEffect(() => {
    let active = true;

    async function loadDashboard() {
      if (
        initialDashboardData &&
        initialCacheKey === cacheKey &&
        consumedInitialCacheKeyRef.current !== cacheKey
      ) {
        consumedInitialCacheKeyRef.current = cacheKey;
        cacheDashboard(cacheKey, initialDashboardData);
        setDashboardState({
          cacheKey,
          data: initialDashboardData,
        });
        setLoading(false);
        setRefreshing(false);
        setError(null);
        return;
      }

      const cachedDashboard = readCachedDashboard(cacheKey);

      if (cachedDashboard) {
        setDashboardState({
          cacheKey,
          data: cachedDashboard,
        });
        setLoading(false);
        setRefreshing(true);
      } else {
        setDashboardState(null);
        setLoading(true);
        setRefreshing(false);
      }

      setError(null);

      try {
        const searchParams = new URLSearchParams({
          period,
        });

        if (period === 'custom' && customDateRange) {
          searchParams.set('start', customDateRange.start.toISOString());
          searchParams.set('end', customDateRange.end.toISOString());
        }

        const data = await clientAuthedFetchJson<AdminDashboardData>(
          `/api/admin/dashboard?${searchParams.toString()}`,
          {
            onMissingSession: () => {
              router.replace(buildAdminAuthHref('/admin'));
            },
            defaultErrorMessage: 'Failed to load the admin dashboard.',
          }
        );

        if (!active) {
          return;
        }

        cacheDashboard(cacheKey, data);
        setDashboardState({
          cacheKey,
          data,
        });
      } catch (caughtError) {
        if (!active) {
          return;
        }

        setError(
          caughtError instanceof Error
            ? caughtError.message
            : 'Something went wrong while loading the admin dashboard.'
        );
      } finally {
        if (active) {
          setLoading(false);
          setRefreshing(false);
        }
      }
    }

    void loadDashboard();

    return () => {
      active = false;
    };
  }, [cacheKey, customDateRange, initialCacheKey, initialDashboardData, period, router]);

  return {
    metrics: dashboard?.metrics ?? null,
    appointments: dashboard?.appointments ?? [],
    topHealers: dashboard?.topHealers ?? [],
    activityLog: dashboard?.activityLog ?? [],
    statusItems: dashboard?.statusItems ?? [],
    consultationTrend: dashboard?.consultationTrend ?? [],
    revenueTrend: dashboard?.revenueTrend ?? [],
    systemHealth:
      dashboard?.systemHealth ?? {
        overallStatus: 'watch',
        lastUpdated: '',
        checks: [],
        incidents: [],
        recentIssues: [],
        trend: [],
      },
    generatedAt: dashboard?.generatedAt ?? null,
    loading,
    refreshing,
    error,
    systemHealthRefreshing,
    systemHealthError,
    refreshSystemHealth: async () => {
      setSystemHealthRefreshing(true);
      setSystemHealthError(null);

      try {
        const systemHealth = await clientAuthedFetchJson<SystemHealthSummary>(
          '/api/admin/system-health',
          {
            onMissingSession: () => {
              router.replace(buildAdminAuthHref('/admin'));
            },
            defaultErrorMessage: 'Failed to refresh system health.',
          }
        );

        setDashboardState((currentDashboardState) => {
          if (
            !currentDashboardState ||
            currentDashboardState.cacheKey !== cacheKey
          ) {
            return currentDashboardState;
          }

          const nextDashboard = {
            ...currentDashboardState.data,
            systemHealth,
          };

          cacheDashboard(cacheKey, nextDashboard);
          return {
            cacheKey,
            data: nextDashboard,
          };
        });
      } catch (caughtError) {
        setSystemHealthError(
          caughtError instanceof Error
            ? caughtError.message
            : 'Something went wrong while refreshing system health.'
        );
      } finally {
        setSystemHealthRefreshing(false);
      }
    },
  };
}
