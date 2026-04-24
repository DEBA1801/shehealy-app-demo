'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';

import { clientAuthedFetchJson } from '@/src/shared/lib/clientSession';

export type PatientPaginatedCollection<T> = {
  items: T[];
  total: number;
  has_more: boolean;
  next_offset: number | null;
};

type UsePatientPaginatedCollectionParams<T> = {
  endpoint: string;
  nextPath: string;
  limit: number;
  query?: Record<string, string | number | undefined>;
  initialData?: PatientPaginatedCollection<T>;
  enabled?: boolean;
  skipInitialFetchWhenSeeded?: boolean;
};

type CollectionState<T> = {
  items: T[];
  total: number;
  hasMore: boolean;
  nextOffset: number | null;
};

function buildQueryString(
  limit: number,
  offset: number,
  query: Record<string, string | number | undefined> | undefined
): string {
  const searchParams = new URLSearchParams({
    limit: String(limit),
    offset: String(offset),
  });

  for (const [key, value] of Object.entries(query ?? {})) {
    if (value === undefined) {
      continue;
    }

    searchParams.set(key, String(value));
  }

  return searchParams.toString();
}

export function usePatientPaginatedCollection<T>({
  endpoint,
  nextPath,
  limit,
  query,
  initialData,
  enabled = true,
  skipInitialFetchWhenSeeded = false,
}: UsePatientPaginatedCollectionParams<T>) {
  const router = useRouter();
  const [loading, setLoading] = useState(enabled && !initialData);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [state, setState] = useState<CollectionState<T>>({
    items: initialData?.items ?? [],
    total: initialData?.total ?? 0,
    hasMore: initialData?.has_more ?? false,
    nextOffset: initialData?.next_offset ?? null,
  });
  const initialDataRef = useRef(initialData);

  const queryString = buildQueryString(limit, 0, query);

  useEffect(() => {
    initialDataRef.current = initialData;
  }, [initialData]);

  useEffect(() => {
    if (!enabled) {
      setLoading(false);
      return;
    }

    let active = true;

    async function loadInitialPage() {
      if (initialDataRef.current) {
        const seededData = initialDataRef.current;
        initialDataRef.current = undefined;
        setState({
          items: seededData.items,
          total: seededData.total,
          hasMore: seededData.has_more,
          nextOffset: seededData.next_offset,
        });
        setLoading(false);
        setError(null);

        if (skipInitialFetchWhenSeeded) {
          return;
        }
      }

      setLoading(true);
      setError(null);

      try {
        const data = (await clientAuthedFetchJson(
          `${endpoint}?${queryString}`,
          {
            onMissingSession: () => {
              router.replace(`/auth?next=${encodeURIComponent(nextPath)}`);
            },
            defaultErrorMessage: 'Failed to load your patient data.',
          }
        )) as PatientPaginatedCollection<T>;

        if (!active) {
          return;
        }

        setState({
          items: data.items,
          total: data.total,
          hasMore: data.has_more,
          nextOffset: data.next_offset,
        });
      } catch (caughtError) {
        if (!active) {
          return;
        }

        setError(
          caughtError instanceof Error
            ? caughtError.message
            : 'Something went wrong while loading your patient data.'
        );
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    void loadInitialPage();

    return () => {
      active = false;
    };
  }, [enabled, endpoint, nextPath, queryString, router]);

  async function loadMore() {
    if (!enabled || loadingMore || state.nextOffset === null) {
      return;
    }

    setLoadingMore(true);
    setError(null);

    try {
      const data = (await clientAuthedFetchJson(
        `${endpoint}?${buildQueryString(limit, state.nextOffset, query)}`,
        {
          onMissingSession: () => {
            router.replace(`/auth?next=${encodeURIComponent(nextPath)}`);
          },
          defaultErrorMessage: 'Failed to load more patient data.',
        }
      )) as PatientPaginatedCollection<T>;

      setState((current) => ({
        items: [...current.items, ...data.items],
        total: data.total,
        hasMore: data.has_more,
        nextOffset: data.next_offset,
      }));
    } catch (caughtError) {
      setError(
        caughtError instanceof Error
          ? caughtError.message
          : 'Something went wrong while loading more patient data.'
      );
    } finally {
      setLoadingMore(false);
    }
  }

  return {
    items: state.items,
    total: state.total,
    hasMore: state.hasMore,
    loading,
    loadingMore,
    error,
    loadMore,
  };
}
