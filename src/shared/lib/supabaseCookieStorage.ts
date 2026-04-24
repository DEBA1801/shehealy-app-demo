import type { Session, SupportedStorage } from '@supabase/supabase-js';

export const SUPABASE_AUTH_COOKIE_NAME = 'shehealy-supabase-auth';

const SUPABASE_AUTH_COOKIE_MAX_AGE_SECONDS = 60 * 60 * 24 * 7;

function getLocalStorage(): Storage | null {
  if (typeof window === 'undefined') {
    return null;
  }

  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

export function serializeSupabaseSessionCookie(session: Partial<Session>): string {
  return JSON.stringify(session);
}

export function deserializeSupabaseSessionCookie(
  value: string | null | undefined
): Partial<Session> | null {
  if (!value) {
    return null;
  }

  try {
    return JSON.parse(value) as Partial<Session>;
  } catch {
    try {
      return JSON.parse(decodeURIComponent(value)) as Partial<Session>;
    } catch {
      return null;
    }
  }
}

function writeAuthCookie(value: string): void {
  if (typeof document === 'undefined') {
    return;
  }

  document.cookie = `${SUPABASE_AUTH_COOKIE_NAME}=${encodeURIComponent(
    value
  )}; Path=/; Max-Age=${SUPABASE_AUTH_COOKIE_MAX_AGE_SECONDS}; SameSite=Lax`;
}

function clearAuthCookie(): void {
  if (typeof document === 'undefined') {
    return;
  }

  document.cookie = `${SUPABASE_AUTH_COOKIE_NAME}=; Path=/; Max-Age=0; SameSite=Lax`;
}

export const browserSupabaseStorage: SupportedStorage = {
  get isServer() {
    return typeof window === 'undefined';
  },
  getItem(key) {
    return getLocalStorage()?.getItem(key) ?? null;
  },
  setItem(key, value) {
    getLocalStorage()?.setItem(key, value);
    writeAuthCookie(value);
  },
  removeItem(key) {
    getLocalStorage()?.removeItem(key);
    clearAuthCookie();
  },
};
