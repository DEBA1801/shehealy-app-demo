'use client';

import type { Session } from '@supabase/supabase-js';

import { supabase } from '@/lib/supabase';
import { withTimeout } from '../../../lib/withTimeout.ts';
import {
  SESSION_EXPIRED_MESSAGE,
  getCustomerSafeErrorMessage,
} from './customerSafeErrors.ts';
import { clearBrowserSupabaseSessionArtifacts } from './supabaseCookieStorage.ts';

const CLIENT_SESSION_CACHE_TTL_MS = 30_000;

let cachedSession: Session | null = null;
let cachedSessionExpiresAt = 0;
let inFlightSessionPromise: Promise<Session | null> | null = null;
let isSubscribedToAuthChanges = false;
const inFlightAuthedJsonRequests = new Map<string, Promise<unknown>>();

function setCachedSession(session: Session | null): void {
  cachedSession = session;
  cachedSessionExpiresAt = Date.now() + CLIENT_SESSION_CACHE_TTL_MS;
}

export function clearClientSessionCache(): void {
  cachedSession = null;
  cachedSessionExpiresAt = 0;
  inFlightSessionPromise = null;
  inFlightAuthedJsonRequests.clear();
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
    if (cachedSession) {
      const expiresAt = cachedSession.expires_at ?? 0;
      const isTokenExpired = expiresAt * 1000 - Date.now() < 10000; // 10s buffer
      if (!isTokenExpired) {
        return cachedSession;
      }
    } else {
      return null;
    }
  }

  if (inFlightSessionPromise) {
    return inFlightSessionPromise;
  }

  inFlightSessionPromise = withTimeout(supabase.auth.getSession(), 15000)
    .then(({ data: { session } }) => {
      setCachedSession(session);
      return session;
    })
    .catch((error) => {
      if (
        error instanceof Error &&
        error.message === 'Supabase request timed out.'
      ) {
        setCachedSession(null);
        return null;
      }

      throw error;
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

  const method =
    requestInit.method ??
    (typeof Request !== 'undefined' && input instanceof Request ? input.method : 'GET');
  const normalizedMethod = method.toUpperCase();
  const requestHeaders = new Headers(headers ?? {});
  requestHeaders.set('Authorization', `Bearer ${accessToken}`);
  const requestUrl =
    typeof input === 'string'
      ? input
      : input instanceof URL
        ? input.toString()
        : input.url;
  const requestKey =
    normalizedMethod === 'GET'
      ? `${normalizedMethod}:${requestUrl}:${accessToken}:${JSON.stringify(
          [...requestHeaders.entries()].sort(([left], [right]) =>
            left.localeCompare(right)
          )
        )}`
      : null;

  if (requestKey) {
    const inFlight = inFlightAuthedJsonRequests.get(requestKey);

    if (inFlight) {
      return inFlight as Promise<T>;
    }
  }

  const request = fetch(input, {
    ...requestInit,
    cache: requestInit.cache ?? 'no-store',
    headers: requestHeaders,
  }).then(async (response) => {
    let data: (T & { error?: string }) | null = null;

    try {
      data = ((await response.json()) as T & { error?: string }) ?? null;
    } catch {
      data = null;
    }

    if (!response.ok) {
      if (response.status === 401) {
        clearClientSessionCache();

        try {
          await supabase.auth.signOut({ scope: 'local' });
        } catch (error) {
          console.warn('Unable to clear an invalid local session cleanly.', error);
        } finally {
          clearBrowserSupabaseSessionArtifacts();
          clearClientSessionCache();
        }

        await onMissingSession?.();
        throw new Error(SESSION_EXPIRED_MESSAGE);
      }

      throw new Error(
        getCustomerSafeErrorMessage(data?.error, defaultErrorMessage)
      );
    }

    return data as T;
  });

  if (!requestKey) {
    return request;
  }

  const trackedRequest = request.finally(() => {
    inFlightAuthedJsonRequests.delete(requestKey);
  });

  inFlightAuthedJsonRequests.set(requestKey, trackedRequest);
  return trackedRequest;
}
