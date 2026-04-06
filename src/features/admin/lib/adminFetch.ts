'use client';

import { supabase } from '@/lib/supabase';

type AdminFetchOptions = Omit<RequestInit, 'headers'> & {
  nextPath: string;
  headers?: HeadersInit;
};

function buildAdminAuthHref(nextPath: string): string {
  return `/auth?next=${encodeURIComponent(nextPath)}`;
}

export async function getAdminAccessToken(nextPath: string): Promise<string> {
  const {
    data: { session },
  } = await supabase.auth.getSession();

  if (!session?.access_token) {
    window.location.href = buildAdminAuthHref(nextPath);
    throw new Error('Your admin session is missing or expired.');
  }

  return session.access_token;
}

export async function adminFetchJson<T>(
  url: string,
  options: AdminFetchOptions
): Promise<T> {
  const accessToken = await getAdminAccessToken(options.nextPath);
  const response = await fetch(url, {
    ...options,
    headers: {
      ...(options.headers ?? {}),
      Authorization: `Bearer ${accessToken}`,
    },
  });

  const data = (await response.json()) as T & { error?: string };

  if (!response.ok) {
    throw new Error(data.error ?? 'The admin request failed.');
  }

  return data;
}
