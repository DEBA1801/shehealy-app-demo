'use client';

import { buildAdminAuthHref } from '@/src/shared/lib/authRouting';
import { clientAuthedFetchJson } from '@/src/shared/lib/clientSession';

type AdminFetchOptions = Omit<RequestInit, 'headers'> & {
  nextPath: string;
  headers?: HeadersInit;
};

export async function adminFetchJson<T>(
  url: string,
  options: AdminFetchOptions
): Promise<T> {
  return clientAuthedFetchJson<T>(url, {
    ...options,
    onMissingSession: () => {
      window.location.href = buildAdminAuthHref(options.nextPath);
    },
    defaultErrorMessage: 'The admin request failed.',
  });
}
