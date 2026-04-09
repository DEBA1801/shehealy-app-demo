'use client';

import { clientAuthedFetchJson } from '@/src/shared/lib/clientSession';

type AdminFetchOptions = Omit<RequestInit, 'headers'> & {
  nextPath: string;
  headers?: HeadersInit;
};

function buildAdminAuthHref(nextPath: string): string {
  return `/auth?next=${encodeURIComponent(nextPath)}`;
}

export async function adminFetchJson<T>(
  url: string,
  options: AdminFetchOptions
): Promise<T> {
  const authHref = buildAdminAuthHref(options.nextPath);
  return clientAuthedFetchJson<T>(url, {
    ...options,
    onMissingSession: () => {
      window.location.href = authHref;
    },
    defaultErrorMessage: 'The admin request failed.',
  });
}
