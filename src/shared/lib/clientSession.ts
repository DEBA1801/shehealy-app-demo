'use client';

import type { Session } from '@supabase/supabase-js';

import { supabase } from '@/lib/supabase';

const CLIENT_SESSION_CACHE_TTL_MS = 30_000;

let cachedSession: Session | null = null;
let cachedSessionExpiresAt = 0;
let inFlightSessionPromise: Promise<Session | null> | null = null;
let isSubscribedToAuthChanges = false;

function setCachedSession(session: Session | null): void {
  cachedSession = session;
  cachedSessionExpiresAt = Date.now() + CLIENT_SESSION_CACHE_TTL_MS;
}

function ensureAuthSubscription(): void {
  if (isSubscribedToAuthChanges) {
    return;
  }

  isSubscribedToAuthChanges = true;

  supabase.auth.onAuthStateChange((_event, session) => {
    setCachedSession(session);
  });
}

export async function getClientSession(options?: {
  forceRefresh?: boolean;
}): Promise<Session | null> {
  ensureAuthSubscription();

  if (!options?.forceRefresh && cachedSessionExpiresAt > Date.now()) {
    return cachedSession;
  }

  if (inFlightSessionPromise) {
    return inFlightSessionPromise;
  }

  inFlightSessionPromise = supabase.auth
    .getSession()
    .then(({ data: { session } }) => {
      setCachedSession(session);
      return session;
    })
    .finally(() => {
      inFlightSessionPromise = null;
    });

  return inFlightSessionPromise;
}

export async function getClientAccessToken(options?: {
  forceRefresh?: boolean;
}): Promise<string | null> {
  const session = await getClientSession(options);
  return session?.access_token ?? null;
}

type ClientAuthedJsonFetchOptions = Omit<RequestInit, 'headers'> & {
  headers?: HeadersInit;
  forceRefresh?: boolean;
  onMissingSession?: () => void | Promise<void>;
  defaultErrorMessage?: string;
};

export async function clientAuthedFetchJson<T>(
  input: RequestInfo | URL,
  options: ClientAuthedJsonFetchOptions = {}
): Promise<T> {
  const {
    headers,
    forceRefresh,
    onMissingSession,
    defaultErrorMessage = 'The request failed.',
    ...requestInit
  } = options;

  const accessToken = await getClientAccessToken({ forceRefresh });

  if (!accessToken) {
    await onMissingSession?.();
    throw new Error('Your session is missing or expired.');
  }

  const response = await fetch(input, {
    ...requestInit,
    cache: requestInit.cache ?? 'no-store',
    headers: {
      ...(headers ?? {}),
      Authorization: `Bearer ${accessToken}`,
    },
  });

  let data: (T & { error?: string }) | null = null;

  try {
    data = ((await response.json()) as T & { error?: string }) ?? null;
  } catch {
    data = null;
  }

  if (!response.ok) {
    throw new Error(data?.error ?? defaultErrorMessage);
  }

  return data as T;
}
