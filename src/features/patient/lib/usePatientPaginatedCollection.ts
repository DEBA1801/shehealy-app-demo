'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';

import { supabase } from '@/lib/supabase';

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
}: UsePatientPaginatedCollectionParams<T>) {
  const router = useRouter();
  const [loading, setLoading] = useState(enabled);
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
        return;
      }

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

        const response = await fetch(`${endpoint}?${queryString}`, {
          headers: {
            Authorization: `Bearer ${session.access_token}`,
          },
        });

        const data = (await response.json()) as
          | PatientPaginatedCollection<T>
          | { error: string };

        if (!active) {
          return;
        }

        if (!response.ok || 'error' in data) {
          throw new Error(
            'error' in data ? data.error : 'Failed to load your patient data.'
          );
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
      const {
        data: { session },
      } = await supabase.auth.getSession();

      if (!session?.access_token) {
        router.replace(`/auth?next=${encodeURIComponent(nextPath)}`);
        return;
      }

      const response = await fetch(
        `${endpoint}?${buildQueryString(limit, state.nextOffset, query)}`,
        {
          headers: {
            Authorization: `Bearer ${session.access_token}`,
          },
        }
      );

      const data = (await response.json()) as
        | PatientPaginatedCollection<T>
        | { error: string };

      if (!response.ok || 'error' in data) {
        throw new Error(
          'error' in data ? data.error : 'Failed to load more patient data.'
        );
      }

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
