import { createClient, type SupportedStorage } from '@supabase/supabase-js';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabasePublishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

if (!supabaseUrl) {
  throw new Error('Missing env var: NEXT_PUBLIC_SUPABASE_URL');
}

if (!supabasePublishableKey) {
  throw new Error('Missing env var: NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY');
}

function getSessionStorage(): Storage | null {
  if (typeof window === 'undefined') {
    return null;
  }

  try {
    return window.sessionStorage;
  } catch {
    return null;
  }
}

const sessionScopedAuthStorage: SupportedStorage = {
  get isServer() {
    return typeof window === 'undefined';
  },
  getItem(key) {
    return getSessionStorage()?.getItem(key) ?? null;
  },
  setItem(key, value) {
    getSessionStorage()?.setItem(key, value);
  },
  removeItem(key) {
    getSessionStorage()?.removeItem(key);
  },
};

export const supabase = createClient(supabaseUrl, supabasePublishableKey, {
  auth: {
    persistSession: true,
    storage: sessionScopedAuthStorage,
  },
});
